import { User } from '@jp_project/shared'
import { idSchema } from '@jp_project/shared/src/common'
import z from 'zod'
import { sql } from './db'

export const sessionSchema = z.object({
  session_id: idSchema,
  user_id: idSchema,
  expires_at: z.string().datetime()
})

export const sessionResponse = sessionSchema.omit({user_id:true})

export function createSession(user: User) : Session {
  return sessionSchema.parse({session_id: crypto.randomUUID(), user_id: user.id, expires_at: new Date(Date.now() + 1000 * 60 * 15).toISOString()})
}

export function sessionToSessionResponse(session: Session): SessionResponse {
  return sessionResponse.parse({session_id: session.session_id, expires_at: session.expires_at})
}

export async function insertSession(session: Session) {
  await sql`insert into sessions values (${session.session_id},${session.user_id}, ${session.expires_at})`
}

export async function deleteSession(session_id: string) {
  await sql`delete from sessions where id = ${session_id}`
}

export async function cleanSessions() {
  await sql`delete from sessions where expires_at < now()`
}

export type Session = z.infer<typeof sessionSchema>
export type SessionResponse = z.infer<typeof sessionResponse>
