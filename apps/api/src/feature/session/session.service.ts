import { SessionResponse, sessionResponseSchema, type User } from '@jp_project/shared'
import z from 'zod'
import * as sessionRepo from './session.repo'
import { idSchema } from '@jp_project/shared'
import { env } from '../../config/env'
import * as rateLimitRepo from '../../middleware/rate-limit/rate-limit.repo'
import { EXECUTOR } from '../../db'

const SESSION_TTL_MS = env.SESSION_TTL_DAYS * 24 * 60 * 60 * 1000

export const sessionSchema = sessionResponseSchema.extend({
  user_id: idSchema,
})
export type Session = z.infer<typeof sessionSchema>

export async function startSession(user: User, db? : EXECUTOR): Promise<SessionResponse> {
  const session = sessionSchema.parse({
    session_id: crypto.randomUUID(),
    user_id: user.id,
    expires_at: new Date(Date.now() + SESSION_TTL_MS).toISOString(),
  })
  await sessionRepo.insert(session, db)
  return sessionResponseSchema.parse(session)
}

export const clearSessions = (user_id: string, db?: EXECUTOR) =>
  sessionRepo.removeAll(user_id, db)

export const endSession = sessionRepo.remove
export const getActiveSession = sessionRepo.findActive

export async function cleanup() {
  try {
    await sessionRepo.removeExpired()
    await rateLimitRepo.removeOld()
  }
  catch (err) { console.error('session cleanup failed', err) }
}