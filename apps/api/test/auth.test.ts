import { beforeEach, describe, expect, test } from 'bun:test'
import { resetDB, sql } from '../src/db'
import { alice, call, register } from './helpers'

beforeEach(resetDB)

describe('register', () => {
  test('201 with a session', async () => {
    const { res, token } = await register()
    expect(res.status).toBe(201)
    expect(token).toBeString()
  })

  test('409 on duplicate email, even with different case/spacing', async () => {
    await register()
    const { res } = await register({ username: 'bob', email: '  A@X.com ' })
    expect(res.status).toBe(409)
  })

  test('409 on duplicate username, case-insensitive', async () => {
    await register()
    const { res } = await register({ username: 'ALICE', email: 'b@x.com' })
    expect(res.status).toBe(409)
  })

  test('400 with { error, issues } on bad input', async () => {
    const res = await call('/auth/register', {
      method: 'POST',
      json: { username: 'a', email: 'nope', password: 'x' },
    })
    expect(res.status).toBe(400)
    const body = await res.json()
    expect(body.error).toBe('Validation failed')
    expect(body.issues.map((i: any) => i.path).sort()).toEqual(['email', 'password', 'username'])
  })
})

describe('login', () => {
  test('200 with correct credentials, email normalized', async () => {
    await register()
    const res = await call('/auth/login', {
      method: 'POST',
      json: { email: ' A@X.com', password: alice.password },
    })
    expect(res.status).toBe(200)
  })

  test('401 on wrong password and on unknown email, same body', async () => {
    await register()
    const wrong = await call('/auth/login', { method: 'POST', json: { email: alice.email, password: 'nope' } })
    const unknown = await call('/auth/login', { method: 'POST', json: { email: 'z@x.com', password: 'nope' } })
    expect(wrong.status).toBe(401)
    expect(unknown.status).toBe(401)
    expect(await wrong.json()).toEqual(await unknown.json())
  })
})

describe('sessions', () => {
  test('/me returns the user without password_hash', async () => {
    const { token } = await register()
    const res = await call('/auth/me', { token })
    expect(res.status).toBe(200)
    const user = await res.json()
    expect(user.email).toBe(alice.email)
    expect(user.first_name).toBeNull()
    expect(user).not.toHaveProperty('password_hash')
  })

  test('401 with no token, a garbage token, and an unknown token', async () => {
    expect((await call('/auth/me')).status).toBe(401)
    expect((await call('/auth/me', { token: 'garbage' })).status).toBe(401)
    expect((await call('/auth/me', { token: crypto.randomUUID() })).status).toBe(401)
  })

  test('401 once the session has expired', async () => {
    const { token } = await register()
    await sql`update sessions set expires_at = now() - interval '1 minute'`
    expect((await call('/auth/me', { token })).status).toBe(401)
  })

  test('signout 204, then the token stops working', async () => {
    const { token } = await register()
    expect((await call('/auth/signout', { method: 'DELETE', token })).status).toBe(204)
    expect((await call('/auth/me', { token })).status).toBe(401)
  })
})

describe('PATCH /me', () => {
  test('sets a name, then clears it with null', async () => {
    const { token } = await register()
    const set = await call('/auth/me', { method: 'PATCH', token, json: { first_name: 'Will' } })
    expect((await set.json()).first_name).toBe('Will')

    const cleared = await call('/auth/me', { method: 'PATCH', token, json: { first_name: null } })
    expect((await cleared.json()).first_name).toBeNull()
  })

  test('400 on empty body and on unknown keys', async () => {
    const { token } = await register()
    expect((await call('/auth/me', { method: 'PATCH', token, json: {} })).status).toBe(400)
    expect((await call('/auth/me', { method: 'PATCH', token, json: { email: 'n@x.com' } })).status).toBe(400)
  })

  test('409 when the username is taken', async () => {
    await register()
    const { token } = await register({ username: 'bob', email: 'b@x.com' })
    const res = await call('/auth/me', { method: 'PATCH', token, json: { username: 'alice' } })
    expect(res.status).toBe(409)
  })
})

describe('DELETE /me', () => {
  test('401 on wrong password and the user remains', async () => {
    const { token } = await register()
    const res = await call('/auth/me', { method: 'DELETE', token, json: { password: 'wrong' } })
    expect(res.status).toBe(401)
    expect(await sql`select id from users`).toHaveLength(1)
  })

  test('204 on correct password, user and sessions are gone', async () => {
    const { token } = await register()
    const res = await call('/auth/me', { method: 'DELETE', token, json: { password: alice.password } })
    expect(res.status).toBe(204)
    expect(await sql`select id from users`).toHaveLength(0)
    expect(await sql`select id from sessions`).toHaveLength(0)
  })
})

describe('PATCH /credentials', () => {
  test('changes password, revokes old sessions, returns a working new one', async () => {
    const { token } = await register()
    const res = await call('/auth/credentials', {
      method: 'PATCH', token,
      json: { current_password: alice.password, new_password: 'newpassword123' },
    })
    expect(res.status).toBe(200)
    const fresh = (await res.json()).session_id

    expect((await call('/auth/me', { token })).status).toBe(401)
    expect((await call('/auth/me', { token: fresh })).status).toBe(200)

    const oldLogin = await call('/auth/login', { method: 'POST', json: { email: alice.email, password: alice.password } })
    const newLogin = await call('/auth/login', { method: 'POST', json: { email: alice.email, password: 'newpassword123' } })
    expect(oldLogin.status).toBe(401)
    expect(newLogin.status).toBe(200)
  })

  test('401 on wrong current password and nothing changes', async () => {
    const { token } = await register()
    const res = await call('/auth/credentials', {
      method: 'PATCH', token, json: { current_password: 'wrong', new_password: 'newpassword123' },
    })
    expect(res.status).toBe(401)
    expect((await call('/auth/me', { token })).status).toBe(200)
  })

  test('409 when the new email is taken, and sessions survive', async () => {
    await register()
    const { token } = await register({ username: 'bob', email: 'b@x.com' })
    const res = await call('/auth/credentials', {
      method: 'PATCH', token, json: { current_password: alice.password, email: 'a@x.com' },
    })
    expect(res.status).toBe(409)
    expect((await call('/auth/me', { token })).status).toBe(200)
  })

  test('400 when neither email nor new_password is sent', async () => {
    const { token } = await register()
    const res = await call('/auth/credentials', {
      method: 'PATCH', token, json: { current_password: alice.password },
    })
    expect(res.status).toBe(400)
  })

  test("another user's sessions are untouched after a credentials change", async () => {
    const { token: aliceToken } = await register()
    const { token: bobToken } = await register({ username: 'bob', email: 'b@x.com' })
  
    const res = await call('/auth/credentials', {
      method: 'PATCH',
      token: aliceToken,
      json: { current_password: alice.password, new_password: 'newpassword123' },
    })
    expect(res.status).toBe(200)
  
    // alice's old session is revoked
    expect((await call('/auth/me', { token: aliceToken })).status).toBe(401)
    // bob's session still works
    expect((await call('/auth/me', { token: bobToken })).status).toBe(200)
  })
})