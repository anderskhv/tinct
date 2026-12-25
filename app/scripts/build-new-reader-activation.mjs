import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'

const entry = fileURLToPath(new URL('../src/newReaderActivation.ts', import.meta.url))

/** Compile the static Library's new-reader switch module from React's decision (FLAG.md § 3), default baked in. */
export async function buildNewReaderActivation(defaultOn) {
  const result = await build({
    entryPoints: [entry],
    bundle: true,
    platform: 'browser',
    format: 'esm',
    target: 'es2022',
    write: false,
    minify: true,
    legalComments: 'none',
    define: { 'import.meta.env.VITE_NEW_READER_DEFAULT': JSON.stringify(defaultOn ? '1' : '0') },
  })
  if (result.outputFiles.length !== 1) throw new Error('Expected one new-reader activation module')
  return result.outputFiles[0].text
}
