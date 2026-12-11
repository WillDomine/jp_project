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

export async function makeCurriculum(o: { slug?: string; title?: string; level?: string | null; position?: number } = {}) {
  const id = Bun.randomUUIDv7()
  await sql`
    insert into curriculums (id, slug, title, level, position)
    values (${id}, ${o.slug ?? 'n5'}, ${o.title ?? 'JLPT N5'}, ${o.level ?? null}, ${o.position ?? 0})`
  return id
}

export async function registerAdmin() {
  const { token } = await register()
  await makeAdmin()
  return token
}

export async function makeLesson(curriculumId: string, slug = 'l1', position = 0) {
  const id = Bun.randomUUIDv7()
  await sql`insert into lessons (id, curriculum_id, slug, title, position)
            values (${id}, ${curriculumId}, ${slug}, ${slug}, ${position})`
  await sql`insert into items (id, curriculum_id, lesson_id, position, type, text, reading, meaning)
            values (${Bun.randomUUIDv7()}, ${curriculumId}, ${id}, 0, 'word', ${'猫' + slug}, 'ねこ', 'cat')`
  return id
}

export const publish = (id: string) =>
  sql`update curriculums set status = 'published' where id = ${id}`