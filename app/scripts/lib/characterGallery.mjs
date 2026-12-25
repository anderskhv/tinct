/** Whether the title page offers the Character gallery, as the reader's own source says it (src/lab/labBookCharacters.ts). */
import fs from 'node:fs'

const source = fs.readFileSync(new URL('../../src/lab/labBookCharacters.ts', import.meta.url), 'utf8')
const found = source.match(/export const CHARACTER_GALLERY_OFFERED: boolean = (true|false)/)
if (!found) throw new Error('CHARACTER_GALLERY_OFFERED not found in src/lab/labBookCharacters.ts')
export const CHARACTER_GALLERY_OFFERED = found[1] === 'true'
