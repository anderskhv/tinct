import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'

const entry = fileURLToPath(new URL('../src/book3dActivation.ts', import.meta.url))

/** Compile the static Library's 3D-book switch module from the reader's own decision (src/lab/book3dSeam.ts). */
export async function buildBook3dActivation() {
  const result = await build({
    entryPoints: [entry],
    bundle: true,
    platform: 'browser',
    format: 'esm',
    target: 'es2022',
    write: false,
    minify: true,
    legalComments: 'none',
  })
  if (result.outputFiles.length !== 1) throw new Error('Expected one 3D-book activation module')
  return result.outputFiles[0].text
}
