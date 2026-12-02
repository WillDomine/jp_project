import { createMiddleware } from 'hono/factory'
import { idSchema } from '@jp_project/shared'
import { getActiveSession, Session } from '../feature/session/session.service'

export type AuthEnv = { Variables: { session: Session } }

export const requireSession = createMiddleware<AuthEnv>(async (c, next) => {
  const [scheme, token] = c.req.header('Authorization')?.split(' ') ?? []
  if (scheme !== 'Bearer' || !idSchema.safeParse(token).success) {
    return c.json({ error: 'Unauthorized' }, 401)
  }

  const session = await getActiveSession(token)
  if (!session) return c.json({ error: 'Unauthorized' }, 401)

  c.set('session', session)
  await next()
})