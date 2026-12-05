import { beforeEach, expect, test } from 'bun:test'
import { resetDB, sql } from '../src/db'
import { cleanup } from '../src/feature/session/session.service' // adjust path/name to yours

beforeEach(resetDB)

test('cleanup removes expired sessions and old rate-limit rows only', async () => {
  const userId = Bun.randomUUIDv7()
  await sql`
    insert into users (id, email, username, password_hash, first_name, last_name)
    values (${userId}, 'a@x.com', 'alice', 'hash123', null, null)`

  const expiredId = crypto.randomUUID()
  const freshId = crypto.randomUUID()
  await sql`
    insert into sessions (id, user_id, expires_at) values
      (${expiredId}, ${userId}, now() - interval '1 minute'),
      (${freshId}, ${userId}, now() + interval '1 day')`

  await sql`
    insert into rate_limits (key, window_start, count) values
      ('login:old', now() - interval '2 days', 3),
      ('login:fresh', now(), 3)`

  await cleanup()

  const sessions = await sql`select id from sessions`
  expect(sessions.map((s: any) => s.id)).toEqual([freshId])

  const limits = await sql`select key from rate_limits`
  expect(limits.map((r: any) => r.key)).toEqual(['login:fresh'])
})