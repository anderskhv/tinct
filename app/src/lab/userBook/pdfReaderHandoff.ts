import { ownBookOpenUrl } from './userBookId'
import { newReaderCarried } from '../newReader/newReaderFlag'
import type { OriginalPagePlace } from './pdfOriginalPlace'
/** Both views share one private-book route and one page/fraction place. */
export function pdfReaderViewUrl(hex:string, view:'text'|'pages', place:OriginalPagePlace, search='', newReader=false):string {
  const params=new URLSearchParams(ownBookOpenUrl(hex).split('?')[1])
  const previous=new URLSearchParams(search)
  for (const key of ['sharedReader','newReader','layout','view','margin']) if (previous.has(key)) params.set(key,previous.get(key)!)
  if (newReader) { params.set('sharedReader','1'); if (newReaderCarried(true)) params.set('newReader','1') }
  params.set('page',String(Math.max(1,Math.floor(place.page))))
  params.set('frac',String(Math.max(0,Math.min(1,place.frac))))
  if (view==='pages') params.set('pages','1')
  return `${ownBookOpenUrl(hex).split('?')[0]}?${params}`
}
