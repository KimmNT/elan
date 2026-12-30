import { readV20, saveV20 } from './save-v20.ts'
import { readPerfume } from './save-perfume.ts'

export const saveV21 = saveV20
export const readV21 = (value: unknown) => readV20(value, readPerfume)
