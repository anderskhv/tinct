import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { supabase } from '../services/supabase'
import { ADS_NOFEAR_CAMPAIGN, ADS_TARGETS, adsCampaigns, adsReport, type AdsReportLine, type AdsRow } from '../utils/adsReport'

/**
 * Ads campaigns (ads_nofear, 10 Dec 2026; any campaign since 11 Dec): every utm_campaign's landings and what came
 * of them side by side, then one campaign by keyword (utm_term), ad (utm_content) and landing page, over the
 * dashboard's window (utils/adsReport.ts). Read with the admin's own session, as the rest of /admin/metrics is;
 * only rows whose stored touch names a campaign are fetched.
 */
export function AdsCampaignReport({ days, userId, styles }: { days: number; userId: string | undefined; styles: Record<string, CSSProperties> }) {
  const [rows, setRows] = useState<AdsRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [chosen, setChosen] = useState<string | null>(null)

  useEffect(() => {
    if (!userId || !supabase) return
    let cancelled = false
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()
    supabase
      .from('analytics_events')
      .select('event_type,session_id,payload,created_at')
      .gte('created_at', since)
      .not('payload->attribution->last_touch->>utm_campaign', 'is', null)
      .order('created_at', { ascending: true })
      .limit(20000)
      .then(({ data, error: failed }) => {
        if (cancelled) return
        if (failed) { setError(failed.message); setRows(null); return }
        setError(null)
        setRows((data || []) as AdsRow[])
      })
    return () => { cancelled = true }
  }, [days, userId])

  const campaigns = useMemo(() => (rows ? adsCampaigns(rows) : []), [rows])
  const campaign = chosen && campaigns.some(line => line.key === chosen)
    ? chosen
    : campaigns.find(line => line.key === ADS_NOFEAR_CAMPAIGN)?.key || campaigns[0]?.key || null
  const report = useMemo(() => (rows && campaign ? adsReport(rows, campaign) : null), [rows, campaign])

  const table = (title: string, lines: AdsReportLine[]) => (
    <table style={styles.table}>
      <thead><tr><th>{title}</th><th>Landings</th><th>Second scene</th><th>AI actions per landing</th><th>Guest limit</th><th>Signups</th><th>Per 100</th></tr></thead>
      <tbody>
        {lines.map(line => (
          <tr key={line.key}>
            <td>{line.key}</td>
            <td>{line.landings}</td>
            <td>{line.secondScenePct}%</td>
            <td>{line.aiActionsPerLanding}</td>
            <td>{line.guestLimitPct}%</td>
            <td>{line.signups}</td>
            <td>{line.signupsPer100}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )

  return (
    <div style={styles.panel}>
      <h2 style={styles.heading}>Ads campaigns</h2>
      <p style={styles.muted}>Targets: {ADS_TARGETS.secondScenePct}% open a second scene; {ADS_TARGETS.signupsPer100} signups per 100 landings. A signup starts the 30-day Premium trial.</p>
      {error && <p style={styles.muted}>{error}</p>}
      {rows && !campaigns.length && <p style={styles.muted}>No campaign landings in this window.</p>}
      {campaigns.length > 0 && <>
        {table('Campaign', campaigns)}
        <label style={styles.muted}>
          Campaign{' '}
          <select value={campaign || ''} onChange={event => setChosen(event.target.value)}>
            {campaigns.map(line => <option key={line.key} value={line.key}>{line.key}</option>)}
          </select>
        </label>
      </>}
      {report && <>
        {table('Keyword', report.byTerm)}
        {table('Ad', report.byContent)}
        {table('Landing page', report.byLanding)}
      </>}
    </div>
  )
}
