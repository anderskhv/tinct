/**
 * The leather book's lazy entry (steps 4b–6): everything the reader loads only when an animation is about to run, in
 * one chunk, never on the reader's eager path (S1 V2 ≤ 120 KB). LabApp reaches it with `import('./newReader/delight')`.
 * Step 5 (Scroll) adds its exports here too.
 */
// Step 6: the phone's way back to the library, the opening in reverse.
export { playPhoneReturn } from '../opening/phoneReturn'
