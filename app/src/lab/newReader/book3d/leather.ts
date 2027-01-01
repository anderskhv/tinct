/** The board's leather: the same six and the same map as the photographed book. */
import { leatherCoverForBook } from '../realism/covers'
export const leatherFor = (bookId: string) => leatherCoverForBook(bookId, '', '').top
