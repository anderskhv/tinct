#!/usr/bin/env node
/*
 * validate-fixtures.mjs — checks every fixture against the schema written in ../STATE-PAGE.md § 3, § 5 and § 6.
 *
 *   node docs/design/reader-redesign/build/check/validate-fixtures.mjs
 *
 * Reads ../../states/states.json (351 frames) and ../compare/old-reader.json (18 old-reader states).
 * The test ids and their data attributes are read from the table in STATE-PAGE.md § 6, the motion ids from
 * ../../spec/MOTION.md, the mark sets, text sets and canned file names from the top of states.json
 * (canned_marks, canned_text, canned_files), so this script cannot drift from them.
 * It also proves that every mark and every "select" step points at text that exists: the characters from..to of the
 * paragraph are read from the edition files of the application (app/public/data/editions-chapters/) or from the
 * fixture's text set, and a mark's "anchor" must be exactly those characters.
 * Prints one line per problem and "N problems". Exit code 0 when N is 0, else 1. No dependencies.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const PKG = path.resolve(HERE, '..', '..')
const read = rel => fs.readFileSync(path.join(PKG, rel), 'utf8')
const problems = []
const bad = (id, msg) => problems.push(`${id}: ${msg}`)

// ---- what the documents define -----------------------------------------------------------------------------------
const statePage = read('build/STATE-PAGE.md')
const idTable = statePage.slice(statePage.indexOf('## 6. Names the new reader must expose'), statePage.indexOf('## 7.'))
if (idTable.length < 200) throw new Error('STATE-PAGE.md § 6 not found')
const testIds = new Set()
for (const m of idTable.matchAll(/`((?:nr|lab)-[a-z0-9-]+)`/g)) testIds.add(m[1])
// `nr-selection-<action>` (`ask`, `explain`, …): one id per listed action
const selRow = idTable.split('\n').find(l => l.includes('`nr-selection-<action>`')) || ''
for (const m of selRow.replace(/^.*?<action>`/, '').matchAll(/`([a-z-]+)`/g)) testIds.add(`nr-selection-${m[1]}`)
// data attributes: `data-xxx="a" \| "b"` or `data-xxx="<…>"` (free value)
const dataValues = {}
for (const m of idTable.matchAll(/`(data-[a-z-]+)=((?:"[^"`]*"(?: \\\| )?)+)[^`]*`/g)) {
  const set = (dataValues[m[1]] ||= new Set())
  for (const v of m[2].matchAll(/"([^"]*)"/g)) set.add(v[1])
}
for (const m of idTable.matchAll(/`nr-card` with `data-kind` \(([^)]*)\)/g)) for (const v of m[1].matchAll(/`([a-z-]+)`/g)) (dataValues['data-kind'] ||= new Set()).add(v[1])
for (const m of idTable.matchAll(/`data-notice="<name>"` \(([^)]*)\)/g)) for (const v of m[1].matchAll(/`([a-z-]+)`/g)) (dataValues['data-notice'] ||= new Set()).add(v[1])
// any value allowed: the three named here, and every attribute whose documented value is a description in <…>
const FREE = new Set(['data-paragraph', 'data-label', 'data-notice'])
for (const [attr, set] of Object.entries(dataValues)) if ([...set].some(v => v.startsWith('<'))) FREE.add(attr)
const motionIds = new Set([...read('spec/MOTION.md').matchAll(/^### (M-\d\d) /gm)].map(m => m[1]))
const statesFile = JSON.parse(read('states/states.json'))
const cannedMarks = statesFile.canned_marks || {}, cannedText = statesFile.canned_text || {}, cannedFiles = statesFile.canned_files || {}
const canned = { chat: new Set(), ai: new Set(), own: new Set() }
for (const name of Object.keys(cannedFiles)) {
  const m = /^(chat|ai|own)\/([a-z0-9-]+)\.json$/.exec(name)
  if (!m) bad('canned_files', `"${name}" must be chat/<name>.json, ai/<name>.json or own/<name>.json`)
  else canned[m[1]].add(m[2])
}
const usedFiles = new Set(), usedSets = new Set()

// ---- the text a mark or a selection points into --------------------------------------------------------------------
const DATA = path.resolve(PKG, '..', '..', '..', 'app', 'public', 'data', 'editions-chapters')
const chapterCache = new Map()
let textChecked = 0, textUnknown = 0
function paragraphs(fx, chapter, edition) {
  const set = fx.state && fx.state.text ? cannedText[fx.state.text] : null
  if (set) return Number(set.chapter) === Number(chapter ?? fx.chapter ?? 1) ? set.paragraphs : null
  const n = chapter ?? fx.chapter ?? 1
  if (!Number.isInteger(n) || !fx.book || !(edition || fx.edition)) return null
  const file = path.join(DATA, `${fx.book}-${edition || fx.edition}`, `ch${String(n).padStart(4, '0')}.json`)
  if (!chapterCache.has(file)) chapterCache.set(file, fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).paragraphs : null)
  return chapterCache.get(file)
}
function markList(id, where, list, fx) {
  if (!Array.isArray(list)) return bad(id, `${where} must be an array`)
  const ids = new Set()
  list.forEach((m, i) => {
    const at = `${where}[${i}]`
    if (!keys(id, at, m, ['id', 'kind', 'paragraph', 'from', 'to', 'anchor', 'chapter', 'edition', 'color', 'note', 'ai', 'answer', 'number'], ['id', 'kind', 'paragraph', 'from', 'to', 'anchor'])) return
    if (typeof m.id !== 'string' || !m.id) bad(id, `${at}.id must be text`); else if (ids.has(m.id)) bad(id, `${at}.id "${m.id}" is used twice`); else ids.add(m.id)
    oneOf(id, `${at}.kind`, m.kind, ['highlight', 'note', 'ai'])
    if (!(isInt(m.paragraph) && isInt(m.from) && isInt(m.to) && m.paragraph >= 0 && m.from >= 0 && m.to > m.from)) return bad(id, `${at}: paragraph/from/to must be integers with to > from ≥ 0`)
    if ('chapter' in m && !(isInt(m.chapter) && m.chapter >= 1)) bad(id, `${at}.chapter must be an integer ≥ 1`)
    if ('color' in m) oneOf(id, `${at}.color`, m.color, ['gold', 'rose', 'sage', 'sky', 'lavender'])
    if ('edition' in m && !edition(m.edition)) bad(id, `${at}.edition is not an edition key`)
    if ('note' in m && (m.kind !== 'note' || typeof m.note !== 'string')) bad(id, `${at}.note is text and goes with kind "note"`)
    if (m.kind === 'ai') oneOf(id, `${at}.ai`, m.ai, ['ask', 'explain', 'simplify', 'evaluate', 'counterpoint', 'define'])
    else if ('ai' in m || 'answer' in m) bad(id, `${at}: "ai" and "answer" go with kind "ai"`)
    if ('answer' in m && typeof m.answer !== 'string') bad(id, `${at}.answer must be text`)
    if ('number' in m && !(isInt(m.number) && m.number >= 1)) bad(id, `${at}.number must be an integer ≥ 1`)
    if (typeof m.anchor !== 'string' || m.anchor.length !== m.to - m.from) return bad(id, `${at}.anchor must be the ${m.to - m.from} characters from..to`)
    const text = paragraphs(fx, m.chapter, m.edition)
    if (!text) { textUnknown++; return }
    textChecked++
    if (typeof text[m.paragraph] !== 'string') bad(id, `${at}: the chapter has no paragraph ${m.paragraph}`)
    else if (text[m.paragraph].slice(m.from, m.to) !== m.anchor) bad(id, `${at}: anchor not found: paragraph ${m.paragraph}, characters ${m.from}–${m.to} read "${text[m.paragraph].slice(m.from, m.to).slice(0, 60)}", not "${m.anchor.slice(0, 60)}"`)
  })
}
const oldCannedMarks = new Set(['two-highlights']) // compare/old-reader.json, named in COMPARE.md § 8

// ---- the schema of STATE-PAGE.md § 3 and § 5 ----------------------------------------------------------------------
const LAYOUTS = ['spread', 'margin', 'compare', 'one-pane', 'tablet-upright', 'tablet-flat', 'phone', 'phone-sideways', 'library', 'board']
const THEMES = ['book', 'light', 'white', 'dark']
const isInt = v => Number.isInteger(v)
const isObj = v => v && typeof v === 'object' && !Array.isArray(v)
const keys = (id, where, obj, allowed, required = []) => {
  if (!isObj(obj)) { bad(id, `${where} must be an object`); return false }
  for (const k of Object.keys(obj)) if (!allowed.includes(k)) bad(id, `${where}: unknown key "${k}"`)
  for (const k of required) if (!(k in obj)) bad(id, `${where}: missing "${k}"`)
  return true
}
const oneOf = (id, where, v, list) => { if (!list.includes(v)) bad(id, `${where}: ${JSON.stringify(v)} is not one of ${list.join(', ')}`) }
const edition = v => typeof v === 'string' && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(v)
const iso = v => typeof v === 'string' && !Number.isNaN(Date.parse(v))
const hex = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)

function selector(id, where, sel) {
  if (typeof sel !== 'string' || !sel) return bad(id, `${where}: needs a selector`)
  // Old-reader fixtures: production's own lab-… ids, and p.lab-hearing-line for the one selection (STATE-PAGE.md § 5).
  if (/^O\d\d$/.test(id)) { if (!/^(\[data-testid="lab-[a-z0-9-]+"\](\[data-[a-z-]+="[^"]*"\])*|p\.lab-hearing-line)$/.test(sel)) bad(id, `${where}: "${sel}" must be a production lab-… test id or p.lab-hearing-line`); return }
  const parts = [...sel.matchAll(/\[([a-z-]+)="([^"]*)"\]/g)]
  if (parts.map(p => p[0]).join('') !== sel) return bad(id, `${where}: "${sel}" must be only [data-testid="…"] and [data-…="…"] parts`)
  if (!parts.length || parts[0][1] !== 'data-testid') return bad(id, `${where}: "${sel}" must start with [data-testid="…"]`)
  if (!testIds.has(parts[0][2])) bad(id, `${where}: test id "${parts[0][2]}" is not in STATE-PAGE.md § 6`)
  for (const [, attr, value] of parts.slice(1)) {
    if (!(attr in dataValues) && !FREE.has(attr)) bad(id, `${where}: attribute ${attr} is not in STATE-PAGE.md § 6`)
    else if (!FREE.has(attr) && !dataValues[attr].has(value)) bad(id, `${where}: ${attr}="${value}" is not in STATE-PAGE.md § 6`)
  }
}

const STEP = {
  click: { need: ['target'], may: ['index'] }, hover: { need: ['target'], may: ['index'] }, focus: { need: ['target'], may: [] },
  key: { need: ['key'], may: [] }, type: { need: ['target', 'text'], may: [] },
  select: { need: ['target', 'from', 'to'], may: ['via'] }, scroll: { need: ['paragraph', 'top'], may: ['chapter'] }, wait: { need: [], may: ['for', 'gone', 'ms'] },
}
function steps(id, list, fx) {
  if (!Array.isArray(list)) return bad(id, 'state.steps must be an array')
  list.forEach((step, i) => {
    const where = `state.steps[${i}]`
    if (!isObj(step) || !STEP[step.do]) return bad(id, `${where}: "do" must be one of ${Object.keys(STEP).join(', ')}`)
    const spec = STEP[step.do]
    keys(id, where, step, ['do', ...spec.need, ...spec.may], spec.need)
    if ('target' in step) selector(id, `${where}.target`, step.target)
    if ('index' in step && !(isInt(step.index) && step.index >= 0)) bad(id, `${where}.index must be an integer ≥ 0`)
    if (step.do === 'key' && !/^([A-Za-z]+\+)*([A-Za-z0-9?]|[A-Z][A-Za-z]+)$/.test(String(step.key))) bad(id, `${where}.key "${step.key}" is not a key name`)
    if (step.do === 'select') {
      if (!(isInt(step.from) && isInt(step.to) && step.from >= 0 && step.to > step.from)) bad(id, `${where}: from/to must be integers with to > from ≥ 0`)
      if ('via' in step && step.via !== 'range') bad(id, `${where}.via must be "range"`)
      // The characters must exist: the target names a paragraph of the fixture's chapter.
      const para = /^\[data-testid="nr-paragraph"\]\[data-paragraph="(\d+)"\]$/.exec(String(step.target))
      const text = para ? paragraphs(fx, undefined, undefined) : null
      if (para && text) { textChecked++; if (typeof text[Number(para[1])] !== 'string' || step.to > text[Number(para[1])].length) bad(id, `${where}: paragraph ${para[1]} has no characters ${step.from}–${step.to}`) }
      else if (para) textUnknown++
    }
    if (step.do === 'wait') {
      if (('for' in step) === ('ms' in step)) bad(id, `${where}: give "for" or "ms", not both and not neither`)
      if ('for' in step) selector(id, `${where}.for`, step.for)
      if ('ms' in step && !(isInt(step.ms) && step.ms >= 0 && step.ms <= 5000)) bad(id, `${where}.ms must be 0–5000`)
    }
    if (step.do === 'scroll') scrollTo(id, where, step, ['do'])
  })
}

function scrollTo(id, where, v, extra = []) {
  if (!keys(id, where, v, ['paragraph', 'top', 'chapter', ...extra], ['paragraph', 'top'])) return
  if (!(isInt(v.paragraph) && v.paragraph >= 0)) bad(id, `${where}.paragraph must be an integer ≥ 0`)
  if (typeof v.top !== 'number') bad(id, `${where}.top must be a number of px`)
  if ('chapter' in v && !(isInt(v.chapter) && v.chapter >= 1)) bad(id, `${where}.chapter must be an integer ≥ 1`)
}

const STATE = {
  newReader: (id, v) => typeof v === 'boolean' || bad(id, 'state.newReader must be a boolean'),
  account: (id, v) => oneOf(id, 'state.account', v, ['guest', 'free', 'premium']),
  place: (id, v) => { if (keys(id, 'state.place', v, ['paragraph', 'word', 'page'])) for (const [k, n] of Object.entries(v)) if (!(isInt(n) && n >= 0)) bad(id, `state.place.${k} must be an integer ≥ 0`) },
  cloudPlace: (id, v) => {
    if (!keys(id, 'state.cloudPlace', v, ['chapter', 'paragraph', 'device', 'at', 'delay'])) return
    if ('chapter' in v && !(isInt(v.chapter) || typeof v.chapter === 'string')) bad(id, 'state.cloudPlace.chapter must be an integer or a title')
    if ('paragraph' in v && !isInt(v.paragraph)) bad(id, 'state.cloudPlace.paragraph must be an integer')
    if ('at' in v && !iso(v.at)) bad(id, 'state.cloudPlace.at must be an ISO time')
    if ('delay' in v && !(v.delay === 'hang' || (isInt(v.delay) && v.delay >= 0))) bad(id, 'state.cloudPlace.delay must be milliseconds or "hang"')
  },
  firstVisit: (id, v) => typeof v === 'boolean' || bad(id, 'state.firstVisit must be a boolean'),
  prefs: (id, v) => {
    if (!isObj(v)) return bad(id, 'state.prefs must be an object')
    if ('narrationVoice' in v) oneOf(id, 'state.prefs.narrationVoice', v.narrationVoice, ['f', 'm', 'orion', 'eve'])
    if ('shakespeareLayout' in v) oneOf(id, 'state.prefs.shakespeareLayout', v.shakespeareLayout, ['verse', 'flowing'])
    if ('fontSize' in v && typeof v.fontSize !== 'number') bad(id, 'state.prefs.fontSize must be a number')
  },
  marks: (id, v, fx) => {
    if (typeof v === 'string') {
      if (fx.id.startsWith('O') && oldCannedMarks.has(v)) return
      if (!cannedMarks[v]) return bad(id, `state.marks: no set "${v}" in canned_marks of states/states.json`)
      usedSets.add(v)
      return
    }
    markList(id, 'state.marks', v, fx)
  },
  finished: (id, v) => (Array.isArray(v) && v.every(e => isInt(e) || (Array.isArray(e) && e.length === 2 && e.every(isInt) && e[0] >= 1 && e[1] >= e[0]))) || bad(id, 'state.finished must be an array of chapter numbers or [first, last] pairs'),
  compareWith: (id, v, fx) => { if (!edition(v)) bad(id, 'state.compareWith must be an edition key'); if (!['compare', 'spread'].includes(fx.layout)) bad(id, 'state.compareWith needs layout "compare" or "spread"') },
  ai: (id, v, fx) => {
    if (!keys(id, 'state.ai', v, ['kind', 'mode', 'text', 'chars', 'error'], ['kind', 'mode'])) return
    oneOf(id, 'state.ai.kind', v.kind, ['ask', 'explain', 'simplify', 'evaluate', 'counterpoint', 'define', 'primer', 'summary', 'catch-up', 'quiz'])
    oneOf(id, 'state.ai.mode', v.mode, ['waiting', 'streaming', 'interrupted', 'done', 'error'])
    if ('error' in v) oneOf(id, 'state.ai.error', v.error, ['offline', 'server', 'allowance', 'guest-limit'])
    if ((v.mode === 'error' || v.mode === 'interrupted') && !('error' in v)) bad(id, `state.ai: mode "${v.mode}" needs "error"`)
    if (v.mode === 'interrupted' && !isInt(v.chars)) bad(id, 'state.ai: mode "interrupted" needs "chars"')
    if ('chars' in v && !(isInt(v.chars) && v.chars >= 0)) bad(id, 'state.ai.chars must be an integer ≥ 0')
    if ('text' in v) { if (!canned.ai.has(v.text)) bad(id, `state.ai.text: no canned file "ai/${v.text}.json" in canned_files of states/states.json`); usedFiles.add(`ai/${v.text}.json`) }
    if ((v.kind === 'quiz') !== ('quiz' in fx.state)) bad(id, 'state.ai.kind "quiz" and state.quiz go together')
  },
  quiz: (id, v) => {
    if (!keys(id, 'state.quiz', v, ['status', 'question', 'of', 'verdict', 'right', 'done'])) return
    if ('status' in v) { if (v.status !== 'loading' || Object.keys(v).length !== 1) bad(id, 'state.quiz: {"status":"loading"} stands alone') ; return }
    if (!(isInt(v.question) && isInt(v.of) && v.question >= 1 && v.question <= v.of)) bad(id, 'state.quiz: question/of must be integers with 1 ≤ question ≤ of')
    if ('verdict' in v) oneOf(id, 'state.quiz.verdict', v.verdict, ['right', 'nearly', 'wrong'])
    if ('done' in v && !(v.done === true && isInt(v.right) && v.right <= v.of)) bad(id, 'state.quiz: "done" must be true and come with "right"')
  },
  chat: (id, v) => { if (!canned.chat.has(v)) bad(id, `state.chat: no canned file "chat/${v}.json" in canned_files of states/states.json`); usedFiles.add(`chat/${v}.json`) },
  allowance: (id, v) => {
    if (!keys(id, 'state.allowance', v, ['usedFraction', 'state', 'hasTopUp', 'resetsAt'], ['usedFraction', 'state'])) return
    if (!(typeof v.usedFraction === 'number' && v.usedFraction >= 0 && v.usedFraction <= 1)) bad(id, 'state.allowance.usedFraction must be 0–1')
    oneOf(id, 'state.allowance.state', v.state, ['ok', 'low', 'used_up'])
    if ('hasTopUp' in v && typeof v.hasTopUp !== 'boolean') bad(id, 'state.allowance.hasTopUp must be a boolean')
    if ('resetsAt' in v && !iso(v.resetsAt)) bad(id, 'state.allowance.resetsAt must be an ISO time')
  },
  readingTime: (id, v) => {
    if (!Array.isArray(v)) return bad(id, 'state.readingTime must be an array')
    v.forEach((r, i) => { if (keys(id, `state.readingTime[${i}]`, r, ['day', 'bookId', 'read', 'listen'], ['day', 'bookId']) && !/^\d{4}-\d\d-\d\d$/.test(r.day)) bad(id, `state.readingTime[${i}].day must be YYYY-MM-DD`) })
  },
  guestAiActions: (id, v) => (isInt(v) && v >= 0) || bad(id, 'state.guestAiActions must be an integer ≥ 0'),
  progressMode: (id, v) => oneOf(id, 'state.progressMode', v, ['chapter', 'book']),
  offlineBooks: (id, v) => (Array.isArray(v) && v.every(b => typeof b === 'string' && b)) || bad(id, 'state.offlineBooks must be an array of book ids'),
  otherBooks: (id, v) => {
    if (!Array.isArray(v)) return bad(id, 'state.otherBooks must be an array')
    v.forEach((b, i) => { if (keys(id, `state.otherBooks[${i}]`, b, ['book', 'chapter', 'paragraph'], ['book', 'chapter', 'paragraph'])) book(id, `state.otherBooks[${i}].book`, b.book) })
  },
  followRequests: (id, v) => (isInt(v) && v >= 0) || bad(id, 'state.followRequests must be an integer ≥ 0'),
  modernWait: (id, v) => {
    if (!keys(id, 'state.modernWait', v, ['kind', 'done', 'total', 'estimate', 'offerOriginal'], ['kind', 'done', 'total'])) return
    oneOf(id, 'state.modernWait.kind', v.kind, ['writing'])
    if (!(isInt(v.done) && isInt(v.total) && v.done >= 0 && v.done <= v.total)) bad(id, 'state.modernWait: done/total must be integers with 0 ≤ done ≤ total')
    if ('estimate' in v && typeof v.estimate !== 'string') bad(id, 'state.modernWait.estimate must be text')
    if ('offerOriginal' in v && typeof v.offerOriginal !== 'boolean') bad(id, 'state.modernWait.offerOriginal must be a boolean')
  },
  audio: (id, v) => {
    if (!keys(id, 'state.audio', v, ['status', 'time', 'duration', 'speed', 'at', 'error', 'unavailable'], ['status'])) return
    if ('at' in v && keys(id, 'state.audio.at', v.at, ['paragraph', 'title', 'word', 'chapter'], ['word'])) {
      if (('paragraph' in v.at) === ('title' in v.at)) bad(id, 'state.audio.at: give "paragraph" or "title": true, not both and not neither')
      if ('title' in v.at && v.at.title !== true) bad(id, 'state.audio.at.title must be true')
      for (const k of ['paragraph', 'word']) if (k in v.at && !(isInt(v.at[k]) && v.at[k] >= 0)) bad(id, `state.audio.at.${k} must be an integer ≥ 0`)
      if ('chapter' in v.at && !(isInt(v.at.chapter) && v.at.chapter >= 1)) bad(id, 'state.audio.at.chapter must be an integer ≥ 1')
    }
    oneOf(id, 'state.audio.status', v.status, ['loading', 'playing', 'paused', 'ended', 'error', 'trial-ended'])
    for (const k of ['time', 'duration']) if (k in v && !(typeof v[k] === 'number' && v[k] >= 0)) bad(id, `state.audio.${k} must be seconds ≥ 0`)
    if ('time' in v && 'duration' in v && v.time > v.duration) bad(id, 'state.audio.time is past duration')
    if ('speed' in v && !(typeof v.speed === 'number' && v.speed >= 0.5 && v.speed <= 3 && (v.speed * 4) % 1 === 0)) bad(id, 'state.audio.speed must be 0.5–3 in steps of 0.25')
    if ('error' in v) { oneOf(id, 'state.audio.error', v.error, ['budget_exhausted', 'text_mismatch', 'start_failed', 'stalled']); if (v.status !== 'error') bad(id, 'state.audio.error needs status "error"') }
    if ('unavailable' in v) { oneOf(id, 'state.audio.unavailable', v.unavailable, ['chapter', 'edition']); if (v.status !== 'error') bad(id, 'state.audio.unavailable needs status "error"') }
  },
  talk: (id, v) => {
    if (!keys(id, 'state.talk', v, ['status', 'caption', 'muted', 'minimised'], ['status'])) return
    oneOf(id, 'state.talk.status', v.status, ['connecting', 'listening', 'thinking', 'speaking', 'error', 'mic-denied', 'trial-ended'])
    for (const k of ['muted', 'minimised']) if (k in v && typeof v[k] !== 'boolean') bad(id, `state.talk.${k} must be a boolean`)
  },
  network: (id, v) => oneOf(id, 'state.network', v, ['online', 'offline']),
  routes: (id, v) => {
    if (!isObj(v)) return bad(id, 'state.routes must be an object')
    for (const [route, answer] of Object.entries(v)) {
      if (!/^\/(api|data|rest|auth)\//.test(route)) bad(id, `state.routes: "${route}" must be a path under /api/, /data/, /rest/ or /auth/`)
      if (!['hang', 'offline', 500, 401, 402, 429].includes(answer)) bad(id, `state.routes["${route}"]: ${JSON.stringify(answer)} is not hang, offline, 500, 401, 402 or 429`)
    }
  },
  now: (id, v) => iso(v) || bad(id, 'state.now must be an ISO time'),
  reducedMotion: (id, v) => typeof v === 'boolean' || bad(id, 'state.reducedMotion must be a boolean'),
  motion: (id, v) => {
    if (!keys(id, 'state.motion', v, ['id', 'progress'], ['id', 'progress'])) return
    if (!motionIds.has(v.id)) bad(id, `state.motion.id "${v.id}" is not a motion in spec/MOTION.md`)
    if (!(typeof v.progress === 'number' && v.progress >= 0 && v.progress <= 1)) bad(id, 'state.motion.progress must be 0–1')
  },
  cloth: (id, v) => { if (keys(id, 'state.cloth', v, ['top', 'bottom'], ['top', 'bottom']) && !(hex(v.top) && hex(v.bottom))) bad(id, 'state.cloth: top and bottom must be #rrggbb') },
  steps: (id, v, fx) => steps(id, v, fx),
  header: (id, v, fx) => { oneOf(id, 'state.header', v, ['lit', 'quiet']); if (['phone', 'phone-sideways', 'library', 'board'].includes(fx.layout)) bad(id, `state.header is not read in layout "${fx.layout}"`) },
  scroll: (id, v, fx) => { scrollTo(id, 'state.scroll', v); if (!['margin', 'phone-sideways'].includes(fx.layout)) bad(id, 'state.scroll needs layout "margin" or "phone-sideways"') },
  pagination: (id, v) => {
    if (!keys(id, 'state.pagination', v, ['pages', 'page', 'folio', 'chapterPercent', 'bookPercent'])) return
    for (const [k, n] of Object.entries(v)) if (!(isInt(n) && n >= 0)) bad(id, `state.pagination.${k} must be an integer ≥ 0`)
    if ('page' in v && 'pages' in v && !(v.page >= 1 && v.page <= v.pages)) bad(id, 'state.pagination: 1 ≤ page ≤ pages')
    for (const k of ['chapterPercent', 'bookPercent']) if (k in v && v[k] > 100) bad(id, `state.pagination.${k} is over 100`)
  },
  open: (id, v) => {
    if (!keys(id, 'state.open', v, ['panel', 'card', 'talk', 'chat'])) return
    if (Object.keys(v).length !== 1) return bad(id, 'state.open names exactly one thing')
    if ('panel' in v && !(dataValues['data-panel'] || new Set()).has(v.panel)) bad(id, `state.open.panel "${v.panel}" is not a data-panel of STATE-PAGE.md § 6`)
    if ('card' in v && !(dataValues['data-kind'] || new Set()).has(v.card)) bad(id, `state.open.card "${v.card}" is not a card kind of STATE-PAGE.md § 6`)
    for (const k of ['talk', 'chat']) if (k in v && v[k] !== true) bad(id, `state.open.${k} must be true`)
  },
  eink: (id, v) => typeof v === 'boolean' || bad(id, 'state.eink must be a boolean'),
  text: (id, v, fx) => {
    const set = cannedText[v]
    if (!set) return bad(id, `state.text: no set "${v}" in canned_text of states/states.json`)
    usedSets.add(v)
    if (set.book !== fx.book) bad(id, `state.text: the set "${v}" is the text of ${set.book}, not of ${fx.book}`)
  },
  hyphenation: (id, v) => typeof v === 'boolean' || bad(id, 'state.hyphenation must be a boolean'),
  safeAreaTop: (id, v) => (isInt(v) && v >= 0) || bad(id, 'state.safeAreaTop must be an integer ≥ 0'),
}
function book(id, where, v) {
  if (typeof v !== 'string' || !/^(own:)?[a-z0-9]+(-[a-z0-9]+)*$/.test(v)) return bad(id, `${where}: "${v}" is not a book id`)
  if (v.startsWith('own:')) { if (!canned.own.has(v.slice(4))) bad(id, `${where}: no canned file "own/${v.slice(4)}.json" in canned_files of states/states.json`); usedFiles.add(`own/${v.slice(4)}.json`) }
}

function fixture(entry, { old }) {
  const id = String(entry.id), fx = entry.fixture
  if (!(old ? /^O\d\d$/ : /^F\d{3}$/).test(id)) bad(id, 'bad id')
  if (!old) {
    const SLICES = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7']
    oneOf(id, 'slice', entry.slice, SLICES); oneOf(id, 'judged_in', entry.judged_in, SLICES)
    if (SLICES.indexOf(entry.judged_in) < SLICES.indexOf(entry.slice)) bad(id, `judged_in ${entry.judged_in} is earlier than slice ${entry.slice}`)
    if (entry.judged_in !== entry.slice && !(typeof entry.judged_in_why === 'string' && entry.judged_in_why.trim())) bad(id, 'judged_in differs from slice, so judged_in_why must say why')
    if ('owner_sample' in entry && entry.owner_sample !== true) bad(id, 'owner_sample is true or absent')
    if ('errata' in entry && !(Array.isArray(entry.errata) && entry.errata.every(e => isObj(e) && ['shows', 'build', 'rule'].every(k => typeof e[k] === 'string' && e[k])))) bad(id, 'errata must be a list of { shows, build, rule }')
  }
  oneOf(id, 'compare', entry.compare, ['pixel', 'structural', 'manual'])
  if (!keys(id, 'fixture', fx, ['id', 'book', 'chapter', 'edition', 'layout', 'theme', 'viewport', 'state'], ['id', 'layout'])) return
  if (fx.id !== id) bad(id, `fixture.id is "${fx.id}"`)
  oneOf(id, 'fixture.layout', fx.layout, LAYOUTS)
  if (fx.layout === 'board') { if (entry.compare !== 'manual') bad(id, 'layout "board" needs compare "manual"') }
  else if (!('book' in fx)) bad(id, 'fixture.book is required')
  if ('book' in fx) book(id, 'fixture.book', fx.book)
  if ('chapter' in fx && !((isInt(fx.chapter) && fx.chapter >= 1) || (typeof fx.chapter === 'string' && fx.chapter.trim()))) bad(id, 'fixture.chapter must be an integer ≥ 1 or a chapter title')
  if ('edition' in fx && !edition(fx.edition)) bad(id, 'fixture.edition is not an edition key')
  if ('theme' in fx) oneOf(id, 'fixture.theme', fx.theme, THEMES)
  if ('viewport' in fx) {
    const v = fx.viewport
    if (keys(id, 'fixture.viewport', v, ['width', 'height', 'scale', 'clip'], ['width', 'height', 'scale'])) {
      if (!(isInt(v.width) && isInt(v.height) && v.width > 0 && v.height > 0)) bad(id, 'fixture.viewport: width and height must be positive integers')
      if (![1, 2, 3].includes(v.scale)) bad(id, 'fixture.viewport.scale must be 1, 2 or 3')
      if ('clip' in v) keys(id, 'fixture.viewport.clip', v.clip, ['x', 'y', 'width', 'height'], ['x', 'y', 'width', 'height'])
    }
  }
  const state = fx.state ?? {}
  if (!isObj(state)) return bad(id, 'fixture.state must be an object')
  for (const [k, v] of Object.entries(state)) { if (!STATE[k]) bad(id, `state: unknown key "${k}"`); else STATE[k](id, v, { ...fx, state }) }
  if (old && state.newReader !== false) bad(id, 'an old-reader fixture needs state.newReader false')
  if (!old && 'newReader' in state && state.newReader !== true) bad(id, 'a frame fixture must not switch the new reader off')
  // § 3 rule 5: a first opening has no place and waits for the title page first
  const first = (state.steps || [])[0]
  if (first && first.do === 'wait' && /nr-title-page/.test(first.for || '') && 'place' in state) bad(id, 'a first-opening fixture (first step waits for nr-title-page) must not have "place"')
}

// ---- every key the schema names must be in STATE-PAGE.md § 3, and the other way round -------------------------------
const keyTable = statePage.slice(statePage.indexOf('### `state` keys'), statePage.indexOf('### Marks'))
const documented = new Set([...keyTable.matchAll(/^\| `([A-Za-z]+)` \|/gm)].map(m => m[1]))
for (const k of Object.keys(STATE)) if (!documented.has(k)) bad('schema', `state key "${k}" is checked here but has no row in STATE-PAGE.md § 3`)
for (const k of documented) if (!STATE[k]) bad('schema', `state key "${k}" has a row in STATE-PAGE.md § 3 but no check here`)

// ---- the named sets themselves ----------------------------------------------------------------------------------------
for (const [name, set] of Object.entries(cannedMarks)) {
  if (!isObj(set) || typeof set.what !== 'string') { bad(`canned_marks.${name}`, 'a set is { "what": text, "marks": [ … ] }'); continue }
  markList(`canned_marks.${name}`, 'marks', set.marks, { book: 'moby-dick', edition: 'original-en', chapter: 1, state: {} })
}
for (const [name, set] of Object.entries(cannedText)) {
  if (!isObj(set) || typeof set.book !== 'string' || !isInt(set.chapter) || !Array.isArray(set.paragraphs) || !set.paragraphs.every(p => typeof p === 'string' && p)) bad(`canned_text.${name}`, 'a set is { "what", "book", "chapter", "title", "paragraphs": [text, …] }')
}
for (const [name, file] of Object.entries(cannedFiles)) {
  if (!isObj(file) || typeof file.what !== 'string' || !Array.isArray(file.frames) || !file.frames.length) bad(`canned_files.${name}`, 'an entry is { "what": text, "frames": [ids] }')
}

const states = statesFile.frames
const olds = JSON.parse(read('build/compare/old-reader.json')).frames
const frameIds = JSON.parse(read('frames.json'))
const listed = (Array.isArray(frameIds) ? frameIds : frameIds.frames).map(f => String(f.id))
const have = new Set(states.map(f => f.id))
for (const id of listed) if (!have.has(id)) bad(id, 'in frames.json but has no entry in states/states.json')
for (const id of have) if (!listed.includes(id)) bad(id, 'in states/states.json but not in frames.json')
if (new Set(states.map(f => f.id)).size !== states.length) bad('states.json', 'duplicate frame ids')
for (const entry of states) fixture(entry, { old: false })
for (const entry of olds) fixture(entry, { old: true })

for (const name of Object.keys(cannedMarks)) if (!usedSets.has(name)) bad(`canned_marks.${name}`, 'no fixture names this set')
for (const name of Object.keys(cannedText)) if (!usedSets.has(name)) bad(`canned_text.${name}`, 'no fixture names this set')
for (const [name, file] of Object.entries(cannedFiles)) {
  if (!usedFiles.has(name)) bad(`canned_files.${name}`, 'no fixture names this file')
  const kind = name.split('/')[0], short = name.split('/')[1].replace(/\.json$/, '')
  const users = states.filter(f => { const fx = f.fixture || {}, st = fx.state || {}; return kind === 'chat' ? st.chat === short : kind === 'ai' ? (st.ai && st.ai.text === short) : (fx.book === `own:${short}` || (st.otherBooks || []).some(b => b.book === `own:${short}`)) }).map(f => f.id)
  if (isObj(file) && Array.isArray(file.frames) && file.frames.join() !== users.join()) bad(`canned_files.${name}`, `"frames" lists ${file.frames.join(', ')}; the fixtures that name it are ${users.join(', ')}`)
}

const used = new Set()
for (const f of [...states, ...olds]) for (const k of Object.keys((f.fixture && f.fixture.state) || {})) used.add(k)
for (const line of problems) console.log(line)
console.log(`${states.length} frame fixtures and ${olds.length} old-reader fixtures checked; ${used.size} of ${Object.keys(STATE).length} state keys in use; ${testIds.size} test ids known; ${textChecked} marks and selections checked against the text${textUnknown ? `, ${textUnknown} not checked (their chapter file is not in app/public/data/editions-chapters/)` : ''}; ${problems.length} problems`)
process.exit(problems.length ? 1 : 0)
