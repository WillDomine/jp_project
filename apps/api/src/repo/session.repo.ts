import { sql } from '../db'
import type { Session } from '../services/session.service'

export async function insert(s: Session) {
  await sql`
    insert into sessions (id, user_id, expires_at)
    values (${s.session_id}, ${s.user_id}, ${s.expires_at})`
}

export async function findActive(session_id: string) {
  const [row] = await sql`
    select id, user_id, expires_at from sessions
    where id = ${session_id} and expires_at > now()`
  return row
    ? { session_id: row.id, user_id: row.user_id, expires_at: new Date(row.expires_at).toISOString() }
    : null
}

export async function remove(session_id: string) {
  await sql`delete from sessions where id = ${session_id}`
}

export async function removeExpired() {
  await sql`delete from sessions where expires_at < now()`
}