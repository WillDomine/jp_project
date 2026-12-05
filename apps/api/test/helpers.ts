import app from '../src/app'

type Opts = { method?: string; json?: unknown; token?: string }

export const call = (path: string, { method = 'GET', json, token }: Opts = {}) =>
  app.request(`/api${path}`, {
    method,
    headers: {
      ...(json !== undefined && { 'content-type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: json !== undefined ? JSON.stringify(json) : undefined,
  })

export const alice = { username: 'alice', email: 'a@x.com', password: 'password123' }

export async function register(overrides: Record<string, unknown> = {}) {
  const res = await call('/auth/register', { method: 'POST', json: { ...alice, ...overrides } })
  const body = await res.json()
  return { res, token: body.session_id as string }
}