import { beforeEach, expect, test } from 'bun:test'
import { resetDB } from '../src/db'
import { call } from './helpers'

beforeEach(resetDB)

test('login is rate limited and sends Retry-After', async () => {
  let limited: Response | undefined
  for (let i = 0; i < 40 && !limited; i++) {
    const res = await call('/auth/login', { method: 'POST', json: { email: 'a@x.com', password: 'nope' } })
    if (res.status === 429) limited = res
  }
  expect(limited).toBeDefined()
  expect(limited!.headers.get('Retry-After')).toBeString()
  expect((await limited!.json()).error).toBe('Too many requests')
})