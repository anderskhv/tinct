// Real pictures of page turns in this Mac's own Safari engine (a Mac only, never CI; Playwright repaints and hides faults
// in how layers are put on screen). The window stands off screen; the pictures are of itself alone.
//   swiftc -O scripts/safari-turn.swift -o /tmp/safari-turn && /tmp/safari-turn "<reader link>" <existing folder> ["script to run first"]
import Cocoa
import WebKit
let a = CommandLine.arguments, out = a[2]
let app = NSApplication.shared; app.setActivationPolicy(.accessory)
let c = WKWebViewConfiguration(); c.websiteDataStore = .nonPersistent()
c.userContentController.addUserScript(WKUserScript(source: "localStorage.setItem('tinct:new-reader','1');" + (a.count > 3 ? a[3] : ""), injectionTime: .atDocumentStart, forMainFrameOnly: false))
let size = NSRect(x: -3000, y: 100, width: 1470, height: 830)
let w = NSWindow(contentRect: size, styleMask: [.borderless], backing: .buffered, defer: false)
let v = WKWebView(frame: NSRect(origin: .zero, size: size.size), configuration: c)
let sel = NSSelectorFromString("_setWindowOcclusionDetectionEnabled:")
if v.responds(to: sel) { typealias F = @convention(c) (AnyObject, Selector, Bool) -> Void; unsafeBitCast(v.method(for: sel), to: F.self)(v, sel, false) }
w.contentView = v; w.orderBack(nil); w.setFrameOrigin(NSPoint(x: -3000, y: 100))
print("scale", w.backingScaleFactor, "frame", w.frame)
v.load(URLRequest(url: URL(string: a[1])!))
typealias Cap = @convention(c) (CGRect, UInt32, UInt32, UInt32) -> Unmanaged<CGImage>?
let cap = unsafeBitCast(dlsym(UnsafeMutableRawPointer(bitPattern: -2), "CGWindowListCreateImage"), to: Cap.self)
func shot(_ n: String) {
  guard let i = cap(.null, 8, UInt32(w.windowNumber), 1 | 16)?.takeRetainedValue() else { print("no image"); return }
  try? NSBitmapImageRep(cgImage: i).representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: out + "/" + n + ".png"))
}
func after(_ s: Double, _ f: @escaping () -> Void) { DispatchQueue.main.asyncAfter(deadline: .now() + s, execute: f) }
var tries = 0
func turn(_ n: Int) {
  if n == 4 { exit(0) }
  v.evaluateJavaScript("window.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',code:'ArrowRight',bubbles:true,cancelable:true}));1")
  for (k, t) in [0.42, 0.56, 0.75, 0.88].enumerated() { after(t) { shot("wk-\(n)-\(k)") } }
  after(2) { turn(n + 1) }
}
func ready() { tries += 1; v.evaluateJavaScript("!!document.querySelector('.lab[data-reader-ready=\"true\"][data-nr-settled=\"true\"]')") { r, _ in
  if (r as? Bool) == true { after(4) { shot("wk-rest"); turn(1) } } else if tries > 60 { shot("wk-fail"); print("not ready"); exit(1) } else { after(0.5, ready) } } }
ready(); app.run()
