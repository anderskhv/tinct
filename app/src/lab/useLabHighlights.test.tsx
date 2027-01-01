// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { useLabHighlights } from './useLabHighlights'
import { readLabHighlights } from './labHighlights'
import { startOwnTextMarksSync } from './userBook/ownTextMarksSync'
import { userBookId } from './userBook/userBookId'
import type { UserBookEdition } from './userBook/userEdition'
afterEach(() => { cleanup(); localStorage.clear() })
it('hides an owned mark immediately when the signed-in account changes on the mounted reader', () => {
  const hex = 'ab'.repeat(12), owner = 'owner-a', bookId = userBookId(hex)
  localStorage.setItem('sb-test-auth-token', JSON.stringify({ user: { id: owner } }))
  const edition: UserBookEdition = { format: 'tinct-user-edition-v1', converter: 7, title: 'Own', author: '', language: 'en', droppedImages: 0,
    chapters: [{ number: 1, title: 'One', paragraphs: ['These words are here.'] }] }
  const controller = startOwnTextMarksSync(hex, owner, edition, 'a'.repeat(32))
  const mark = { id: 'hl-1000-owned', bookId, editionKey: 'own-en', chapterNumber: 1, paragraphIndex: 0, fromWord: 0,
    endParagraphIndex: 0, toWord: 2, text: 'These words', color: 'gold' as const, updatedAt: 1000 }
  expect(controller.importMarks([mark])).toBe(true)
  const hook = renderHook(() => useLabHighlights(1, { bookId, editionKey: 'own-en', paragraphs: edition.chapters[0].paragraphs }))
  expect(hook.result.current.allHighlights).toContainEqual(mark)
  localStorage.setItem('sb-test-auth-token', JSON.stringify({ user: { id: 'owner-b' } }))
  hook.rerender()
  expect(hook.result.current.allHighlights).toEqual([])
  expect(hook.result.current.chapterHighlights).toEqual([])
  controller.dispose()
})
it('records book and edition, never reuses another book’s identical word range', () => {
  const range = { paragraphIndex: 0, endParagraphIndex: 0, fromWord: 0, toWord: 3, text: 'a saved passage' }
  const { result, rerender } = renderHook(({ bookId }) => useLabHighlights(1, { bookId, editionKey: 'original-en' }), { initialProps: { bookId: 'odyssey' } })
  act(() => { result.current.addOrReuse(range) })
  const first = result.current.highlights[0]
  expect(first.bookId).toBe('odyssey')
  rerender({ bookId: 'romeo-and-juliet' })
  expect(result.current.chapterHighlights).toHaveLength(0)
  act(() => { result.current.addOrReuse(range) })
  expect(result.current.highlights[0].bookId).toBe('romeo-and-juliet')
  expect(result.current.highlights[0].id).not.toBe(first.id)
  expect(readLabHighlights()).toHaveLength(2)
})
it('preserves unknown older marks without fabricating a source', () => {
  const older = { id: 'older', chapterNumber: 44, paragraphIndex: 0, endParagraphIndex: 0, fromWord: 0, toWord: 3, color: 'gold', note: 'My note' }
  localStorage.setItem('tinct-lab-highlights', JSON.stringify([older]))
  const { result } = renderHook(() => useLabHighlights(44, { bookId: 'bible', editionKey: 'kjv-en' }))
  expect(result.current.highlights).toHaveLength(0)
  expect(result.current.unassignedHighlights).toEqual([older])
  expect(readLabHighlights()).toEqual([older])
})

it('projects a saved secondary edition even when Compare has not loaded its text', async () => {
 const fetcher = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ title: 'Matthew 10', paragraphs: ['¹ He saith thus. ² Other.'] }) })
 vi.stubGlobal('fetch', fetcher)
 localStorage.setItem('tinct-lab-highlights', JSON.stringify([{ id: 'kjv', bookId: 'bible', editionKey: 'kjv-en', chapterNumber: 939, paragraphIndex: 0, fromWord: 1, endParagraphIndex: 0, toWord: 4, color: 'gold' }]))
 const { result } = renderHook(() => useLabHighlights(939, { bookId: 'bible', editionKey: 'web-en', paragraphs: ['¹ He says these words. ² Other.'], compareEditionKey: 'kjv-en', compareParagraphs: [] }))
 await waitFor(() => expect(result.current.chapterHighlights).toHaveLength(1))
 expect(result.current.chapterHighlights[0]).toMatchObject({ id: 'kjv', fromWord: 0, toWord: 5 })
 expect(readLabHighlights()[0].fromWord).toBe(1)
 vi.unstubAllGlobals()
})

it('saves an opening selection under the next chapter and restores it there', () => {
 const range={paragraphIndex:0,endParagraphIndex:0,fromWord:0,toWord:2,text:'next words'}
 const h=renderHook(({chapter})=>useLabHighlights(chapter,{bookId:'bible',editionKey:'web-en'}),{initialProps:{chapter:917}})
 act(()=>{h.result.current.addOrReuse(range,'sage','web-en',918)})
 expect(h.result.current.chapterHighlights).toHaveLength(0)
 expect(readLabHighlights()[0]).toMatchObject({bookId:'bible',editionKey:'web-en',chapterNumber:918,color:'sage'})
 expect(h.result.current.findRange(range,'web-en',917)).toBeUndefined()
 expect(h.result.current.findRange(range,'web-en',918)?.chapterNumber).toBe(918)
 h.rerender({chapter:918})
 expect(h.result.current.chapterHighlights).toHaveLength(1)
})

it('persists a complete cross-chapter group and edits either part without losing the other',()=>{
 const parts=[{chapterNumber:1,chapterLabel:'One',paragraphs:['a b'],range:{paragraphIndex:0,endParagraphIndex:0,fromWord:0,toWord:2,text:'a b'}},{chapterNumber:2,chapterLabel:'Two',paragraphs:['c d'],range:{paragraphIndex:0,endParagraphIndex:0,fromWord:0,toWord:2,text:'c d'}}]
 const hook=renderHook(()=>useLabHighlights(1,{bookId:'frankenstein',editionKey:'original-en'}))
 act(()=>{hook.result.current.addGroup(parts,'sage')})
 const saved=readLabHighlights()
 expect(saved.map(h=>[h.chapterNumber,h.text])).toEqual([[1,'a b'],[2,'c d']])
 expect(new Set(saved.map(h=>h.groupId)).size).toBe(1)
 expect(saved.every(h=>h.groupText==='a b c d')).toBe(true)
 hook.unmount()
 const reopened=renderHook(()=>useLabHighlights(2,{bookId:'frankenstein',editionKey:'original-en'}))
 act(()=>{reopened.result.current.setNote(saved[1].id,'Keep the whole selection')})
 act(()=>{reopened.result.current.setColor(saved[0].id,'rose')})
 expect(readLabHighlights().every(h=>h.note==='Keep the whole selection'&&h.color==='rose')).toBe(true)
 act(()=>{reopened.result.current.remove(saved[1].id)})
 expect(readLabHighlights()).toEqual([])
})

it('keeps every part of an explicit cross-chapter mark through legacy cleanup',()=>{
 const parts=[1,2].map(chapterNumber=>({chapterNumber,chapterLabel:String(chapterNumber),paragraphs:['word'],range:{paragraphIndex:0,endParagraphIndex:0,fromWord:0,toWord:1,text:'word'}}))
 const hook=renderHook(()=>useLabHighlights(1,{bookId:'frankenstein',editionKey:'original-en'}))
 act(()=>{hook.result.current.addGroup(parts,'gold')})
 const id=hook.result.current.allHighlights[0].id
 act(()=>{hook.result.current.keep(id)})
 expect(readLabHighlights().every(mark=>mark.kept)).toBe(true)
 localStorage.removeItem('tinct-lab-highlights-tap-cleanup-v1')
 expect(readLabHighlights()).toHaveLength(2)
})

it('an edit, a delete and its undo made in the King James keep a Berean Standard page note\'s own anchor (Anders, 1 Jan 2027)', async () => {
 const { readFileSync } = await import('node:fs')
 const { join } = await import('node:path')
 const genesis1 = (edition: string): string[] => JSON.parse(readFileSync(join(__dirname, `../../public/data/editions-chapters/bible-${edition}/ch0001.json`), 'utf8')).paragraphs
 // Beside a line inside verse 4 (paragraph 2 in the Berean Standard; paragraph 0, word 59 in the King James).
 const stored = { id: 'note-v4', bookId: 'bible', editionKey: 'bsb-en', chapterNumber: 1, paragraphIndex: 2, fromWord: 18, endParagraphIndex: 2, toWord: 18,
   text: '', note: 'written in the Berean Standard', spreadPoint: { x: 0.93, dy: 0 }, color: 'gold' as const, updatedAt: 1000 }
 const anchor = ({ editionKey, chapterNumber, paragraphIndex, fromWord, endParagraphIndex, toWord, spreadPoint }: typeof stored) => ({ editionKey, chapterNumber, paragraphIndex, fromWord, endParagraphIndex, toWord, spreadPoint })
 localStorage.setItem('tinct-lab-highlights', JSON.stringify([stored]))
 const { result } = renderHook(() => useLabHighlights(1, { bookId: 'bible', editionKey: 'kjv-en', paragraphs: genesis1('kjv-en'), compareEditionKey: 'bsb-en', compareParagraphs: genesis1('bsb-en') }))
 // Shown in the King James at its projected place…
 expect(result.current.chapterHighlights).toEqual([{ ...stored, paragraphIndex: 0, fromWord: 59, endParagraphIndex: 0, toWord: 59 }])
 // …edited there: the one stored record takes the text and keeps the Berean Standard's anchor, not the projected one.
 act(() => { result.current.setNote('note-v4', 'edited in the King James') })
 expect(readLabHighlights()).toHaveLength(1)
 expect(readLabHighlights()[0]).toMatchObject({ id: 'note-v4', note: 'edited in the King James', ...anchor(stored) })
 // Deleted there and brought back by undo: the Berean Standard's anchor again.
 act(() => { result.current.remove('note-v4') })
 expect(readLabHighlights()).toHaveLength(0)
 act(() => { result.current.undo() })
 expect(readLabHighlights()).toHaveLength(1)
 expect(readLabHighlights()[0]).toMatchObject({ note: 'edited in the King James', ...anchor(stored) })
 expect(result.current.chapterHighlights[0]).toMatchObject({ paragraphIndex: 0, fromWord: 59, toWord: 59 })
})
