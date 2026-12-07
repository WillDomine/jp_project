import { beforeEach, expect, test } from 'bun:test'
import { resetDB } from '../src/db'
import * as userRepo from '../src/feature/auth/user.repo'

beforeEach(resetDB)

test('duplicate insert throws SQLSTATE 23505', async () => {
  const base = { email: 'a@x.com', username: 'alice', password_hash: 'hash123', first_name: null, last_name: null }
  await userRepo.insert({ ...base, id: Bun.randomUUIDv7(), role:'user' })

  const err: any = await userRepo.insert({ ...base, id: Bun.randomUUIDv7(), role:'user' }).catch((e) => e)
  console.log({ errno: err.errno, code: err.code, constraint: err.constraint })
  expect(err.errno).toBe('23505')
})