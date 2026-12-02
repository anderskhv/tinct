// Android 1.4 e-ink rules (Anders, 1 Dec 2026, on a Boox: covers too dark, the returning reader's room too dark,
// grain on White and E-ink, Night barely visible, the status bar white over Night, the old popups).
import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'

const ROOT = new URL('../', import.meta.url)
const read = (path: string) => readFileSync(new URL(path, ROOT), 'utf8')
const sheet = read('public/lab/display-profile.css')
const rules = sheet.replace(/\/\*[\s\S]*?\*\//g, '').split('}').map(rule => rule.trim()).filter(Boolean)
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
    // Round 4: light paper with a simple flat line drawing of the room (two exact greys), no photo.
    const hero = ruleFor('html[data-eink-paper="light"] :is(#hero,.hero)')
    expect(hero).toMatch(/,#fff!important;\s*$/)
    const drawings = [...hero.matchAll(/url\("data:image\/svg\+xml,([^"]+)"\)/g)].map(m => decodeURIComponent(m[1]))
    expect(drawings).toHaveLength(2) // a window and a bookcase
    for (const drawing of drawings) {
      expect(drawing).not.toMatch(/Gradient|filter|<image|opacity/)
      for (const [, grey] of drawing.matchAll(/(?:stroke|fill)='(#[0-9a-f]+)'/g)) expect(['#ccc', '#bbb']).toContain(grey)
    }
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
    expect(light).toMatch(/--lab-pbar:#111!important/)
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

  test('version 1.6-eink, versionCode 7', () => {
    const gradle = read('android/app/build.gradle')
    expect(gradle).toMatch(/versionCode 7\n/)
    expect(gradle).toContain('versionName "1.6-eink"')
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
    expect(declsFor('html[data-eink-paper="light"] .lab .lab-pbar-swatch:is([data-testid$="-gold"],[data-testid$="-sage"])')).toContain('background:#ddd!important')
    expect(declsFor('html[data-eink-paper="light"] .lab .lab-pbar-swatch:is([data-testid$="-rose"],[data-testid$="-sky"])')).toContain('background:#bbb!important')
    expect(declsFor('html[data-eink-paper="light"] .lab .lab-pbar-swatch[data-testid$="-lavender"]')).toContain('background:#999!important')
    expect(declsFor('html[data-eink-paper="night"] .lab .lab-pbar-swatch:is([data-testid$="-gold"],[data-testid$="-sage"])')).toContain('background:#555!important')
    expect(declsFor('html[data-eink-paper="night"] .lab .lab-pbar-swatch:is([data-testid$="-rose"],[data-testid$="-sky"])')).toContain('background:#444!important')
    expect(declsFor('html[data-eink-paper="night"] .lab .lab-pbar-swatch[data-testid$="-lavender"]')).toContain('background:#333!important')
    // The second ink of a shared grey carries a dot, so the swatches read apart.
    expect(declsFor('html[data-eink-panel="true"] .lab .lab-pbar .lab-pbar-swatch:is([data-testid$="-sage"],[data-testid$="-sky"])::after')).toContain('background:var(--lab-pbar)')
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
    expect(ruleFor('html[data-eink-panel="true"] .lab .lab-pcard :is(.lab-pcard-answer')).toMatch(/font-size:21px!important/)
    expect(declsFor('html[data-eink-panel="true"] .lab .tc')).toMatch(/--tc-answer:21px!important;--tc-question:19px!important/)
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
    expect(bar).toContain("const gap = panel ? 6 : 12")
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
    for (const decl of ['flex:0 0 20px!important', 'width:20px!important', 'height:20px!important', 'min-height:20px!important', 'max-height:20px!important', 'aspect-ratio:1/1', 'border-radius:50%!important']) expect(swatch).toContain(decl)
  })
})
