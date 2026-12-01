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
    expect(cover).toMatch(/filter:grayscale\(1\) contrast\(\.72\) brightness\(1\.3\)!important/)
    // A figure in the book's own text keeps plain greyscale.
    expect(ruleFor('html[data-eink-panel="true"] .lab :is(img,canvas)')).toMatch(/filter:grayscale\(1\)!important/)
  })

  test("the returning reader's room photo and dark spines give way to flat paper", () => {
    expect(ruleFor('html[data-eink-paper="light"] :is(#hero,.hero,.reading-table,.rt-stage)')).toMatch(/background:#fff!important/)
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

  test('version 1.4-eink, versionCode 5', () => {
    const gradle = read('android/app/build.gradle')
    expect(gradle).toMatch(/versionCode 5\n/)
    expect(gradle).toContain('versionName "1.4-eink"')
  })
})
