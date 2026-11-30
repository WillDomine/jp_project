import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { loginSchema, registerSchema } from '@jp_project/shared'
import * as authService from '../services/auth.service'
import { requireSession } from '../middleware/auth'
import { Session } from '../services/session.service'

export const auth = new Hono()
  .post('/login', zValidator('json', loginSchema), async (c) => {
    const session = await authService.login(c.req.valid('json'))
    if (!session) return c.json({ error: 'Invalid Credentials' }, 401)
    return c.json(session, 200)
  })
  .post('/register', zValidator('json', registerSchema), async (c) => {
    const result = await authService.register(c.req.valid('json'))
    if (result.kind === 'conflict') return c.json({ error: 'Already exists' }, 409)
    return c.json(result.session, 200)
  })
  .delete('/signout', requireSession, async (c) => {
    await authService.signout(c.get('session').session_id)
    return c.body(null, 204)
  })
  .get('/me', requireSession, async (c) => {
    const user = await authService.getUser(c.get('session').user_id)
    if (!user) return c.json({ error: 'Unauthorized' }, 401)
    return c.json(user, 200)
  })