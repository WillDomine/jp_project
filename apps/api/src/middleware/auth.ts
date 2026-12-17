import { createMiddleware } from 'hono/factory'
import { idSchema } from '@jp_project/shared'
import { getActiveSession, Session } from '../feature/session/session.service'
import { getUser } from '../feature/auth/auth.service'
import { getCookie } from 'hono/cookie'
import { env } from '../config/env'

export type AuthEnv = { Variables: { session: Session } }

export const requireSession = (admin?: boolean) => createMiddleware<AuthEnv>(async (c, next) => {
  const token = getCookie(c, env.COOKIE_SECURE === "false" ? 'session' : '__Host-session')
  if (!token) {
    return c.json({error: 'Unauthroized'}, 401)
  }
  const session = await getActiveSession(token)
  if (!session) return c.json({ error: 'Unauthorized' }, 401)

  if (admin) {
    const user = await getUser(session.user_id)
    if (!user || user.role !== 'admin') {
      return c.json({ error: 'Forbidden' }, 403)
    }
  }

  c.set('session', session)
  await next()

})
