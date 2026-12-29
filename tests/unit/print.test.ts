import { expect, it } from 'vitest'
import { copiesPerPage, SIZES } from '../../src/lib/print'

it('knows how many codes fit on one A4 page', () => {
  expect(SIZES.map((size) => copiesPerPage(size))).toEqual([77, 40, 15, 6, 2])
  expect(SIZES.map((size) => copiesPerPage(size, 1.15))).toEqual([70, 35, 12, 4, 1])
})
