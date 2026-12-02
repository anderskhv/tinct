// @vitest-environment jsdom
import {afterEach,expect,test,vi} from 'vitest'
import {applyEinkProfile,einkPaper,readEinkPanel,readEinkProfile,setEinkProfile} from '../../public/lab/display-profile.js'
const realAgent=navigator.userAgent
const useAgent=(agent:string)=>Object.defineProperty(navigator,'userAgent',{configurable:true,get:()=>agent})
const EREADER='Mozilla/5.0 (Linux; Android 12; Go 7; wv) AppleWebKit/537.36 Chrome/131.0 Safari/537.36 TinctEink/1'
const root=document.documentElement
const settle=()=>new Promise(resolve=>setTimeout(resolve,0))
afterEach(()=>{
 useAgent(realAgent);delete (window as {Capacitor?:unknown}).Capacitor
 setEinkProfile(false);localStorage.clear();root.removeAttribute('data-theme');history.replaceState(null,'','/')
})
test('explicit e-ink choice persists and can be reversed after a query link',()=>{
 history.replaceState(null,'','/?eink=1')
 expect(readEinkProfile()).toBe(true)
 setEinkProfile(false)
 expect(readEinkProfile()).toBe(false)
 expect(document.documentElement.hasAttribute('data-eink')).toBe(false)
 setEinkProfile(true)
 expect(readEinkProfile()).toBe(true)
 expect(document.documentElement.dataset.eink).toBe('true')
 expect(localStorage.getItem('tinct:display-profile')).toBe('eink')
})
test('a normal Android browser is not automatically made e-ink',()=>{
 expect(readEinkProfile()).toBe(false)
})
test('phones and the web get no e-ink panel attributes',()=>{
 useAgent('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36')
 applyEinkProfile(readEinkProfile())
 root.setAttribute('data-theme','dark')
 expect(readEinkPanel()).toBe(false)
 expect(root.hasAttribute('data-eink-panel')).toBe(false)
 expect(root.hasAttribute('data-eink-paper')).toBe(false)
})
test('an e-reader stays an e-ink panel when the reader picks Light or Night instead of E-ink',async()=>{
 useAgent(EREADER)
 setEinkProfile(false) // Light, White, Book or Night in the Aa sheet
 expect(readEinkProfile()).toBe(false)
 expect(readEinkPanel()).toBe(true)
 expect(root.hasAttribute('data-eink')).toBe(false)
 expect(root.dataset.einkPanel).toBe('true')
 expect(root.dataset.einkPaper).toBe('light')
 root.setAttribute('data-theme','dark') // LabApp paints Night
 await settle()
 expect(root.dataset.einkPaper).toBe('night')
 root.setAttribute('data-theme','white')
 await settle()
 expect(root.dataset.einkPaper).toBe('light')
})
test('the e-ink profile turns the panel on anywhere, and its paper is always light',()=>{
 setEinkProfile(true)
 root.setAttribute('data-theme','dark')
 expect(root.dataset.einkPanel).toBe('true')
 expect(einkPaper(true,true,'dark')).toBe('light')
 expect(einkPaper(true,false,'dark')).toBe('night')
 expect(einkPaper(true,false,'light')).toBe('light')
 expect(einkPaper(true,false,null)).toBe('light')
 expect(einkPaper(false,false,'dark')).toBe(null)
})
test('the Android status bar is told the paper on an e-reader, and only there',async()=>{
 const nativePromise=vi.fn(()=>Promise.resolve())
 ;(window as {Capacitor?:unknown}).Capacitor={isNativePlatform:()=>true,nativePromise}
 useAgent('Mozilla/5.0 (Linux; Android 14; Pixel 8) Mobile')
 applyEinkProfile(false)
 expect(nativePromise).not.toHaveBeenCalled()
 useAgent(EREADER)
 root.setAttribute('data-theme','dark')
 applyEinkProfile(false)
 expect(nativePromise).toHaveBeenLastCalledWith('TinctStatusBar','setPaper',{paper:'night'})
 root.setAttribute('data-theme','light')
 await settle()
 expect(nativePromise).toHaveBeenLastCalledWith('TinctStatusBar','setPaper',{paper:'light'})
})
