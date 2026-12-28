import { expect, it } from 'vitest'
import { ipGroup } from '../../src/lib/ip'

it.each([
  ['203.0.113.7', '203.0.113.7'],
  ['2001:db8:1:2:3:4:5:6', '2001:db8:1:2'],
  ['2001:db8::1', '2001:db8:0:0'],
  ['2001:0DB8:0001::', '2001:db8:1:0'],
  ['::1', '0:0:0:0'],
])('groups %s as %s', (ip, group) => expect(ipGroup(ip)).toBe(group))
