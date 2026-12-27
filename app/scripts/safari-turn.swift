// Real pictures of page turns in this Mac's own Safari engine (a Mac only, never CI; Playwright repaints and hides faults
// in how layers are put on screen). The window stands off screen; the pictures are of itself alone.
//   swiftc -O scripts/safari-turn.swift -o /tmp/safari-turn && /tmp/safari-turn "<reader link>" <existing folder> ["script to run first"] [stills | frames | timing] [keys] [1100x700]
// stills (the default): four pictures in each of three turns. frames: every picture the Mac will give through each turn, with
// the moment of each in <folder>/frames.txt. timing: no pictures; the page's own clock through each turn, as JSON lines.
// keys: R and L, one letter a turn (RRL); a small letter comes 150 ms after the last instead of after a rest (Rrrr).
// The last word is the window's size, 1470x830 if not given.
import Cocoa
import WebKit
let a = CommandLine.arguments, out = a[2]
let mode = a.count > 4 ? a[4] : "stills", keys = Array(a.count > 5 ? a[5] : "RRR")
let app = NSApplication.shared; app.setActivationPolicy(.accessory)
let c = WKWebViewConfiguration(); c.websiteDataStore = .nonPersistent()
c.userContentController.addUserScript(WKUserScript(source: "localStorage.setItem('tinct:new-reader','1');" + (a.count > 3 ? a[3] : ""), injectionTime: .atDocumentStart, forMainFrameOnly: false))
let wide = (a.count > 6 ? a[6] : "1470x830").split(separator: "x").compactMap { Double($0) }
let size = NSRect(x: -3000, y: 100, width: wide[0], height: wide[1])
let w = NSWindow(contentRect: size, styleMask: [.borderless], backing: .buffered, defer: false)
let v = WKWebView(frame: NSRect(origin: .zero, size: size.size), configuration: c)
let sel = NSSelectorFromString("_setWindowOcclusionDetectionEnabled:")
if v.responds(to: sel) { typealias F = @convention(c) (AnyObject, Selector, Bool) -> Void; unsafeBitCast(v.method(for: sel), to: F.self)(v, sel, false) }
w.contentView = v; w.orderBack(nil); w.setFrameOrigin(NSPoint(x: -3000, y: 100))
print("scale", w.backingScaleFactor, "frame", w.frame)
v.load(URLRequest(url: URL(string: a[1])!))
typealias Cap = @convention(c) (CGRect, UInt32, UInt32, UInt32) -> Unmanaged<CGImage>?
let cap = unsafeBitCast(dlsym(UnsafeMutableRawPointer(bitPattern: -2), "CGWindowListCreateImage"), to: Cap.self)
let number = UInt32(w.windowNumber)
func save(_ i: CGImage, _ n: String) { try? NSBitmapImageRep(cgImage: i).representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: out + "/" + n + ".png")) }
func shot(_ n: String) { guard let i = cap(.null, 8, number, 1 | 16)?.takeRetainedValue() else { print("no image"); return }; save(i, n) }
func after(_ s: Double, _ f: @escaping () -> Void) { DispatchQueue.main.asyncAfter(deadline: .now() + s, execute: f) }
func press(_ key: Character) {
  let k = key.lowercased() == "l" ? "ArrowLeft" : "ArrowRight"
  v.evaluateJavaScript("window.__press&&__press();window.dispatchEvent(new KeyboardEvent('keydown',{key:'\(k)',code:'\(k)',bubbles:true,cancelable:true}));1")
}
var tries = 0
func turn(_ n: Int) {
  if n == 4 { exit(0) }
  press("R")
  for (k, t) in [0.42, 0.56, 0.75, 0.88].enumerated() { after(t) { shot("wk-\(n)-\(k)") } }
  after(2) { turn(n + 1) }
}
/// Pictures as fast as they come, kept in memory and written once the turn is over.
func film(_ n: Int, _ list: String) {
  if n >= keys.count { try? list.write(toFile: out + "/frames.txt", atomically: true, encoding: .utf8); exit(0) }
  var burst = 1
  while n + burst < keys.count && keys[n + burst].isLowercase { burst += 1 }
  let from = CACurrentMediaTime()
  for k in 0..<burst { after(0.15 * Double(k)) { press(keys[n + k]) } }
  DispatchQueue.global(qos: .userInitiated).async {
    var kept: [(Double, CGImage)] = []
    let until = from + 1.0 + 0.15 * Double(burst - 1)
    // One about every 8 ms: a 60 Hz screen's every frame, without loading the Mac.
    while CACurrentMediaTime() < until {
      let at = CACurrentMediaTime()
      if let i = cap(.null, 8, number, 1 | 16)?.takeRetainedValue() { kept.append((at - from, i)) }
      Thread.sleep(forTimeInterval: max(0, 0.008 - (CACurrentMediaTime() - at)))
    }
    var said = ""
    let names = kept.enumerated().map { (k, f) in (f.1, String(format: "t%d-%03d", n, k), f.0) }
    for f in names { said += "\(f.1) \(Int(f.2 * 1000))\n" }
    DispatchQueue.concurrentPerform(iterations: names.count) { k in save(names[k].0, names[k].1) }
    after(0.8) { film(n + burst, list + said) }
  }
}
/// The page's clock: the press, the first frame in which the leaf has begun to move, the frames after it.
let clock = """
window.__rows=[];window.__press=()=>{const t0=performance.now(),row={press:t0,first:null,up:null,gaps:[],long:0};__rows.push(row);let last=t0,seen=false,end=0;
const tick=()=>{const now=performance.now();if(__rows[__rows.length-1]!==row)return;const layer=document.querySelector('.nr-leaf-layer'),up=!!layer?.firstElementChild;
row.gaps.push(+(now-last).toFixed(1));last=now;if(up&&row.up===null)row.up=now-t0;
if(up&&row.first===null&&layer.getAnimations({subtree:true}).some(a=>a.currentTime>0))row.first=now-t0;
if(up)seen=true;if((seen&&!up)||now-t0>2500){if(!end)end=now;row.total=end-t0;return}requestAnimationFrame(tick)};requestAnimationFrame(tick)};1
"""
func time(_ n: Int) {
  if n == keys.count { after(1.2) { v.evaluateJavaScript("JSON.stringify(__rows)") { r, e in print(r as? String ?? "no rows \(String(describing: e))"); exit(0) } }; return }
  press(keys[n])
  after(n + 1 < keys.count && keys[n + 1].isLowercase ? 0.15 : 1.5) { time(n + 1) }
}
func ready() { tries += 1; v.evaluateJavaScript("!!document.querySelector('.lab[data-reader-ready=\"true\"][data-nr-settled=\"true\"]')") { r, _ in
  if (r as? Bool) == true { after(4) {
    if mode == "frames" { shot("rest"); film(0, "") } else if mode == "timing" { v.evaluateJavaScript(clock) { _, _ in time(0) } } else { shot("wk-rest"); turn(1) }
  } } else if tries > 60 { shot("wk-fail"); print("not ready"); exit(1) } else { after(0.5, ready) } } }
ready(); app.run()
