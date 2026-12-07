import { Hono } from 'hono'
import { deleteUserSchema, loginSchema, registerSchema, updateCredentialsSchema, updateUserSchema } from '@jp_project/shared'
import * as authService from './auth.service'
import { requireSession } from '../../middleware/auth'
import { rateLimit } from '../../middleware/rate-limit/rate-limit'
import { validate } from '../../lib/validate'
import { clearSessions } from '../session/session.service'

const loginLimit = rateLimit('login', { limit: 10, windowMs: 15 * 60 * 1000 })
const registerLimit = rateLimit('register', { limit: 5, windowMs: 60 * 60 * 1000 })
const deleteUserLimit = rateLimit('deleteUser', {limit: 5, windowMs: 60 * 60 * 1000})
const credentialsLimit = rateLimit('credentials', { limit: 10, windowMs: 15 * 60 * 1000 })

const requireUserSession = requireSession()
const requireAdminSession = requireSession(true);

export const auth = new Hono()
  .post('/login', loginLimit, validate('json', loginSchema), async (c) => {
    const session = await authService.login(c.req.valid('json'))
    if (!session) return c.json({ error: 'Invalid Credentials' }, 401)
    return c.json(session, 200)
  })
  .post('/register', registerLimit, validate('json', registerSchema), async (c) => {
    const result = await authService.register(c.req.valid('json'))
    if (result.kind === 'conflict') return c.json({ error: 'Already exists' }, 409)
    return c.json(result.session, 201)
  })
  .delete('/signout', requireUserSession, async (c) => {
    await authService.signout(c.get('session').session_id)
    return c.body(null, 204)
  })
  .get('/me', requireUserSession, async (c) => {
    const user = await authService.getUser(c.get('session').user_id)
    if (!user) return c.json({ error: 'Unauthorized' }, 401)
    return c.json(user, 200)
  })
  .delete('/me', deleteUserLimit, requireUserSession, validate('json', deleteUserSchema), async (c) => {
    const result = await authService.deleteUser(c.get('session').user_id, c.req.valid('json').password)
    if (!result) {
      return c.json({ error: 'Invalid Credentials' }, 401)
    }
    return c.body(null, 204)
  })
  .patch('/me', requireUserSession, validate('json', updateUserSchema), async (c) => {
    const result = await authService.updateProfile(c.get('session').user_id, c.req.valid('json'))
    if (result.kind === 'conflict') return c.json({ error: 'Already exists' }, 409)
    if (result.kind === 'not_found') return c.json({ error: 'Unauthorized' }, 401)
    return c.json(result.user, 200)
  })
  .delete('/sessions', requireUserSession, async (c) => {
    await authService.signoutEverywhere(c.get('session').user_id)
    return c.body(null, 204)
  })
  .patch('/credentials', credentialsLimit, requireUserSession, validate('json', updateCredentialsSchema), async (c) => {
    const result = await authService.updateCredentials(c.get('session').user_id, c.req.valid('json'))
    switch (result.kind) {
      case 'ok': return c.json(result.session, 200)
      case 'conflict': return c.json({ error: 'Already exists' }, 409)
      case 'bad_password': return c.json({ error: 'Invalid Credentials' }, 401)
      case 'not_found': return c.json({ error: 'Unauthorized' }, 401)
    }
  })
  .get('/admin-check', requireAdminSession, (c) => c.body(null, 204))