import { createMiddleware } from 'hono/factory'
import { idSchema } from '@jp_project/shared'
import { getActiveSession, Session } from '../feature/session/session.service'
import { getUser } from '../feature/auth/auth.service'

export type AuthEnv = { Variables: { session: Session } }

export const requireSession = (admin?: boolean) => createMiddleware<AuthEnv>(async (c, next) => {
  const [scheme, token] = c.req.header('Authorization')?.split(' ') ?? []
  if (scheme !== 'Bearer' || !idSchema.safeParse(token).success) {
    return c.json({ error: 'Unauthorized' }, 401)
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