import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, expect, it } from 'vitest'

const APP = path.resolve(import.meta.dirname, '../..')
const read = (file: string) => fs.readFileSync(path.join(APP, file), 'utf8')
let root = ''
afterEach(() => fs.rmSync(root, { recursive: true, force: true }))

// The build names a bundle after the file imported on demand, so a renamed file must be renamed in the script too.
const onDemand = (source: string) => [...source.matchAll(/import\('(?:\.|\.\.\/book3d)\/([\w-]+)'\)/g)].map(match => match[1])

it('the service worker never downloads the 3D book ahead: its bundles are in neither of its lists', () => {
  const start = [...read('src/main.tsx').matchAll(/import\('\.\/lab\/newReader\/book3d\/([\w-]+)'\)/g)].map(match => match[1])
  expect(start).toHaveLength(1)
  const stage = onDemand(read(`src/lab/newReader/book3d/${start[0]}.ts`))
  const rows = onDemand(read('src/lab/newReader/panels/NrSettings.tsx'))
  expect(stage).toHaveLength(1)
  expect(rows.length).toBeGreaterThan(1)
  const own = [...start, ...stage, ...rows].flatMap(name => [`${name}-AbCd_f12.js`, `${name}-AbCd_f12.css`])

  root = fs.mkdtempSync(path.join(os.tmpdir(), 'tinct-sw-'))
  fs.mkdirSync(path.join(root, 'scripts'))
  fs.mkdirSync(path.join(root, 'dist/assets'), { recursive: true })
  fs.copyFileSync(path.join(APP, 'scripts/stamp-sw-app-shell.cjs'), path.join(root, 'scripts/stamp-sw-app-shell.cjs'))
  fs.copyFileSync(path.join(APP, 'public/sw.js'), path.join(root, 'dist/sw.js'))
  fs.writeFileSync(path.join(root, 'dist/app.html'), '<script src="/assets/index-AbCd_f12.js"></script>')
  for (const name of ['index-AbCd_f12.js', 'collections-AbCd_f12.js', ...own]) fs.writeFileSync(path.join(root, 'dist/assets', name), '')
  execFileSync(process.execPath, [path.join(root, 'scripts/stamp-sw-app-shell.cjs')])

  const stamped = fs.readFileSync(path.join(root, 'dist/sw.js'), 'utf8')
  // The other bundles are listed, so the script did read this build.
  expect(stamped).toContain('"/assets/index-AbCd_f12.js"')
  expect(stamped).toContain('"/assets/collections-AbCd_f12.js"')
  expect(own.filter(name => stamped.includes(name))).toEqual([])
})
