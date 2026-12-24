// @vitest-environment jsdom
import {afterEach,expect,it,vi} from 'vitest'
import {registerReaderOffline} from './registerReaderOffline'
afterEach(()=>vi.unstubAllGlobals())
it('registers caching from a direct reader entry without reloading it',async()=>{
 const postMessage=vi.fn(),update=vi.fn().mockResolvedValue(undefined),register=vi.fn().mockResolvedValue({update,waiting:{postMessage}})
 vi.stubGlobal('navigator',{serviceWorker:{register}})
 expect(await registerReaderOffline(false)).toBe(true)
 expect(register).toHaveBeenCalledWith('/sw.js')
 expect(postMessage).toHaveBeenCalledWith({type:'SKIP_WAITING'})
 expect(update).toHaveBeenCalledOnce()
})
it('leaves native asset handling alone and tolerates blocked browser storage',async()=>{
 const register=vi.fn().mockRejectedValue(new Error('blocked'))
 vi.stubGlobal('navigator',{serviceWorker:{register}})
 expect(await registerReaderOffline(true)).toBe(false)
 expect(register).not.toHaveBeenCalled()
 expect(await registerReaderOffline(false)).toBe(false)
})
it('registers once the first page is up and the page is idle, not while the reader starts',async()=>{
 const {registerReaderOfflineAfterFirstPage,READER_FIRST_PAGE_EVENT}=await import('./registerReaderOffline')
 const update=vi.fn().mockResolvedValue(undefined),register=vi.fn().mockResolvedValue({update})
 vi.stubGlobal('navigator',{serviceWorker:{register}})
 let idle:(()=>void)|null=null
 vi.stubGlobal('requestIdleCallback',(fn:()=>void)=>{idle=fn;return 1})
 const done=registerReaderOfflineAfterFirstPage(false)
 await Promise.resolve()
 expect(register).not.toHaveBeenCalled()
 window.dispatchEvent(new Event(READER_FIRST_PAGE_EVENT))
 await Promise.resolve();await Promise.resolve()
 expect(register).not.toHaveBeenCalled()
 idle!()
 expect(await done).toBe(true)
 expect(register).toHaveBeenCalledWith('/sw.js')
})
it('registers anyway when no first page is signalled in time',async()=>{
 vi.useFakeTimers()
 try{
  const {registerReaderOfflineAfterFirstPage,READER_OFFLINE_FIRST_PAGE_WAIT_MS}=await import('./registerReaderOffline')
  const register=vi.fn().mockResolvedValue({update:vi.fn().mockResolvedValue(undefined)})
  vi.stubGlobal('navigator',{serviceWorker:{register}})
  vi.stubGlobal('requestIdleCallback',undefined)
  const done=registerReaderOfflineAfterFirstPage(false)
  await vi.advanceTimersByTimeAsync(READER_OFFLINE_FIRST_PAGE_WAIT_MS+10)
  expect(await done).toBe(true)
 }finally{vi.useRealTimers()}
})
