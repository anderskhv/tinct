/** What reached the screen in a film by safari-turn.swift: when the picture first changed, and the longest it stood still while the leaf was moving.
 *   node scripts/turn-lab-screen.mjs <film folder> … */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
const ffmpeg = process.env.FFMPEG || 'ffmpeg'
for (const dir of process.argv.slice(2)) {
  const rows = fs.readFileSync(dir + '/frames.txt', 'utf8').trim().split('\n').map(l => l.split(' '))
  for (const turn of [...new Set(rows.map(r => r[0].split('-')[0]))]) {
    const own = rows.filter(r => r[0].startsWith(turn + '-'))
    const w = 490, h = 276, size = w * h
    const raw = execFileSync(ffmpeg, ['-loglevel', 'error', '-i', `${dir}/${turn}-%03d.png`, '-vf', `scale=${w}:${h},format=gray`, '-f', 'rawvideo', '-'], { maxBuffer: 1 << 30 })
    const moved = own.map((_, k) => { if (!k) return 0; let n = 0; for (let i = 0; i < size; i++) if (Math.abs(raw[k * size + i] - raw[(k - 1) * size + i]) > 6) n++; return n })
    const at = own.map(r => Number(r[1])).filter((_, k) => moved[k] > 12)
    // The page turns from the first change that is followed by steady ones; the change of the live page under the copies is unseen.
    const gaps = at.slice(1).map((t, i) => [t - at[i], at[i]]), body = gaps.filter(g => g[1] < at[0] + 420)
    console.log(dir.split('/').pop(), turn, 'first change', at[0], 'ms; pictures', at.length, '; longest stills', body.sort((a, b) => b[0] - a[0]).slice(0, 3).map(g => `${g[0]} ms at ${g[1] - at[0]}`).join(', '), '; last change', at.at(-1) - at[0])
  }
}
