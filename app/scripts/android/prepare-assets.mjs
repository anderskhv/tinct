/** Remove website-only pages and other books' files from the native copy (dist/), never source data. */
import { rm, stat, readdir, readFile, writeFile, mkdir, copyFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { nativeAssetFate } from './native-assets.mjs'
const root = resolve('dist')
async function bytes(path) {
  try {
    const s = await stat(path)
    if (s.isDirectory()) return (await Promise.all((await readdir(path)).map(name => bytes(join(path, name))))).reduce((a,b)=>a+b,0)
    return s.size
  } catch (error) { if (error.code === 'ENOENT') return 0; throw error }
}
let removed = 0
// lab/addbook: the unlinked Add-a-book test page (about 9 MB of catalogue and PDF reader).
for (const name of ['read', 'sitemap.xml', 'robots.txt', 'lab/addbook']) {
  const path = join(root, name)
  removed += await bytes(path)
  await rm(path, { recursive: true, force: true })
}
// The library statically imports these two dependency-free modules (library-search.js,
// add-to-tinct.js). Without them the whole library module graph fails to load and no
// control works, so restore them from the source copy after removing the test page.
for (const name of ['search.js', 'file-handoff.js']) {
  await mkdir(join(root, 'lab/addbook/js'), { recursive: true })
  await copyFile(resolve('public/lab/addbook/js', name), join(root, 'lab/addbook/js', name))
  removed -= (await stat(join(root, 'lab/addbook/js', name))).size
}
console.log(JSON.stringify({ nativeWebsiteBytesRemoved: removed, preserved: 'reader, catalogue, fonts; the bundled books\' text, covers and recovery maps' }))


// Only omit chapter files whose paragraph bytes exactly match the whole edition.
// Record every mismatch; preserve both versions rather than choose a new source.
const compacted=[], retained=[]
let duplicateBytes=0
const shardRoot=join(root,'data/editions-chapters')
for (const name of await readdir(shardRoot)) {
  const dir=join(shardRoot,name)
  if(!(await stat(dir)).isDirectory())continue
  const mismatches=[]
  // The Bible reader has its own manifest/chapter loader. Keep those files;
  // the generic whole-edition shortcut is not used on that path.
  if(name.startsWith('bible-')) { retained.push({edition:name,reason:'Bible chapter loader'});continue }
  if(name.endsWith('-da')) { retained.push({edition:name,reason:'withdrawn recovery assets'});continue }
  const manifest=JSON.parse(await readFile(join(dir,'manifest.json'),'utf8'))
  const whole=JSON.parse(await readFile(join(root,'data/editions',name+'.json'),'utf8'))
  if(manifest.chapters.length!==whole.chapters.length)mismatches.push('chapter-count')
  // The build serves chapters in packs (scripts/chapter-packs.ts): `pack` names the file, keyed by chapter number.
  const files=new Map()
  const fileOf=async file=>{if(!files.has(file))files.set(file,JSON.parse(await readFile(join(dir,file),'utf8')));return files.get(file)}
  for(const entry of manifest.chapters) {
    const chapter=whole.chapters.find(c=>c.number===entry.number)
    const shard=entry.pack?(await fileOf(entry.pack)).chapters?.[String(entry.number)]:await fileOf(entry.path)
    if(!chapter || !shard || JSON.stringify(chapter.paragraphs)!==JSON.stringify(shard.paragraphs))
      mismatches.push(entry.number)
  }
  if(mismatches.length) { retained.push({edition:name,reason:'different source copies',chapters:mismatches});continue }
  duplicateBytes+=await bytes(dir);compacted.push(name)
  await rm(dir,{recursive:true,force:true})
}
await writeFile(join(root,'native-edition-storage.json'),JSON.stringify({wholeEditions:compacted}))
await mkdir('artifacts/android',{recursive:true})
await writeFile('artifacts/android/text-deduplication.json',JSON.stringify({duplicateBytes,compacted,retained},null,2))
console.log(JSON.stringify({duplicateChapterBytesRemoved:duplicateBytes,compacted:compacted.length,retained}))

// Native catalogue state is versioned independently of private reader data.
const nativeIndex=JSON.parse(await readFile(join(root,'native-books/index.json'),'utf8'))
const bundledBooks=['frankenstein','bible']
await writeFile(join(root,'native-books/bundled.json'),JSON.stringify({books:bundledBooks}))
let onDemandBytes=0
for(const folder of ['data/editions','data/editions-chapters','data/characters']) {
  for(const name of await readdir(join(root,folder))) {
    const keep=bundledBooks.some(id=>name.startsWith(id+'-')||name===id+'.v1.json'||name.startsWith(id+'.v1.'))
    if(keep)continue
    const target=join(root,folder,name)
    onDemandBytes+=await bytes(target)
    await rm(target,{recursive:true,force:true})
  }
}
for(const name of await readdir(join(root,'native-books'))) {
  if(name==='index.json'||name==='bundled.json'||bundledBooks.some(id=>name.startsWith(id+'-')))continue
  await rm(join(root,'native-books',name))
}
await writeFile(join(root,'native-edition-storage.json'),JSON.stringify({
  wholeEditions:compacted.filter(name=>bundledBooks.some(id=>name.startsWith(id+'-')))
}))
await writeFile('artifacts/android/native-library-footprint.json',JSON.stringify({
 bundledBooks,onDemandBytes,availableBooks:nativeIndex.books.length,
 note:'Other books download on request; published source files and saved reader data are untouched.'
},null,2))
console.log(JSON.stringify({bundledBooks,bookBytesAvailableOnDemand:onDemandBytes}))

// Books with a country restriction (Book.restrictedCountries) carry no text of
// their own in the APK: the APK cannot know the reader's country, so text taken
// from our editions comes only from tinct.app, whose Worker checks it per request
// (src/worker/lib/regionGate.ts). The onboarding file holds the opening passage of
// our translation and the primer quotes it; the on-demand download brings the
// onboarding file back where the book is served. Covers, the introduction and the
// preface are Tinct's own words about the book and stay.
const regionRemoved=[]
for(const entry of nativeIndex.books.filter(book=>Array.isArray(book.book?.restrictedCountries)&&book.book.restrictedCountries.length)) {
  const id=entry.id
  for(const folder of ['data/onboarding','lab/library_2/primer-data']) {
    for(const name of await readdir(join(root,folder)).catch(()=>[])) {
      if(name!==id+'.json'&&!name.startsWith(id+'.'))continue
      await rm(join(root,folder,name),{force:true})
      regionRemoved.push(folder+'/'+name)
    }
  }
}
console.log(JSON.stringify({countryRestrictedTextRemoved:regionRemoved}))

// Website-only pages and art, and the large library images every book carries, leave the APK
// (native-assets.mjs). The app reads the on-demand files from tinct.app when first shown
// (NativeBooksStore.remote) and keeps the images for offline use. The bundled books keep
// all of theirs: cover, painting, author portrait and recovery maps.
const authorImages=JSON.parse(await readFile(join(root,'lab/library_2/author-images.json'),'utf8'))
const keep=authorImages.books.filter(book=>bundledBooks.includes(book.bookId)).flatMap(book=>book.imageIds)
  .map(id=>authorImages.images.find(image=>image.id===id)?.publicPath).filter(Boolean).map(path=>path.slice(1))
const fateContext={bundledBooks,bookIds:nativeIndex.books.map(book=>book.id),keep}
const trimmed={'website-only':{bytes:0,files:0},'on-demand':{bytes:0,files:0}}
async function trim(relative) {
  const path=join(root,relative)
  if((await stat(path)).isDirectory()) {
    for(const name of await readdir(path))await trim(relative?relative+'/'+name:name)
    return
  }
  const fate=nativeAssetFate(relative,fateContext)
  if(fate==='bundled')return
  trimmed[fate].bytes+=(await stat(path)).size;trimmed[fate].files++
  await rm(path,{force:true})
}
await trim('')
const bundledBytes=await bytes(root)
await writeFile('artifacts/android/native-asset-trim.json',JSON.stringify({...trimmed,bundledBytes,keptPortraits:keep},null,2))
console.log(JSON.stringify({nativeAssetTrim:trimmed,bundledBytes}))
