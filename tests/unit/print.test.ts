import { expect, it } from 'vitest'
import { copiesPerPage, SIZES } from '../../src/lib/print'

it('knows how many codes fit on one A4 page', () => {
  expect(SIZES.map(copiesPerPage)).toEqual([77, 40, 15, 6, 2])
})
