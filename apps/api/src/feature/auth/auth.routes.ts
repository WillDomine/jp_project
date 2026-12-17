import { Context, Hono } from 'hono'
import { deleteUserSchema, loginSchema, registerSchema, SessionResponse, updateCredentialsSchema, updateUserSchema } from '@jp_project/shared'
import * as authService from './auth.service'
import { requireSession } from '../../middleware/auth'
import { rateLimit } from '../../middleware/rate-limit/rate-limit'
import { validate } from '../../lib/validate'
import { deleteCookie, setCookie } from 'hono/cookie'
<<<<<<< HEAD
import { env } from '../../config/env'
=======
import { bodyLimit } from 'hono/body-limit'
import z from 'zod'
>>>>>>> 3520f6293730ffd7e8e98801eabf8d108a0244be

const loginLimit = rateLimit('login', { limit: 10, windowMs: 15 * 60 * 1000 })
const registerLimit = rateLimit('register', { limit: 5, windowMs: 60 * 60 * 1000 })
const deleteUserLimit = rateLimit('deleteUser', {limit: 5, windowMs: 60 * 60 * 1000})
const credentialsLimit = rateLimit('credentials', { limit: 10, windowMs: 15 * 60 * 1000 })

const avatarLimit = rateLimit('avatar', { limit: 20, windowMs: 60 * 60 * 1000 })

// The web app sends a 256x256 JPEG, so anything large didn't come from it
const avatarBodyLimit = bodyLimit({
  maxSize: 200 * 1024,
  onError: (c) => c.json({ error: 'Image too large' }, 413),
})
const avatarSchema = z.object({ file: z.instanceof(File) })

const requireUserSession = requireSession()
const requireAdminSession = requireSession(true);

const SESSION_COOKIE = env.COOKIE_SECURE === "false" ? 'session' : '__Host-session'

function createSessionCookie(c: Context, session: SessionResponse) {
  const seconds = Math.floor((new Date(session.expires_at).getTime() - Date.now()) / 1000)
  setCookie(c, SESSION_COOKIE, session.session_id, {
    httpOnly: true,
    secure: env.COOKIE_SECURE === "false" ? false : true,
    sameSite: 'Lax' as const,
    path: '/',
    maxAge: Math.max(0, seconds),
  })
}

function clearSessionCookie(c: Context) {
  deleteCookie(c, SESSION_COOKIE, {
    httpOnly: true,
    secure: env.COOKIE_SECURE === "false" ? false : true,
    sameSite: 'Lax',
    path: '/',
  })
}

export const auth = new Hono()
  .post('/login', loginLimit, validate('json', loginSchema), async (c) => {
    const session = await authService.login(c.req.valid('json'))
    if (!session) return c.json({ error: 'Invalid Credentials' }, 401)
    createSessionCookie(c, session);
    return c.json(null, 200)
  })
  .post('/register', registerLimit, validate('json', registerSchema), async (c) => {
    const result = await authService.register(c.req.valid('json'))
    if (result.kind === 'conflict') return c.json({ error: 'Already exists' }, 409)
    createSessionCookie(c, result.session)
    return c.json(null, 201)
  })
  .delete('/signout', requireUserSession, async (c) => {
    await authService.signout(c.get('session').session_id)
    clearSessionCookie(c)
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
    clearSessionCookie(c)
    return c.body(null, 204)
  })
  .patch('/me', requireUserSession, validate('json', updateUserSchema), async (c) => {
    const result = await authService.updateProfile(c.get('session').user_id, c.req.valid('json'))
    if (result.kind === 'conflict') return c.json({ error: 'Already exists' }, 409)
    if (result.kind === 'not_found') return c.json({ error: 'Unauthorized' }, 401)
    return c.json(result.user, 200)
  })
    .put('/me/avatar', avatarLimit, requireUserSession, avatarBodyLimit, validate('form', avatarSchema), async (c) => {
    const image = new Uint8Array(await c.req.valid('form').file.arrayBuffer())
    // check the file's first bytes: a file name or content type can be faked
    if (image[0] !== 0xff || image[1] !== 0xd8 || image[2] !== 0xff) {
      return c.json({ error: 'Must be a JPEG' }, 400)
    }
    const avatar_url = await authService.setAvatar(c.get('session').user_id, image)
    if (!avatar_url) return c.json({ error: 'Unauthorized' }, 401)
    return c.json({ avatar_url }, 200)
  })
  .delete('/me/avatar', requireUserSession, async (c) => {
    await authService.removeAvatar(c.get('session').user_id)
    return c.body(null, 204)
  })
  .delete('/sessions', requireUserSession, async (c) => {
    await authService.signoutEverywhere(c.get('session').user_id)
    clearSessionCookie(c)
    return c.body(null, 204)
  })
  .patch('/credentials', credentialsLimit, requireUserSession, validate('json', updateCredentialsSchema), async (c) => {
    const result = await authService.updateCredentials(c.get('session').user_id, c.req.valid('json'))
    switch (result.kind) {
      case 'ok':
        createSessionCookie(c, result.session)
        return c.json(null, 200)
      case 'conflict': return c.json({ error: 'Already exists' }, 409)
      case 'bad_password': return c.json({ error: 'Invalid Credentials' }, 401)
      case 'not_found': return c.json({ error: 'Unauthorized' }, 401)
    }
  })
  .get('/admin-check', requireAdminSession, (c) => c.body(null, 204))
