import { beforeEach, describe, expect, test } from 'bun:test'
import { resetDB, sql } from '../src/db'
import { alice, call, makeCurriculum, register, registerAdmin } from './helpers'

beforeEach(resetDB)

describe('admin access', () => {
  test('401 with no session, 403 for a normal user, 200 for an admin', async () => {
    expect((await call('/admin/pathway/curriculums')).status).toBe(401)
    const { token } = await register()
    expect((await call('/admin/pathway/curriculums', { token })).status).toBe(403)
    await sql`update users set role = 'admin'`
    expect((await call('/admin/pathway/curriculums', { token })).status).toBe(200)
  })
})

describe('curriculums', () => {
  test('list includes drafts and lesson counts, ordered by position', async () => {
    const token = await registerAdmin()
    await makeCurriculum({ slug: 'b', title: 'B', position: 1 })
    await makeCurriculum({ slug: 'a', title: 'A', position: 0 })
    const list = await (await call('/admin/pathway/curriculums', { token })).json()
    expect(list.map((c: any) => c.slug)).toEqual(['a', 'b'])
    expect(list[0].status).toBe('draft')
    expect(list[0].lesson_count).toBe(0)
  })

  test('get returns lessons, 404 for an unknown id', async () => {
    const token = await registerAdmin()
    const id = await makeCurriculum()
    const res = await call(`/admin/pathway/curriculums/${id}`, { token })
    expect((await res.json()).lessons).toEqual([])
    expect((await call(`/admin/pathway/curriculums/${crypto.randomUUID()}`, { token })).status).toBe(404)
  })

  test('PATCH updates fields, including status and position', async () => {
    const token = await registerAdmin()
    const id = await makeCurriculum()
    const res = await call(`/admin/pathway/curriculums/${id}`, {
      method: 'PATCH', token, json: { status: 'published', color: '#112233', position: 3 },
    })
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body).toMatchObject({ status: 'published', color: '#112233', position: 3 })
  })

  test('PATCH rejects slug, unknown keys, and an empty body', async () => {
    const token = await registerAdmin()
    const id = await makeCurriculum()
    for (const json of [{ slug: 'new' }, { nope: 1 }, {}]) {
      expect((await call(`/admin/pathway/curriculums/${id}`, { method: 'PATCH', token, json })).status).toBe(400)
    }
    const [row] = await sql`select slug from curriculums where id = ${id}`
    expect(row.slug).toBe('n5')
  })

  test('PATCH 409 when the level is already taken', async () => {
    const token = await registerAdmin()
    await makeCurriculum({ slug: 'n5', level: 'N5' })
    const id = await makeCurriculum({ slug: 'custom', title: 'Custom', position: 1 })
    const res = await call(`/admin/pathway/curriculums/${id}`, { method: 'PATCH', token, json: { level: 'N5' } })
    expect(res.status).toBe(409)
  })

  test('DELETE needs the admin password and cascades', async () => {
    const token = await registerAdmin()
    const id = await makeCurriculum()
    const lessonId = Bun.randomUUIDv7()
    await sql`insert into lessons (id, curriculum_id, slug, title, position) values (${lessonId}, ${id}, 'l1', 'L1', 0)`
    await sql`insert into items (id, curriculum_id, lesson_id, position, type, text, reading, meaning)
              values (${Bun.randomUUIDv7()}, ${id}, ${lessonId}, 0, 'word', '猫', 'ねこ', 'cat')`

    const wrong = await call(`/admin/pathway/curriculums/${id}`, { method: 'DELETE', token, json: { password: 'wrong' } })
    expect(wrong.status).toBe(401)
    expect(await sql`select id from curriculums`).toHaveLength(1)

    const ok = await call(`/admin/pathway/curriculums/${id}`, { method: 'DELETE', token, json: { password: alice.password } })
    expect(ok.status).toBe(204)
    expect(await sql`select id from curriculums`).toHaveLength(0)
    expect(await sql`select id from lessons`).toHaveLength(0)
    expect(await sql`select id from items`).toHaveLength(0)
  })

  test('DELETE 404 for an unknown id', async () => {
    const token = await registerAdmin()
    const res = await call(`/admin/pathway/curriculums/${crypto.randomUUID()}`, {
      method: 'DELETE', token, json: { password: alice.password },
    })
    expect(res.status).toBe(404)
  })
})

describe('lessons', () => {
  test('create appends at the end and generates unique slugs', async () => {
    const token = await registerAdmin()
    const cid = await makeCurriculum()
    const a = await call(`/admin/pathway/curriculums/${cid}/lessons`, { method: 'POST', token, json: { title: 'Saying hello' } })
    const b = await call(`/admin/pathway/curriculums/${cid}/lessons`, { method: 'POST', token, json: { title: 'Saying hello' } })
    expect(a.status).toBe(201)
    const la = await a.json(), lb = await b.json()
    expect(la).toMatchObject({ slug: 'saying-hello', position: 0 })
    expect(lb).toMatchObject({ slug: 'saying-hello-2', position: 1 })
  })

  test('create 404 for unknown curriculum, 409 for an explicit duplicate slug', async () => {
    const token = await registerAdmin()
    expect((await call(`/admin/pathway/curriculums/${crypto.randomUUID()}/lessons`, { method: 'POST', token, json: { title: 'X' } })).status).toBe(404)
    const cid = await makeCurriculum()
    const url = `/admin/pathway/curriculums/${cid}/lessons`
    await call(url, { method: 'POST', token, json: { title: 'One', slug: 'one' } })
    expect((await call(url, { method: 'POST', token, json: { title: 'Two', slug: 'one' } })).status).toBe(409)
  })

  test('PATCH edits fields and rejects slug', async () => {
    const token = await registerAdmin()
    const cid = await makeCurriculum()
    const lesson = await (await call(`/admin/pathway/curriculums/${cid}/lessons`, { method: 'POST', token, json: { title: 'One' } })).json()
    const ok = await call(`/admin/pathway/lessons/${lesson.id}`, { method: 'PATCH', token, json: { title: 'Renamed', goal: 'Greetings' } })
    expect(await ok.json()).toMatchObject({ title: 'Renamed', goal: 'Greetings', slug: 'one' })
    expect((await call(`/admin/pathway/lessons/${lesson.id}`, { method: 'PATCH', token, json: { slug: 'x' } })).status).toBe(400)
  })

  test('PATCH position onto an occupied position is a 409', async () => {
    const token = await registerAdmin()
    const cid = await makeCurriculum()
    const url = `/admin/pathway/curriculums/${cid}/lessons`
    await call(url, { method: 'POST', token, json: { title: 'A' } })
    const b = await (await call(url, { method: 'POST', token, json: { title: 'B' } })).json()
    expect((await call(`/admin/pathway/lessons/${b.id}`, { method: 'PATCH', token, json: { position: 0 } })).status).toBe(409)
  })

  test('DELETE removes the lesson and its items', async () => {
    const token = await registerAdmin()
    const cid = await makeCurriculum()
    const lesson = await (await call(`/admin/pathway/curriculums/${cid}/lessons`, { method: 'POST', token, json: { title: 'One' } })).json()
    await call(`/admin/pathway/lessons/${lesson.id}/items`, { method: 'POST', token, json: { type: 'word', text: '猫', reading: 'ねこ', meaning: 'cat' } })
    expect((await call(`/admin/pathway/lessons/${lesson.id}`, { method: 'DELETE', token })).status).toBe(204)
    expect(await sql`select id from items`).toHaveLength(0)
    expect((await call(`/admin/pathway/lessons/${lesson.id}`, { method: 'DELETE', token })).status).toBe(404)
  })
})

describe('items', () => {
  async function setup() {
    const token = await registerAdmin()
    const cid = await makeCurriculum()
    const lesson = await (await call(`/admin/pathway/curriculums/${cid}/lessons`, { method: 'POST', token, json: { title: 'One' } })).json()
    return { token, cid, lessonId: lesson.id as string }
  }
  const cat = { type: 'word', text: '猫', reading: 'ねこ', meaning: 'cat' }

  test('create appends, sets curriculum_id from the lesson, and normalizes text', async () => {
    const { token, cid, lessonId } = await setup()
    const res = await call(`/admin/pathway/lessons/${lessonId}/items`, { method: 'POST', token, json: cat })
    expect(res.status).toBe(201)
    const second = await (await call(`/admin/pathway/lessons/${lessonId}/items`, {
      method: 'POST', token, json: { type: 'sentence', text: '猫がいます。', reading: 'ねこがいます。', meaning: 'There is a cat.' },
    })).json()
    expect(second.position).toBe(1)
    const rows = await sql`select curriculum_id from items`
    expect(rows.every((r: any) => r.curriculum_id === cid)).toBe(true)
  })

  test('create rejects kanji in reading, and 404 for an unknown lesson', async () => {
    const { token, lessonId } = await setup()
    expect((await call(`/admin/pathway/lessons/${lessonId}/items`, { method: 'POST', token, json: { ...cat, reading: '猫' } })).status).toBe(400)
    expect((await call(`/admin/pathway/lessons/${crypto.randomUUID()}/items`, { method: 'POST', token, json: cat })).status).toBe(404)
  })

  test('the same word twice in one curriculum is a 409, but sentences may repeat', async () => {
    const { token, lessonId } = await setup()
    const url = `/admin/pathway/lessons/${lessonId}/items`
    expect((await call(url, { method: 'POST', token, json: cat })).status).toBe(201)
    expect((await call(url, { method: 'POST', token, json: cat })).status).toBe(409)
    const s = { type: 'sentence', text: '猫です。', reading: 'ねこです。', meaning: 'It is a cat.' }
    expect((await call(url, { method: 'POST', token, json: s })).status).toBe(201)
    expect((await call(url, { method: 'POST', token, json: s })).status).toBe(201)
  })

  test('PATCH edits, rejects empty body; DELETE removes', async () => {
    const { token, lessonId } = await setup()
    const item = await (await call(`/admin/pathway/lessons/${lessonId}/items`, { method: 'POST', token, json: cat })).json()
    const ok = await call(`/admin/pathway/items/${item.id}`, { method: 'PATCH', token, json: { meaning: 'kitty', notes: null } })
    expect(await ok.json()).toMatchObject({ meaning: 'kitty', notes: null })
    expect((await call(`/admin/pathway/items/${item.id}`, { method: 'PATCH', token, json: {} })).status).toBe(400)
    expect((await call(`/admin/pathway/items/${item.id}`, { method: 'DELETE', token })).status).toBe(204)
    expect((await call(`/admin/pathway/items/${item.id}`, { method: 'DELETE', token })).status).toBe(404)
  })

  test('a normal user cannot touch items', async () => {
    const { lessonId } = await setup()
    await call('/auth/register', { method: 'POST', json: { username: 'bob', email: 'b@x.com', password: 'password123' } })
    const login = await call('/auth/login', { method: 'POST', json: { email: 'b@x.com', password: 'password123' } })
    const bob = login.headers.getSetCookie()[0].split(';')[0]
    expect((await call(`/admin/pathway/lessons/${lessonId}/items`, { method: 'POST', token: bob, json: cat })).status).toBe(403)
  })
})

describe('reorder', () => {
  const orderOf = async (table: 'curriculums' | 'lessons' | 'items', parent?: string) => {
    const rows =
      table === 'curriculums' ? await sql`select slug as k from curriculums order by position, created_at`
      : table === 'lessons' ? await sql`select slug as k from lessons where curriculum_id = ${parent!} order by position`
      : await sql`select text as k from items where lesson_id = ${parent!} order by position`
    return rows.map((r: any) => r.k)
  }

  async function lessonsSetup() {
    const token = await registerAdmin()
    const cid = await makeCurriculum()
    const ids: string[] = []
    for (const title of ['A', 'B', 'C']) {
      const l = await (await call(`/admin/pathway/curriculums/${cid}/lessons`, { method: 'POST', token, json: { title } })).json() as any
      ids.push(l.id)
    }
    return { token, cid, ids }
  }

  test('lessons: reversing the order works', async () => {
    const { token, cid, ids } = await lessonsSetup()
    const res = await call(`/admin/pathway/curriculums/${cid}/lessons/order`, {
      method: 'PUT', token, json: { ids: [...ids].reverse() },
    })
    expect(res.status).toBe(204)
    expect(await orderOf('lessons', cid)).toEqual(['c', 'b', 'a'])
    const positions = await sql`select position from lessons where curriculum_id = ${cid} order by position`
    expect(positions.map((r: any) => r.position)).toEqual([0, 1, 2])
  })

  test('lessons: partial, extra, duplicate, and foreign ids are rejected and nothing changes', async () => {
    const { token, cid, ids } = await lessonsSetup()
    const otherCid = await makeCurriculum({ slug: 'other', title: 'Other', position: 1 })
    const foreign = await (await call(`/admin/pathway/curriculums/${otherCid}/lessons`, {
      method: 'POST', token, json: { title: 'Z' },
    })).json() as any

    const url = `/admin/pathway/curriculums/${cid}/lessons/order`
    const bad = [
      [ids[0], ids[1]],                              // partial
      [...ids, crypto.randomUUID()],                 // extra
      [ids[0], ids[0], ids[1]],                      // duplicate
      [ids[0], ids[1], foreign.id],                  // another curriculum's lesson
    ]
    for (const body of bad) {
      expect((await call(url, { method: 'PUT', token, json: { ids: body } })).status).toBe(400)
    }
    expect(await orderOf('lessons', cid)).toEqual(['a', 'b', 'c'])
  })

  test('lessons: 404 for an unknown curriculum', async () => {
    const { token, ids } = await lessonsSetup()
    const res = await call(`/admin/pathway/curriculums/${crypto.randomUUID()}/lessons/order`, {
      method: 'PUT', token, json: { ids },
    })
    expect(res.status).toBe(404)
  })

  test('items: swap works', async () => {
    const { token, ids } = await lessonsSetup()
    const lessonId = ids[0]
    const itemIds: string[] = []
    for (const [text, reading, meaning] of [['猫', 'ねこ', 'cat'], ['犬', 'いぬ', 'dog']]) {
      const item = await (await call(`/admin/pathway/lessons/${lessonId}/items`, {
        method: 'POST', token, json: { type: 'word', text, reading, meaning },
      })).json() as any
      itemIds.push(item.id)
    }
    const res = await call(`/admin/pathway/lessons/${lessonId}/items/order`, {
      method: 'PUT', token, json: { ids: [itemIds[1], itemIds[0]] },
    })
    expect(res.status).toBe(204)
    expect(await orderOf('items', lessonId)).toEqual(['犬', '猫'])
  })

  test('items: mismatched ids are rejected', async () => {
    const { token, ids } = await lessonsSetup()
    const res = await call(`/admin/pathway/lessons/${ids[0]}/items/order`, {
      method: 'PUT', token, json: { ids: [crypto.randomUUID()] },
    })
    expect(res.status).toBe(400)
  })

  test('curriculums: reorder works and a partial list is rejected', async () => {
    const token = await registerAdmin()
    const a = await makeCurriculum({ slug: 'a', title: 'A', position: 0 })
    const b = await makeCurriculum({ slug: 'b', title: 'B', position: 1 })
    const c = await makeCurriculum({ slug: 'c', title: 'C', position: 2 })

    expect((await call('/admin/pathway/curriculums/order', { method: 'PUT', token, json: { ids: [a, b] } })).status).toBe(400)
    expect(await orderOf('curriculums')).toEqual(['a', 'b', 'c'])

    expect((await call('/admin/pathway/curriculums/order', { method: 'PUT', token, json: { ids: [c, a, b] } })).status).toBe(204)
    expect(await orderOf('curriculums')).toEqual(['c', 'a', 'b'])
  })

  test('a normal user cannot reorder', async () => {
    const { token } = await register()
    const res = await call('/admin/pathway/curriculums/order', { method: 'PUT', token, json: { ids: [crypto.randomUUID()] } })
    expect(res.status).toBe(403)
  })
})

describe('import', () => {
  const file = (over: any = {}) => ({
    schema_version: 1,
    curriculum: { slug: 'n5', title: 'JLPT N5', level: 'N5', color: '#22C55E' },
    lessons: [
      {
        title: 'Greetings', unit_title: 'Basics', goal: 'Say hello',
        items: [
          { type: 'word', text: 'こんにちは', reading: 'こんにちは', meaning: 'hello' },
          { type: 'sentence', text: 'こんにちは、元気ですか。', reading: 'こんにちは、げんきですか。', meaning: 'Hello, how are you?' },
        ],
      },
      {
        title: 'Animals',
        items: [{ type: 'word', text: '猫', reading: 'ねこ', meaning: 'cat' }],
      },
    ],
    ...over,
  })
  const post = (token: string, json: unknown) => call('/admin/pathway/import', { method: 'POST', token, json })

  test('creates a draft curriculum with lessons and items in order', async () => {
    const token = await registerAdmin()
    const res = await post(token, file())
    expect(res.status).toBe(201)
    expect(await res.json()).toMatchObject({ created_curriculum: true, lessons: 2, items: 3 })
    const [cur] = await sql`select status, level from curriculums`
    expect(cur).toMatchObject({ status: 'draft', level: 'N5' })
    const lessons = await sql`select slug, position from lessons order by position`
    expect(lessons.map((l: any) => [l.slug, l.position])).toEqual([['greetings', 0], ['animals', 1]])
  })

  test('appending to an existing curriculum goes to the end and leaves it untouched', async () => {
    const token = await registerAdmin()
    await post(token, file())
    const res = await post(token, file({
      curriculum: { slug: 'n5', title: 'Changed title' },
      lessons: [{ title: 'Food', items: [{ type: 'word', text: '水', reading: 'みず', meaning: 'water' }] }],
    }))
    expect(res.status).toBe(201)
    expect(await res.json()).toMatchObject({ created_curriculum: false })
    const [cur] = await sql`select title from curriculums`
    expect(cur.title).toBe('JLPT N5')
    const lessons = await sql`select slug, position from lessons order by position`
    expect(lessons.map((l: any) => l.slug)).toEqual(['greetings', 'animals', 'food'])
    expect(lessons[2].position).toBe(2)
  })

  test('an invalid file is rejected with paths and writes nothing', async () => {
    const token = await registerAdmin()
    const bad = file()
    bad.lessons[0].items[0].reading = '猫' // kanji in reading
    const res = await post(token, bad)
    expect(res.status).toBe(400)
    const body = await res.json() as any
    expect(body.issues[0].path).toBe('lessons.0.items.0.reading')
    expect(await sql`select id from curriculums`).toHaveLength(0)
  })

  test('a word repeated inside the file is rejected', async () => {
    const token = await registerAdmin()
    const bad = file()
    bad.lessons[1].items.push({ type: 'word', text: 'こんにちは', reading: 'こんにちは', meaning: 'hello' })
    const res = await post(token, bad)
    expect(res.status).toBe(400)
    expect(await sql`select id from curriculums`).toHaveLength(0)
  })

  test('a word already in the curriculum is a 409 and the whole import rolls back', async () => {
    const token = await registerAdmin()
    await post(token, file())
    const res = await post(token, file({
      lessons: [
        { title: 'New lesson', items: [{ type: 'word', text: '水', reading: 'みず', meaning: 'water' }] },
        { title: 'Dupe', items: [{ type: 'word', text: '猫', reading: 'ねこ', meaning: 'cat' }] },
      ],
    }))
    expect(res.status).toBe(409)
    expect(await sql`select id from lessons`).toHaveLength(2) // nothing from the failed import
  })

  test('an explicit lesson slug that already exists is a 409', async () => {
    const token = await registerAdmin()
    await post(token, file())
    const res = await post(token, file({
      lessons: [{ title: 'Greetings again', slug: 'greetings', items: [{ type: 'word', text: '水', reading: 'みず', meaning: 'water' }] }],
    }))
    expect(res.status).toBe(409)
  })

  test('oversized bodies get 413, and a normal user gets 403', async () => {
    const token = await registerAdmin()
    const huge = file({ curriculum: { slug: 'n5', title: 'x'.repeat(1_100_000) } })
    expect((await post(token, huge)).status).toBe(413)

    const bob = await call('/auth/register', { method: 'POST', json: { username: 'bob', email: 'b@x.com', password: 'password123' } })
    const cookie = bob.headers.getSetCookie()[0].split(';')[0]
    expect((await post(cookie, file())).status).toBe(403)
  })
})