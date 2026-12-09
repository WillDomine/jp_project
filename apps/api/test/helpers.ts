import app from '../src/app'
import { sql } from '../src/db'

// `token` is the raw "name=value" pair from Set-Cookie, sent back as the Cookie header.
type Opts = { method?: string; json?: unknown; token?: string }

export const call = (path: string, { method = 'GET', json, token }: Opts = {}) =>
  app.request(`/api${path}`, {
    method,
    headers: {
      ...(json !== undefined && { 'content-type': 'application/json' }),
      ...(token && { Cookie: token }),
    },
    body: json !== undefined ? JSON.stringify(json) : undefined,
  })

export const alice = { username: 'alice', email: 'a@x.com', password: 'password123' }

// Full Set-Cookie header (with flags), for asserting HttpOnly, SameSite, etc.
export function setCookieHeader(res: Response): string {
  return res.headers.getSetCookie()[0] ?? ''
}

// The "name=value" part only, ready to send back as a Cookie header.
export function sessionFrom(res: Response): string {
  return setCookieHeader(res).split(';')[0]
}

export async function register(overrides: Record<string, unknown> = {}) {
  const res = await call('/auth/register', { method: 'POST', json: { ...alice, ...overrides } })
  return { res, token: sessionFrom(res) }
}

export async function makeAdmin(email = alice.email) {
  await sql`update users set role = 'admin' where email = ${email}`
}