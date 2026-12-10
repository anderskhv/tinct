// The new reader's words, one file per slice (docs/design/reader-redesign/SLICES.md), joined into READER_COPY
// (readerCopy.ts). A key belongs to one slice; readerCopy.newReader.test.ts fails on a key two slices share.
import { NR_COPY_S1 } from './s1'
import { NR_COPY_S2 } from './s2'
import { NR_COPY_S3 } from './s3'
import { NR_COPY_S4 } from './s4'
import { NR_COPY_S4B } from './s4b'
import { NR_COPY_S5 } from './s5'
import { NR_COPY_S6 } from './s6'
import { NR_COPY_S7 } from './s7'
import { NR_COPY_S7B } from './s7b'

export const NEW_READER_COPY_BY_SLICE = { S1: NR_COPY_S1, S2: NR_COPY_S2, S3: NR_COPY_S3, S4: { ...NR_COPY_S4, ...NR_COPY_S4B }, S5: NR_COPY_S5, S6: NR_COPY_S6, S7: NR_COPY_S7, S7b: NR_COPY_S7B } as const

export const NEW_READER_COPY = {
  ...NR_COPY_S1,
  ...NR_COPY_S2,
  ...NR_COPY_S3,
  ...NR_COPY_S4,
  ...NR_COPY_S4B,
  ...NR_COPY_S5,
  ...NR_COPY_S6,
  ...NR_COPY_S7,
  ...NR_COPY_S7B,
} as const
