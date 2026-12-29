import { DurableObject } from 'cloudflare:workers'
import { mergeLabPositionStatesByTime, parseLabPositionState, type LabPositionState } from '../lab/labPosition'
import { isValidUUID } from './lib/security'
import { appendPositionHistory, positionWriteEntries, readPositionHistory, type PositionHistoryEntry, type PositionWriteClient } from './lib/positionHistory'

interface PositionEnv { RATE_LIMIT?: KVNamespace }

/** Private account state. The public route verifies identity before choosing this object. */
export class ReaderPositionCoordinator extends DurableObject<PositionEnv> {
  private importing: Promise<void> | null = null
  /** Row 6: the account was deleted, and its old sign-in tokens are refused until this time. */
  private deletedUntil: number | null
  constructor(ctx: DurableObjectState, env: PositionEnv) {
    super(ctx, env)
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS reader_position (id INTEGER PRIMARY KEY, value TEXT NOT NULL)')
    const mark=ctx.storage.sql.exec<{value:string}>('SELECT value FROM reader_position WHERE id=6').toArray()[0]
    this.deletedUntil=mark ? Number(mark.value) : null
  }
  private stored(): LabPositionState | null {
    const rows=this.ctx.storage.sql.exec<{value:string}>('SELECT value FROM reader_position WHERE id=1').toArray()
    return rows.length ? JSON.parse(rows[0].value) : null
  }
  private cutoverAt(): number | null {
    const row=this.ctx.storage.sql.exec<{value:string}>('SELECT value FROM reader_position WHERE id=3').toArray()[0]
    return row ? Number(row.value) : null
  }
  private refuseDeleted(): void {
    if(this.deletedUntil!==null)throw new Error('Account deleted')
  }
  private save(state: LabPositionState): void {
    this.ctx.storage.sql.exec('INSERT INTO reader_position VALUES (1,?) ON CONFLICT(id) DO UPDATE SET value=excluded.value',JSON.stringify(state))
  }
  private async prepare(owner: string): Promise<void> {
    if(!isValidUUID(owner))throw new Error('Invalid account')
    this.refuseDeleted()
    if(!this.stored()){
      if(!this.importing)this.importing=(async()=>{
        if(!this.env.RATE_LIMIT)throw new Error('Legacy position store unavailable')
        // Failed reads never become an empty canonical record. Concurrent first
        // requests share this promise, without holding a gate over external I/O.
        const raw=await this.env.RATE_LIMIT.get('lab-position:'+owner,'json')
        this.refuseDeleted()
        if(!this.stored()){
          this.ctx.storage.sql.exec('INSERT INTO reader_position VALUES (2,?)',JSON.stringify(raw))
          this.save({...parseLabPositionState(raw,owner),owner})
          // Let any invocation of the previous worker finish and KV propagate
          // before the new coordinator first mirrors over that legacy key.
          this.ctx.storage.sql.exec('INSERT INTO reader_position VALUES (3,?)',String(Date.now()+120_000))
        }
      })().finally(()=>{this.importing=null})
      await this.importing
    }
    if(this.stored()?.owner!==owner)throw new Error('Account mismatch')
    const cutover=this.cutoverAt()
    if(cutover!==null && await this.ctx.storage.getAlarm()===null)
      await this.ctx.storage.setAlarm(Math.max(Date.now()+1500,cutover))
    this.refuseDeleted()
  }
  async read(owner: string): Promise<LabPositionState> {
    await this.prepare(owner)
    return this.stored()!
  }
  async update(owner: string, incoming: LabPositionState, client: PositionWriteClient = {}): Promise<LabPositionState> {
    await this.prepare(owner)
    // No await separates read, merge and durable write. Both devices' pins and
    // finished lists survive; the newest acknowledged intentional resume wins.
    const before=this.stored()!
    const stored={...mergeLabPositionStatesByTime(before,incoming,{requireSettleAcknowledgement:true}),owner}
    this.save(stored)
    this.recordHistory(before,incoming,stored,client)
    // Maintain the old key for recovery/rollback and old optional observers.
    // A coalesced alarm avoids KV's per-key write-rate limit.
    const alarm=await this.ctx.storage.getAlarm()
    if(alarm===null)await this.ctx.storage.setAlarm(Math.max(Date.now()+1500,this.cutoverAt()??0))
    return stored
  }
  /**
   * Diagnostics only (lib/positionHistory.ts): row 5 holds the recent write
   * history. Runs after the merged record is saved and can never fail, delay
   * or change a save: any error here is swallowed.
   */
  private recordHistory(before: LabPositionState, incoming: LabPositionState, merged: LabPositionState, client: PositionWriteClient): void {
    try {
      const now=Date.now()
      const entries=positionWriteEntries(before,incoming,merged,client,now)
      if(!entries.length)return
      const row=this.ctx.storage.sql.exec<{value:string}>('SELECT value FROM reader_position WHERE id=5').toArray()[0]
      const history=appendPositionHistory(row ? JSON.parse(row.value) : [],entries,now)
      this.ctx.storage.sql.exec('INSERT INTO reader_position VALUES (5,?) ON CONFLICT(id) DO UPDATE SET value=excluded.value',JSON.stringify(history))
    }catch{/* diagnostics never block a save */}
  }
  /** Site-admin diagnostics: the account's recent position writes, oldest first. Never runs the legacy import. */
  positionHistory(): PositionHistoryEntry[] {
    const row=this.ctx.storage.sql.exec<{value:string}>('SELECT value FROM reader_position WHERE id=5').toArray()[0]
    if(!row)return []
    try{return readPositionHistory(JSON.parse(row.value),Date.now())}catch{return []}
  }
  /** Admin export: every stored row verbatim. Never runs the legacy import. */
  exportState(): Record<string, unknown> {
    const labels: Record<number,string>={1:'position',2:'legacyImport',3:'mirrorCutoverAt',4:'legacyFinal',5:'positionHistory',6:'accountDeletedUntil'}
    const out: Record<string, unknown>={}
    for(const row of this.ctx.storage.sql.exec<{id:number;value:string}>('SELECT id, value FROM reader_position ORDER BY id').toArray()){
      let value: unknown=row.value
      try{value=JSON.parse(row.value)}catch{/* keep the raw text */}
      out[labels[row.id]??`row${row.id}`]=value
    }
    return out
  }
  /** Whether the account is deleted: the shared sign-in check (worker.ts) then refuses its old tokens. */
  accountDeleted(): boolean {
    return this.deletedUntil!==null
  }
  /** Written once the account is gone: nothing is saved here again, and the mark goes by itself at `until`. */
  async markAccountDeleted(until: number): Promise<void> {
    this.ctx.storage.sql.exec('INSERT INTO reader_position VALUES (6,?) ON CONFLICT(id) DO UPDATE SET value=excluded.value',String(until))
    this.deletedUntil=until
    await this.purge()
  }
  /** Admin account deletion: drop the alarm and all storage but a deleted account's mark. Safe to repeat. */
  async purge(): Promise<void> {
    if(this.deletedUntil!==null){
      this.ctx.storage.sql.exec('DELETE FROM reader_position WHERE id<>6')
      await this.ctx.storage.setAlarm(this.deletedUntil)
      return
    }
    await this.clear()
  }
  private async clear(): Promise<void> {
    await this.ctx.storage.deleteAlarm()
    await this.ctx.storage.deleteAll()
    // An in-flight request may still query the table; leave it empty, not missing.
    this.ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS reader_position (id INTEGER PRIMARY KEY, value TEXT NOT NULL)')
  }
  async alarm(): Promise<void> {
    if(this.deletedUntil!==null){
      if(Date.now()<this.deletedUntil)await this.ctx.storage.setAlarm(this.deletedUntil)
      else{await this.clear();this.deletedUntil=null}
      return
    }
    let state=this.stored()
    if(!state || !this.env.RATE_LIMIT)return
    try {
      const cutover=this.cutoverAt()
      if(cutover!==null){
        if(Date.now()<cutover){await this.ctx.storage.setAlarm(cutover);return}
        const legacy=await this.env.RATE_LIMIT.get('lab-position:'+state.owner,'json')
        this.refuseDeleted()
        // Merge against the current row after I/O, preserving saves made while
        // this final legacy read was in flight. Keep both migration snapshots.
        state={...mergeLabPositionStatesByTime(this.stored()!,parseLabPositionState(legacy,state.owner),{requireSettleAcknowledgement:true}),owner:state.owner}
        this.ctx.storage.sql.exec('INSERT INTO reader_position VALUES (4,?) ON CONFLICT(id) DO UPDATE SET value=excluded.value',JSON.stringify(legacy))
        this.save(state)
        this.ctx.storage.sql.exec('DELETE FROM reader_position WHERE id=3')
      }
      const raw=JSON.stringify(state)
      await this.env.RATE_LIMIT.put('lab-position:'+state.owner,raw)
      if(this.deletedUntil!==null){await this.env.RATE_LIMIT.delete('lab-position:'+state.owner);return}
      // Another request may have arrived during the mirror write.
      if(JSON.stringify(this.stored())!==raw)await this.ctx.storage.setAlarm(Date.now()+1500)
    }catch{
      if(this.deletedUntil!==null)return
      await this.ctx.storage.setAlarm(Date.now()+60_000)
      console.log(JSON.stringify({event:'reader_position_mirror',outcome:'retry'}))
    }
  }
}
