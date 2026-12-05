// Android 1.4 e-ink rules (Anders, 1 Dec 2026, on a Boox: covers too dark, the returning reader's room too dark,
// grain on White and E-ink, Night barely visible, the status bar white over Night, the old popups).
import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'

const ROOT = new URL('../', import.meta.url)
const read = (path: string) => readFileSync(new URL(path, ROOT), 'utf8')
const sheet = read('public/lab/display-profile.css')
// A rule inside @media is read as its own selector and declarations (the media query is a layout condition, not a scope).
const rules = sheet.replace(/\/\*[\s\S]*?\*\//g, '').split('}').map(rule => rule.trim().replace(/^@media[^{]*\{\s*/, '')).filter(Boolean)
const selectorOf = (rule: string) => rule.slice(0, rule.indexOf('{')).trim()
const ruleFor = (needle: string) => rules.find(rule => selectorOf(rule).includes(needle)) ?? ''
/** Every declaration given to exactly this selector, across the sheet. */
const declsFor = (selector: string) => rules.filter(rule => selectorOf(rule) === selector).map(rule => rule.slice(rule.indexOf('{') + 1)).join(';')

describe('the shared e-ink sheet only paints an e-ink panel', () => {
  test('every rule is scoped to data-eink-panel or data-eink-paper, so phones and the web are unchanged', () => {
    const topLevel = (selector: string) => {
      const parts: string[] = []; let depth = 0, start = 0
      for (let i = 0; i < selector.length; i++) {
        if (selector[i] === '(') depth++
        else if (selector[i] === ')') depth--
        else if (selector[i] === ',' && depth === 0) { parts.push(selector.slice(start, i)); start = i + 1 }
      }
      return [...parts, selector.slice(start)]
    }
    const unscoped = rules.map(selectorOf).filter(selector => topLevel(selector).some(part => {
      const s = part.trim()
      // The Aa sheet's E-ink swatch is drawn wherever the choice is offered (unchanged since 1.0).
      if (/^\.lab-v2-theme/.test(s)) return false
      return !/^html\[data-eink-(panel="true"|paper="(light|night)")\]/.test(s)
    }))
    expect(unscoped).toEqual([])
  })

  test('no rule is keyed on the old profile attribute alone (a Boox on Light or Night kept the grain)', () => {
    expect(sheet).not.toMatch(/html\[data-eink="true"\]/)
  })

  test('dark covers are lifted on the panel, not merely greyed', () => {
    const cover = ruleFor('html[data-eink-panel="true"] :is(img,.cover,canvas)')
    expect(cover).toMatch(/filter:grayscale\(1\) contrast\(\.72\) brightness\(1\.3\) url\("data:image\/svg\+xml,[^"]+#q"\)!important/)
    // Round 2: then posterized onto the panel's 16 greys, so a cover's flat areas do not dither between two levels.
    const svg = decodeURIComponent(cover.match(/url\("data:image\/svg\+xml,([^"#]+)#q"\)/)?.[1] ?? '')
    expect(svg).toContain("color-interpolation-filters='sRGB'")
    const tables = [...svg.matchAll(/<feFunc([RGB]) type='discrete' tableValues='([^']+)'\/>/g)]
    expect(tables.map(m => m[1])).toEqual(['R', 'G', 'B'])
    for (const [, , values] of tables) expect(values.split(' ').map(v => Math.round(Number(v) * 255))).toEqual(Array.from({ length: 16 }, (_, k) => k * 17))
    // A figure in the book's own text keeps plain greyscale.
    expect(ruleFor('html[data-eink-panel="true"] .lab :is(img,canvas)')).toMatch(/filter:grayscale\(1\)!important/)
  })

  test("the returning reader's room photo and dark spines give way to flat paper", () => {
    // Round 5: the round-4 line drawing is gone; the hero is flat paper and the library's look is the design block.
    expect(ruleFor('html[data-eink-paper="light"] :is(#hero,.hero)')).toMatch(/background:#fff!important/)
    expect(sheet).not.toMatch(/viewBox='0 0 150 (190|260)'/)
    expect(ruleFor('html[data-eink-paper="light"] :is(.reading-table,.rt-stage)')).toMatch(/background:transparent!important/)
    const spine = ruleFor('html[data-eink-paper="light"] .rt-spine')
    expect(spine).toMatch(/background:#fff!important/)
    expect(spine).toMatch(/filter:none!important/)
    expect(ruleFor('html[data-eink-paper="light"] .rt-spine em')).toMatch(/color:#111!important/)
    expect(ruleFor('html[data-eink-panel="true"] :is(.hero-shade,#scene)')).toMatch(/display:none!important/)
  })

  test('no grain on any paper: flat fills on the 16-grey grid, no fold shading', () => {
    expect(ruleFor('html[data-eink-panel="true"] .lab-page-wrap::after')).toMatch(/background:none!important/)
    expect(ruleFor('html[data-eink-panel="true"] .lab .lab-first-hint-line')).toMatch(/background:transparent!important/)
    expect(ruleFor('html[data-eink-panel="true"] .lab .lab-pcard-scrim')).toMatch(/background:transparent!important/)
    // Every colour the sheet paints is one of the panel's 16 greys (#000, #111 … #fff), so none is dithered.
    const colours = [...sheet.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/#([0-9a-f]{3,6})\b/gi)].map(m => m[1].toLowerCase())
    const offGrid = colours.filter(hex => {
      const full = hex.length === 3 ? hex.split('').map(c => c + c).join('') : hex
      const [r, g, b] = [0, 2, 4].map(i => parseInt(full.slice(i, i + 2), 16))
      return r !== g || g !== b || r % 17 !== 0
    })
    expect([...new Set(offGrid)]).toEqual([])
  })

  test('Night on the panel is black paper with near-white ink, header, pills and page number included', () => {
    const night = declsFor('html[data-eink-paper="night"] .lab')
    expect(night).toMatch(/--lab-paper:#000!important/)
    expect(night).toMatch(/--lab-pbar:#000!important/)
    expect(night).toMatch(/--lab-pcard-fill:#000!important/)
    expect(night).toMatch(/--lab-ink:#eee!important/)
    expect(night).toMatch(/--lab-ink-muted:#ccc!important/)
    expect(ruleFor('html[data-eink-paper="night"],html[data-eink-paper="night"] body')).toMatch(/background:#000!important/)
    const meta = rules.find(rule => selectorOf(rule).startsWith('html[data-eink-paper="night"]') && selectorOf(rule).includes('.lab-page-number')) ?? ''
    expect(selectorOf(meta)).toContain('.lab-header-chapter-label')
    expect(meta).toMatch(/color:#ddd!important/)
    expect(declsFor('html[data-eink-paper="night"] .lab .lab-header-chapter')).toMatch(/background:#000!important/)
    // Light papers on the panel: white, near-black ink, the selection bar black with white words.
    const light = declsFor('html[data-eink-paper="light"],html[data-eink-paper="light"] body,\nhtml[data-eink-paper="light"] .lab') + declsFor('html[data-eink-paper="light"] .lab')
    expect(light).toMatch(/--lab-paper:#fff!important/)
    expect(light).toMatch(/--lab-pbar:#fff!important;--lab-pbar-ink:#111!important/) // round 6: a light bar with an ink hairline
  })

  test('saved highlights are flat strokes on any panel, not the textured careful-hand filter', () => {
    const highlights = read('src/lab/useTextRangeHighlights.ts')
    expect(highlights).toContain("getAttribute('data-eink-panel') === 'true') return 'flat'")
    expect(highlights).toContain('html[data-eink-panel="true"] .lab${scope}::highlight(${saved})')
  })
})

describe('Android 1.4', () => {
  test("the APK is built with production's shared reader, so its selection menu and Explain card are main's", () => {
    const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> }
    expect(pkg.scripts['build:android']).toMatch(/^CAPACITOR=true VITE_SHARED_READER_DEFAULT=1 vite build /)
  })

  test('the status bar follows the paper through the TinctStatusBar plugin', () => {
    const activity = read('android/app/src/main/java/app/tinct/reader/MainActivity.java')
    expect(activity).toContain('registerPlugin(TinctStatusBarPlugin.class);')
    const plugin = read('android/app/src/main/java/app/tinct/reader/TinctStatusBarPlugin.java')
    expect(plugin).toContain('@CapacitorPlugin(name = "TinctStatusBar")')
    expect(plugin).toContain('setAppearanceLightStatusBars(!lightIcons(paper))')
    expect(read('public/lab/display-profile.js')).toContain("cap.nativePromise('TinctStatusBar','setPaper',{paper})")
    const pkg = JSON.parse(read('package.json')) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> }
    expect({ ...pkg.dependencies, ...pkg.devDependencies }).not.toHaveProperty('@capacitor/status-bar')
  })

  test('version 1.13-eink, versionCode 16', () => {
    const gradle = read('android/app/build.gradle')
    expect(gradle).toMatch(/versionCode 16\n/)
    expect(gradle).toContain('versionName "1.13-eink"')
  })

  test('1.12 diagnosis: crash reports in the review build only, and the status bar never throws', () => {
    const gradle = read('android/app/build.gradle')
    expect(gradle).toMatch(/debug \{[^}]*buildConfigField 'boolean', 'CRASH_REPORTS', 'true'/)
    expect(gradle).toMatch(/release \{[^}]*buildConfigField 'boolean', 'CRASH_REPORTS', 'false'/)
    const activity = read('android/app/src/main/java/app/tinct/reader/MainActivity.java')
    expect(activity).toContain('TinctCrashReporter.install(this);')
    expect(activity).toContain('public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail)')
    expect(read('android/app/src/main/java/app/tinct/reader/TinctStatusBarPlugin.java')).toContain('String failure = attempt(() -> apply(activity.getWindow(), paper));')
  })

  test('1.12c fix: a tinct.app redirect never reaches WebResourceResponse, and the interceptor never throws', () => {
    // 1.4 to 1.11 closed on launch: every "@2x" cover drew a 307, and a 3xx status makes WebResourceResponse throw.
    const store = read('android/app/src/main/java/app/tinct/reader/NativeBooksStore.java')
    expect(store.match(/new URL\(origin \+ urlPath\(path\)\)/g)).toHaveLength(2)
    expect(store).not.toContain(', status, "Not available"')
    expect(store.match(/servableStatus\(status\), "Not available"/g)).toHaveLength(2)
    expect(read('android/app/src/main/java/app/tinct/reader/MainActivity.java')).toContain('Could not serve " + request.getUrl().getPath() + " (handled)"')
  })
})

describe('round 2 (2 Dec 2026, simulated Boox panel)', () => {
  test('sign-in and "Keep your place" key their dark sheet on the panel, not on the e-ink profile alone', () => {
    const page = read('public/lab/sign-in/index.html')
    // With Light, White, Book or Night picked on an e-reader, data-eink is off but the panel is on.
    expect(page).not.toMatch(/html:not\(\[data-eink="true"\]\)|html\[data-eink="true"\]/)
    expect(page).toContain('html:not([data-eink-panel="true"]) .auth-page::before')
    expect(ruleFor('html[data-eink-paper="light"] :is(.auth-logo,.auth-card h1')).toMatch(/color:#111!important/)
    expect(ruleFor('html[data-eink-paper="light"] :is(.auth-free,.auth-or,.auth-note,.auth-legal,.auth-legal a')).toMatch(/color:#333!important/)
  })

  test('library shelves: dark titles and authors, solid-edged save buttons, a readable Talk and ×', () => {
    expect(ruleFor('html[data-eink-paper="light"] .cover-metadata :is(.metadata-title')).toMatch(/color:#111!important/)
    expect(ruleFor('html[data-eink-paper="light"] .cover-metadata .metadata-author')).toMatch(/color:#333!important/)
    expect(declsFor('html[data-eink-paper="light"] .save-toggle')).toMatch(/border:1px solid #111!important/)
    expect(declsFor('html[data-eink-paper="light"] .mode-buttons button:first-child')).toMatch(/background:#111!important;color:#fff!important/)
    expect(declsFor('html[data-eink-paper="light"] .rt-remove')).toMatch(/color:#111!important/)
    expect(declsFor('html[data-eink-paper="light"] .rt-mark i')).toMatch(/background:#111!important/)
  })

  test('highlights, menus, the scrim and the Aa sheet sit on exact panel levels', () => {
    const light = declsFor('html[data-eink-paper="light"] .lab'), night = declsFor('html[data-eink-paper="night"] .lab')
    // Round 4: three exact greys for the five inks (they were one shared grey: #ccc / #444).
    const inks = { gold: ['#ddd', '#555'], sage: ['#ddd', '#555'], rose: ['#bbb', '#444'], sky: ['#bbb', '#444'], lavender: ['#999', '#333'] }
    for (const [token, [onLight, onNight]] of Object.entries(inks)) {
      expect(light).toContain(`--highlight-${token}:${onLight}!important`)
      expect(night).toContain(`--highlight-${token}:${onNight}!important`)
    }
    // Round 5: the colour menu offers three greys on a panel (gold, rose, lavender), with no dots.
    const swatches = { gold: ['#ddd', '#555'], rose: ['#bbb', '#444'], lavender: ['#999', '#333'] }
    for (const [token, [onLight, onNight]] of Object.entries(swatches)) {
      expect(declsFor(`html[data-eink-paper="light"] .lab .lab-pbar-swatch[data-testid$="-${token}"]`)).toContain(`background:${onLight}!important`)
      expect(declsFor(`html[data-eink-paper="night"] .lab .lab-pbar-swatch[data-testid$="-${token}"]`)).toContain(`background:${onNight}!important`)
    }
    expect(sheet).not.toMatch(/lab-pbar-swatch[^{]*::after/)
    for (const decls of [light, night]) {
      expect(decls).toMatch(/--lab-v2-page-dim:transparent!important/)
      expect(decls).toMatch(/--lab-v2-panel-fill:1!important/)
      expect(decls).not.toMatch(/--lab-v2-[a-z-]+:rgba/)
    }
    expect(ruleFor('html[data-eink-panel="true"] .lab .lab-super-scrim')).toMatch(/background:transparent!important/)
    expect(ruleFor('html[data-eink-panel="true"] .lab .lab-v2-theme-label')).toMatch(/font-size:12px!important/)
    expect(declsFor('html[data-eink-paper="night"] .lab .lab-v2-pill')).toMatch(/background:#222!important/)
  })
})

describe('round 3 (2 Dec 2026, Anders on the round-2 panel sheets)', () => {
  test('Explain and the Ask chat read close to the page size on the panel', () => {
    expect(ruleFor('html[data-eink-panel="true"] .lab .lab-pcard :is(.lab-pcard-answer')).toMatch(/font-size:24px!important/)
    expect(declsFor('html[data-eink-panel="true"] .lab .tc')).toMatch(/--tc-answer:24px!important;--tc-question:21px!important/)
  })

  test("the chat in its sheet has no square frame (it outranks chat-thread.css's e-ink frame)", () => {
    const frame = read('public/lab/chat-thread.css').match(/html\[data-eink="true"\] \.lab \.lab-ask\.tc\.tc[^{]*\{[^}]*\}/)?.[0] ?? ''
    expect(frame).toContain('border: 1px solid #777 !important')
    expect(declsFor('html[data-eink-panel="true"] .lab .lab-pcard .lab-ask.tc.tc')).toMatch(/border-color:transparent!important/)
  })

  test('the reader menu is one solid fill with one crisp edge, no page at its corners', () => {
    expect(declsFor('html[data-eink-paper="light"] .lab .lab-super-panel')).toMatch(/background:#fff!important;outline:1px solid #111/)
    expect(declsFor('html[data-eink-paper="night"] .lab .lab-super-panel')).toMatch(/background:#000!important;outline:1px solid #eee/)
  })

  test('the reading table has no cast shadows or reflections on the panel', () => {
    expect(ruleFor('html[data-eink-panel="true"] :is(.rt-shadow,.rt-cast,.rt-refl)')).toMatch(/display:none!important/)
  })

  test('the selection bar points at the line next to it on a panel', async () => {
    const { panelBarTip } = await import('./lab/marginPhone/LabPhoneBar')
    const boxes = [
      { left: 400, right: 600, top: 100, bottom: 130 },
      { left: 30, right: 600, top: 130, bottom: 160 },
      { left: 30, right: 190, top: 170, bottom: 200 },
    ]
    expect(panelBarTip(boxes, true)).toBe(110)
    expect(panelBarTip(boxes, false)).toBe(500)
    const bar = read('src/lab/marginPhone/LabPhoneBar.tsx')
    expect(bar).toContain('panelBarPlace({ top, bottom }, lines, height, window.innerHeight)')
  })
})

describe('round 4 (2 Dec 2026)', () => {
  test('the library and sign-in stay light on the panel whatever paper the reader uses', () => {
    // Anders found the Night library too dark: round 2's "library follows Night" is reverted.
    expect(sheet).not.toContain('data-eink-follows-reader')
    expect(read('public/lab/display-profile.js')).not.toMatch(/tinct:eink-paper|follows-reader/)
    for (const page of ['public/lab/library_2/index.html', 'public/lab/sign-in/index.html']) expect(read(page)).not.toContain('data-eink-follows-reader')
  })

  test('the colour swatches are perfect circles on the panel', () => {
    const swatch = declsFor('html[data-eink-panel="true"] .lab .lab-pbar .lab-pbar-swatch')
    // Round 6: 16px circles in a thin ink ring (they were 20px).
    for (const decl of ['flex:0 0 16px!important', 'width:16px!important', 'height:16px!important', 'min-height:16px!important', 'max-height:16px!important']) expect(swatch).toContain(decl)
    expect(ruleFor('html[data-eink-panel="true"] .lab .lab-pbar .lab-pbar-swatch[data-testid')).toBe('')
    expect(declsFor('html[data-eink-panel="true"] .lab .lab-pbar .lab-pbar-swatch[aria-pressed="true"]')).toContain('outline:1px solid var(--lab-pbar-ink)!important;outline-offset:3px!important')
  })
})

describe('round 5 (2 Dec 2026)', () => {
  test('the colour menu on a panel offers three greys and writes gold, rose or lavender', async () => {
    const { PANEL_INKS, panelInk } = await import('./lab/marginPhone/LabPhoneBar')
    expect(PANEL_INKS.map(ink => ink.key)).toEqual(['gold', 'rose', 'lavender'])
    expect(['gold', 'sage', 'rose', 'sky', 'lavender'].map(color => panelInk(color as never))).toEqual(['gold', 'gold', 'rose', 'rose', 'lavender'])
  })

  test('contents: the gold accent and cream wash become ink on the panel, rows and labels grow', () => {
    expect(declsFor('html[data-eink-paper="light"] .lab .lab-contents-v2')).toMatch(/--gold:#111!important;--wash:#eee!important/)
    expect(declsFor('html[data-eink-paper="night"] .lab .lab-contents-v2')).toMatch(/--gold:#eee!important;--wash:#222!important/)
    expect(declsFor('html[data-eink-panel="true"] .lab .lab-contents-v2')).toMatch(/--row:44px!important/)
  })

  test('the panel loads Tinct\'s fonts for the library, on a panel only', () => {
    const js = read('public/lab/display-profile.js')
    expect(js).toContain("if(panel)loadPanelFonts()")
    expect(js).toContain("link.href='/fonts/tinct-fonts.css'")
  })
})

describe('round 6 (2 Dec 2026)', () => {
  test('library "C · Bookplate" (Anders\'s pick): centred page, matted covers, small-caps heads between hairlines', () => {
    expect(ruleFor('html[data-eink-paper="light"] #header')).toMatch(/border-bottom:3px double #111!important/)
    expect(ruleFor('html[data-eink-paper="light"] .hero-book canvas.cover')).toMatch(/outline:1px solid #111!important;outline-offset:6px!important/)
    expect(ruleFor('html[data-eink-paper="light"] .shelf h2')).toMatch(/font-variant:small-caps!important/)
    expect(ruleFor('html[data-eink-paper="light"] .shelf h2::before')).toMatch(/flex:1;height:1px;background:#111/)
    expect(ruleFor('html[data-eink-paper="light"] .hero-copy')).toMatch(/text-align:center!important/)
    // B's field is gone.
    expect(sheet).not.toMatch(/hero-book::before|rt-stage::before|Quiet table/)
    expect(sheet).not.toMatch(/linear-gradient|radial-gradient|box-shadow:[^n]/)
  })

  test('the panel selection bar is a light print tool with a hairline, not a black slab', () => {
    const bar = declsFor('html[data-eink-panel="true"] .lab .lab-pbar')
    expect(bar).toMatch(/height:34px!important/)
    expect(bar).toMatch(/border:1px solid var\(--lab-pbar-ink\)!important/)
    expect(declsFor('html[data-eink-paper="night"] .lab')).toMatch(/--lab-pbar:#000!important;--lab-pbar-ink:#eee!important/)
    expect(declsFor('html[data-eink-panel="true"] .lab .lab-pbar.is-away::after')).toMatch(/display:none!important/)
    // In the margin above the first line (or below the last) it keeps its own width (round 7: never full width);
    // the running head steps aside while it is open.
    expect(declsFor('html[data-eink-panel="true"] .lab .lab-pbar.is-edge')).toBe('')
    expect(declsFor('html[data-eink-panel="true"] .lab:has(.lab-pbar.is-edge.is-above) .lab-header')).toMatch(/visibility:hidden!important/)
  })

  // Round 8 (Anders on 1.12c): near the words beats never covering a line. Replaces round 6's "never covers a line
  // of text" test, whose mid-page case sent the bar to the top margin above the chapter heading.
  test('the panel selection bar sits right above the selection, over at most the adjacent line', async () => {
    const { panelBarPlace, textRows } = await import('./lab/marginPhone/LabPhoneBar')
    // Lines 30px tall with 8px gaps between 100 and 556; the page is 600 tall; the bar is 34px.
    const lines = textRows(Array.from({ length: 12 }, (_, i) => ({ top: 100 + i * 38, bottom: 130 + i * 38, width: 500, height: 30 })))
    const covered = (top: number) => lines.filter(line => top < line.bottom && top + 34 > line.top)
    // A selection mid-page (line 5): 4px above its first line, with its pointer, over line 4 only.
    const mid = panelBarPlace({ top: 252, bottom: 282 }, lines, 34, 600)
    expect(mid).toEqual({ top: 214, below: false, adjacent: true, edge: false })
    expect(covered(mid.top)).toEqual([{ top: 214, bottom: 244 }])
    // A two-line selection: still above its first line, never over the selection itself.
    const two = panelBarPlace({ top: 290, bottom: 358 }, lines, 34, 600)
    expect(two.top + 34).toBeLessThanOrEqual(290)
    // On the first line: in the margin above it (the running head steps aside).
    expect(panelBarPlace({ top: 100, bottom: 130 }, lines, 34, 600)).toEqual({ top: 62, below: false, adjacent: true, edge: true })
    // No room above (a selection at the very top of the window): right below its last line.
    expect(panelBarPlace({ top: 20, bottom: 50 }, lines, 34, 600)).toEqual({ top: 54, below: true, adjacent: true, edge: false })
    // Below, it never leaves the window.
    expect(panelBarPlace({ top: 10, bottom: 590 }, lines, 34, 600).top).toBe(562)
  })
})

describe('round 8 (5 Dec 2026, Anders on 1.12c)', () => {
  test('the email code shows its digits on the panel: the input over the boxes stays clear, the boxes keep an edge', () => {
    // The form rule paints every input white on the panel; the code input lies over the six boxes, so it hid them.
    expect(ruleFor('html[data-eink-paper="light"] :is(input,textarea,select)')).toMatch(/background:#fff!important/)
    const input = declsFor('html[data-eink-panel="true"] .auth-code-boxes input,html[data-eink-panel="true"] .auth-code-boxes input:focus-visible')
    expect(input).toMatch(/background:transparent!important/)
    expect(input).toMatch(/-webkit-text-fill-color:transparent!important/)
    expect(input).toMatch(/outline:0!important/)
    expect(declsFor('html[data-eink-paper="light"] .auth-code-box')).toMatch(/color:#111!important;outline:1px solid #777/)
    expect(declsFor('html[data-eink-paper="night"] .auth-code-box')).toMatch(/background:#000!important;color:#eee!important/)
    expect(declsFor('html[data-eink-paper="light"] .auth-code-box.is-next')).toMatch(/outline:2px solid #111/)
  })

  test('the returning reader sees a compact "Currently reading" plate with the library right under it', () => {
    expect(declsFor('html[data-eink-paper="light"].returning #library .hero')).toMatch(/height:376px!important/)
    expect(declsFor('html[data-eink-paper="light"].returning #library #shelves')).toMatch(/margin-top:0!important/)
    expect(declsFor('html[data-eink-paper="light"].returning .reading-table')).toMatch(/grid-template-columns:minmax\(0,1fr\) minmax\(0,1fr\)!important/)
    expect(declsFor('html[data-eink-paper="light"].returning .reading-table::before')).toMatch(/content:'Currently reading'.*font-variant:small-caps/)
    expect(declsFor('html[data-eink-paper="light"].returning .reading-table .rt-info')).toMatch(/grid-column:2/)
  })

  test('settings read at a comfortable size, sub-lines in ink, and every switch has an outline and an ink thumb when on', () => {
    expect(ruleFor('html[data-eink-panel="true"] .lab :is(.lab-v2-row-label,.lab-super-row-label')).toMatch(/font-size:20px!important/)
    expect(ruleFor('html[data-eink-panel="true"] .lab :is(.lab-v2-edition-current')).toMatch(/font-size:16px!important;opacity:1!important/)
    expect(ruleFor('html[data-eink-paper="light"] .lab :is(.lab-v2-edition-current')).toMatch(/color:#222!important/)
    expect(ruleFor('html[data-eink-paper="light"] .lab-ai-layer')).toMatch(/--ai-paper:#fff!important/)
    expect(ruleFor('html[data-eink-paper="light"] .lab :is(.lab-v2-switch,.lab-v2-toggle)')).toMatch(/outline:1.5px solid #111/)
    expect(ruleFor('html[data-eink-paper="light"] .lab :is(.lab-v2-row.is-toggle[aria-checked="true"] .lab-v2-switch-knob')).toMatch(/background:#111!important/)
    expect(ruleFor('html[data-eink-paper="night"] .lab :is(.lab-v2-row.is-toggle[aria-checked="true"] .lab-v2-switch-knob')).toMatch(/background:#eee!important/)
  })
})
