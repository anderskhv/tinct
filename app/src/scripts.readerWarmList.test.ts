import { describe, expect, it } from 'vitest'
import { book3dWarmList, newReaderFirstPageFiles, readerWarmList, type WarmChunk } from '../scripts/readerWarmList'

const chunk = (fileName: string, extra: Partial<WarmChunk> = {}): WarmChunk => ({ fileName, type: 'chunk', imports: [], dynamicImports: [], moduleIds: [], ...extra })

describe('the reader files the library warms (scripts/readerWarmList.ts)', () => {
  const bundle = {
    'assets/index-A.js': chunk('assets/index-A.js', { isEntry: true, facadeModuleId: '/app/index.html', imports: ['assets/shared-B.js'], dynamicImports: ['assets/nr-C.js', 'assets/pdf-D.js'], viteMetadata: { importedCss: new Set(['assets/index-A.css']) } }),
    'assets/shared-B.js': chunk('assets/shared-B.js', { imports: ['assets/index-A.js'] }),
    'assets/nr-C.js': chunk('assets/nr-C.js', { moduleIds: ['/app/src/lab/newReader/core/index.ts'], imports: ['assets/shared-E.js'], dynamicImports: ['assets/later-F.js'], viteMetadata: { importedCss: new Set(['assets/nr-C.css']) } }),
    'assets/shared-E.js': chunk('assets/shared-E.js'),
    'assets/later-F.js': chunk('assets/later-F.js', { moduleIds: ['/app/src/lab/newReader/editions/later.ts'] }),
    'assets/pdf-D.js': chunk('assets/pdf-D.js', { moduleIds: ['/app/src/lab/pdf/view.ts'] }),
    'lab/x.js': chunk('lab/x.js', { isEntry: true, facadeModuleId: '/app/src/labSignIn.ts' }),
  }
  const html = '<link rel="preload" href="/fonts/ec8d65df-a.woff2" as="font"><link rel="stylesheet" href="/fonts/tinct-fonts.css"><link rel="icon" href="/brand/x.svg">'
  it('lists the entry, its imports and styles, and the page\'s fonts; the new reader\'s on-demand bundles apart; nothing else', () => {
    expect(readerWarmList(bundle, html)).toEqual({
      files: ['/assets/index-A.js', '/assets/index-A.css', '/assets/shared-B.js', '/fonts/ec8d65df-a.woff2', '/fonts/tinct-fonts.css'],
      newReader: ['/assets/nr-C.js', '/assets/nr-C.css', '/assets/shared-E.js', '/assets/later-F.js'],
    })
  })
  it('leaves out the 3D book, whoever imports it, and everything only it needs', () => {
    const with3d = {
      ...bundle,
      'assets/index-A.js': { ...bundle['assets/index-A.js'], dynamicImports: ['assets/nr-C.js', 'assets/book3dStart-J.js'] },
      'assets/nr-C.js': { ...bundle['assets/nr-C.js'], dynamicImports: ['assets/later-F.js', 'assets/rows-L.js'] },
      'assets/book3dStart-J.js': chunk('assets/book3dStart-J.js', { moduleIds: ['/app/src/lab/newReader/book3d/book3dStart.ts'], dynamicImports: ['assets/attach-K.js'] }),
      'assets/attach-K.js': chunk('assets/attach-K.js', { moduleIds: ['/app/node_modules/three/build/three.module.js', '/app/src/lab/newReader/book3d/attach.ts'], viteMetadata: { importedCss: new Set(['assets/attach-K.css']) } }),
      'assets/rows-L.js': chunk('assets/rows-L.js', { moduleIds: ['/app/src/lab/newReader/book3d/NrBook3dRows.tsx'] }),
    }
    expect(readerWarmList(with3d, html)).toEqual(readerWarmList(bundle, html))
    // Those are a list of their own, for the devices that will show it (library_2/app.js warmBook3d): the 3D bundles, what
    // only they import and their styles; nothing the other two lists already name.
    const shared = { ...with3d, 'assets/attach-K.js': { ...with3d['assets/attach-K.js'], imports: ['assets/shared-E.js', 'assets/three-M.js'] }, 'assets/three-M.js': chunk('assets/three-M.js') }
    expect(book3dWarmList(shared, html)).toEqual(['/assets/book3dStart-J.js', '/assets/rows-L.js', '/assets/attach-K.js', '/assets/attach-K.css', '/assets/three-M.js'])
    expect(book3dWarmList(bundle, html)).toEqual([])
  })
  it('fails the build without the reader entry', () => {
    expect(() => readerWarmList({ 'lab/x.js': bundle['lab/x.js'] }, html)).toThrow(/no reader entry/)
  })
  it('names the new reader\'s first-page bundles the head script asks for: core, initials and opening with their imports, never the first load\'s own files or later parts', () => {
    const withFirstPage = {
      ...bundle,
      'assets/nr-C.js': chunk('assets/nr-C.js', { facadeModuleId: '/app/src/lab/newReader/core/index.ts', moduleIds: ['/app/src/lab/newReader/core/index.ts'], imports: ['assets/shared-E.js', 'assets/shared-B.js'], dynamicImports: ['assets/later-F.js'], viteMetadata: { importedCss: new Set(['assets/nr-C.css']) } }),
      'assets/initials-G.js': chunk('assets/initials-G.js', { facadeModuleId: '/app/src/lab/newReader/initials/initials.json', moduleIds: ['/app/src/lab/newReader/initials/initials.json'] }),
      'assets/panels-H.js': chunk('assets/panels-H.js', { facadeModuleId: '/app/src/lab/newReader/panels/index.ts', moduleIds: ['/app/src/lab/newReader/panels/index.ts'], imports: ['assets/shared-E.js'] }),
      'assets/opening-I.js': chunk('assets/opening-I.js', { facadeModuleId: '/app/src/lab/newReader/opening/index.ts', moduleIds: ['/app/src/lab/newReader/opening/index.ts'], imports: ['assets/shared-E.js'] }),
    }
    withFirstPage['assets/index-A.js'] = { ...withFirstPage['assets/index-A.js'], dynamicImports: ['assets/nr-C.js', 'assets/initials-G.js', 'assets/panels-H.js', 'assets/opening-I.js', 'assets/pdf-D.js'] }
    expect(newReaderFirstPageFiles(withFirstPage, html)).toEqual(['/assets/nr-C.js', '/assets/nr-C.css', '/assets/shared-E.js', '/assets/initials-G.js', '/assets/opening-I.js'])
    expect(readerWarmList(withFirstPage, html).newReader).toContain('/assets/panels-H.js')
  })
  it('fails the build when a first-page bundle is missing', () => {
    expect(() => newReaderFirstPageFiles(bundle, html)).toThrow(/first-page bundles are missing/)
  })
})
