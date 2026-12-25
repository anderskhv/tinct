/**
 * People and Map (newReader/people), fetched after the first page for the books that have them. The list is written here
 * so that no other book asks for anything.
 */
import { useEffect, useState } from 'react'
import type { PeopleData } from './newReader/people/model'

/** Raise the number when the book's file changes (scripts/build-people.mjs). */
const BOOKS: Record<string, string> = { 'war-and-peace': '1' }

export interface NrPeople { ui: typeof import('./newReader/people'); data: PeopleData }

export function useNrPeople(bookId: string | undefined): NrPeople | null {
  const [people, setPeople] = useState<NrPeople | null>(null)
  useEffect(() => {
    if (!bookId || !BOOKS[bookId]) return
    let live = true
    void Promise.all([
      import('./newReader/people'),
      fetch(`/data/people/${bookId}.v1.json?v=${BOOKS[bookId]}`).then(response => response.ok ? response.json() as Promise<PeopleData> : null),
    ]).then(([ui, data]) => { if (live && data?.schemaVersion === 1) setPeople({ ui, data }) }).catch(() => {})
    return () => { live = false }
  }, [bookId])
  return people && people.data.bookId === bookId ? people : null
}
