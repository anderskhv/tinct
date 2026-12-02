// @vitest-environment jsdom
import {afterEach,expect,test,vi} from 'vitest'
import {applyEinkProfile,einkPaper,followedTheme,readEinkPanel,readEinkProfile,setEinkProfile} from '../../public/lab/display-profile.js'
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
test('the library and sign-in keep the reader\'s Night on an e-reader, so the panel does not flash white',async()=>{
 useAgent(EREADER)
 setEinkProfile(false)
 root.setAttribute('data-theme','dark') // a Night book in the reader
 await settle()
 expect(localStorage.getItem('tinct:eink-paper')).toBe('night')
 root.removeAttribute('data-theme') // the library: no reader theme, marked to follow the reader
 root.setAttribute('data-eink-follows-reader','')
 try {
  applyEinkProfile(false)
  expect(followedTheme(root)).toBe('dark')
  expect(root.dataset.einkPaper).toBe('night')
  setEinkProfile(true) // the E-ink paper is always light
  expect(root.dataset.einkPaper).toBe('light')
  setEinkProfile(false)
  localStorage.setItem('tinct:eink-paper','light')
  applyEinkProfile(false)
  expect(root.dataset.einkPaper).toBe('light')
  // A page that does not opt in keeps light paper whatever the reader last showed.
  localStorage.setItem('tinct:eink-paper','night')
  root.removeAttribute('data-eink-follows-reader')
  applyEinkProfile(false)
  expect(root.dataset.einkPaper).toBe('light')
 } finally { root.removeAttribute('data-eink-follows-reader') }
})
test('phones and the web ignore the followed paper',()=>{
 useAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1')
 localStorage.setItem('tinct:eink-paper','night')
 root.setAttribute('data-eink-follows-reader','')
 try {
  applyEinkProfile(readEinkProfile())
  expect(root.hasAttribute('data-eink-panel')).toBe(false)
  expect(root.hasAttribute('data-eink-paper')).toBe(false)
 } finally { root.removeAttribute('data-eink-follows-reader') }
})
