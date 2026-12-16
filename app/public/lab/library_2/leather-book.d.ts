// Types for leather-book.js (the library's plain-JS copy of the reader's leather-book engine; see its header).
import type { BookGeom, FlightFrame, Rect } from '../../../src/lab/newReader/delight/motion'
export interface LeatherColours { top: string; bottom: string }
export const LEATHERS: Record<string, LeatherColours>
export const LEATHER_OF: Record<string, string>
export function leatherOf(id: string): LeatherColours
export const QUIET: number
export function readerBookGeom(W: number, H: number): BookGeom
export function closedBookRect(G: BookGeom): Rect
export function flightFrame(t: number, A: Rect, B: Rect, phone?: boolean): FlightFrame
export function flightBox(R: Rect, shadow: number): { T: number; filter: string; perspectiveOrigin: string }
export function drawCover(x: CanvasRenderingContext2D, w: number, h: number, o: { art: CanvasImageSource & { width: number; height: number }; colours: LeatherColours; leather: unknown; unit?: number; stamp?: string }): void
export function leatherGrain(): Promise<HTMLImageElement>
export function flyingBook(parent: HTMLElement, draw: (x: CanvasRenderingContext2D, w: number, h: number) => void, leatherBottom: string): { wrap: HTMLElement; place(R: Rect, rot: number, sc: number, shadow: number, brightness: number, dpr?: number): void; remove(): void }
export function flightStyles(): void
