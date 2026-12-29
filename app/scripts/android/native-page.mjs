import {markInternal} from '../lib/internalTraffic.cjs'

const log = value => console.log(JSON.stringify(value))

/** Observe the new process; webView({pkg}) alone can return the retiring one. */
export async function restartNativePage(device, packageId, launch) {
 const next = device.waitForEvent('webview', {
  predicate: view => view.pkg() === packageId,
  timeout: 60000,
 })
 // Attach a rejection handler immediately if the shell command itself fails.
 next.catch(() => {})
 // Diagnostics for the force-close stage, whose page has been found closed after the library loaded
 // (Dec 2026): every WebView that appears after the restart, and when the one returned closes or crashes.
 const seen = view => { if (view.pkg() === packageId) log({ nativeRestartWebview: { pid: view.pid(), at: new Date().toISOString() } }) }
 device.on('webview', seen)
 await device.shell('am force-stop ' + packageId)
 await launch()
 const view = await next
 const page = await view.page()
 view.once('close', () => log({ nativeRestartWebviewClosed: { pid: view.pid(), at: new Date().toISOString() } }))
 page.once('close', () => log({ nativeRestartPageClosed: { pid: view.pid(), at: new Date().toISOString() } }))
 page.once('crash', () => log({ nativeRestartPageCrashed: { pid: view.pid(), at: new Date().toISOString() } }))
 setTimeout(() => device.off('webview', seen), 90000).unref()
 // Tinct's own check: keep its traffic marked internal in the new WebView process.
 return markInternal(page)
}
