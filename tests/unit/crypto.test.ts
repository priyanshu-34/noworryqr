import { expect, it } from 'vitest'
import { newId } from '../../src/lib/crypto'

it('makes varied 7 character IDs', () => {
  const ids = Array.from({ length: 500 }, newId)
  expect(new Set(ids).size).toBe(500)
  expect(ids.every((id) => /^[A-Za-z0-9]{7}$/.test(id))).toBe(true)
})
