import { beforeEach, describe, expect, test } from 'bun:test'
import { resetDB, sql } from '../src/db'
import { call, makeCurriculum, makeLesson, publish, register } from './helpers'

beforeEach(resetDB)

describe('learner pathway', () => {
  test('401 without a session', async () => {
    expect((await call('/pathway/curriculums')).status).toBe(401)
  })

  test('list shows only published curriculums, ordered by position', async () => {
    const { token } = await register()
    const b = await makeCurriculum({ slug: 'b', title: 'B', position: 1 })
    const a = await makeCurriculum({ slug: 'a', title: 'A', position: 0 })
    await makeCurriculum({ slug: 'draft', title: 'Draft', position: 2 })
    await publish(a); await publish(b)
    const list = await (await call('/pathway/curriculums', { token })).json() as any[]
    expect(list.map((c) => c.slug)).toEqual(['a', 'b'])
  })

  test('detail returns lessons with completion flags; drafts are 404', async () => {
    const { token } = await register()
    const id = await makeCurriculum({ slug: 'n5' })
    await makeLesson(id, 'l1', 0)
    await makeLesson(id, 'l2', 1)

    expect((await call('/pathway/curriculums/n5', { token })).status).toBe(404)
    await publish(id)
    const res = await call('/pathway/curriculums/n5', { token })
    const body = await res.json() as any
    expect(body.lessons.map((l: any) => [l.slug, l.completed])).toEqual([['l1', false], ['l2', false]])
  })

  test('lesson returns items; draft lessons are 404', async () => {
    const { token } = await register()
    const cid = await makeCurriculum()
    const lid = await makeLesson(cid)
    expect((await call(`/pathway/lessons/${lid}`, { token })).status).toBe(404)
    await publish(cid)
    const body = await (await call(`/pathway/lessons/${lid}`, { token })).json() as any
    expect(body.items).toHaveLength(1)
    expect(body.completed).toBe(false)
  })

  test('complete is idempotent, shows in detail, and can be undone', async () => {
    const { token } = await register()
    const cid = await makeCurriculum()
    const lid = await makeLesson(cid)
    await publish(cid)

    expect((await call(`/pathway/lessons/${lid}/complete`, { method: 'POST', token })).status).toBe(204)
    expect((await call(`/pathway/lessons/${lid}/complete`, { method: 'POST', token })).status).toBe(204)
    expect(await sql`select * from lesson_progress`).toHaveLength(1)

    const detail = await (await call('/pathway/curriculums/n5', { token })).json() as any
    expect(detail.lessons[0].completed).toBe(true)

    expect((await call(`/pathway/lessons/${lid}/complete`, { method: 'DELETE', token })).status).toBe(204)
    expect(await sql`select * from lesson_progress`).toHaveLength(0)
  })

  test('cannot complete a draft or unknown lesson', async () => {
    const { token } = await register()
    const cid = await makeCurriculum()
    const lid = await makeLesson(cid)
    expect((await call(`/pathway/lessons/${lid}/complete`, { method: 'POST', token })).status).toBe(404)
    expect((await call(`/pathway/lessons/${crypto.randomUUID()}/complete`, { method: 'POST', token })).status).toBe(404)
  })

  test("one user's progress doesn't affect another's", async () => {
    const { token: alice } = await register()
    const { token: bob } = await register({ username: 'bob', email: 'b@x.com' })
    const cid = await makeCurriculum()
    const lid = await makeLesson(cid)
    await publish(cid)
    await call(`/pathway/lessons/${lid}/complete`, { method: 'POST', token: alice })
    const bobView = await (await call('/pathway/curriculums/n5', { token: bob })).json() as any
    expect(bobView.lessons[0].completed).toBe(false)
  })
})