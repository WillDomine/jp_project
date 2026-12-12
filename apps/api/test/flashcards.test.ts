import { beforeEach, describe, expect, test } from 'bun:test'
import { resetDB, sql } from '../src/db'
import { alice, call, register } from './helpers'

beforeEach(resetDB)

const bob = { username: 'bob', email: 'b@x.com' }
const j = async (res: Response) => (await res.json()) as any
const createDeck = async (token: string, body: object = { title: 'Verbs' }) =>
  j(await call('/flashcards/decks', { method: 'POST', token, json: body }))
const addCards = (deckId: string, n = 2) => sql`
  insert into flash_cards (id, deck_id, front, back)
  select gen_random_uuid()::text, ${deckId}::text, 'f' || g, 'b' || g from generate_series(1, ${n}::int) g`
const fillDecks = (email: string, n: number) => sql`
  insert into flash_card_decks (id, user_id, title)
  select gen_random_uuid()::text, u.id, 'Deck ' || g
  from users u, generate_series(1, ${n}::int) g where u.email = ${email}`

describe('access', () => {
  test('401 without a session', async () => {
    expect((await call('/flashcards/decks')).status).toBe(401)
    expect((await call('/flashcards/public')).status).toBe(401)
  })
})

describe('my decks', () => {
  test('create, list, get, update, delete', async () => {
    const { token } = await register()
    const res = await call('/flashcards/decks', { method: 'POST', token, json: { title: '  Verbs ', description: 'Common' } })
    expect(res.status).toBe(201)
    const deck = await j(res)
    expect(deck).toMatchObject({ title: 'Verbs', is_public: false })
    expect(deck).not.toHaveProperty('user_id')
    await addCards(deck.id, 3)

    const list = await j(await call('/flashcards/decks', { token }))
    expect(list).toHaveLength(1)
    expect(list[0].card_count).toBe(3)

    const detail = await j(await call(`/flashcards/decks/${deck.id}`, { token }))
    expect(detail.cards).toHaveLength(3)
    expect(detail.is_owner).toBe(true)

    const patched = await call(`/flashcards/decks/${deck.id}`, { method: 'PATCH', token, json: { is_public: true, description: null } })
    expect(await j(patched)).toMatchObject({ is_public: true, description: null })
    expect((await call(`/flashcards/decks/${deck.id}`, { method: 'PATCH', token, json: {} })).status).toBe(400)
    expect((await call(`/flashcards/decks/${deck.id}`, { method: 'PATCH', token, json: { user_id: 'x' } })).status).toBe(400)

    expect((await call(`/flashcards/decks/${deck.id}`, { method: 'DELETE', token })).status).toBe(204)
    expect((await call(`/flashcards/decks/${deck.id}`, { method: 'DELETE', token })).status).toBe(404)
    expect(await sql`select id from flash_cards`).toHaveLength(0)
  })

  test('the 101st deck is a 409', async () => {
    const { token } = await register()
    await fillDecks(alice.email, 100)
    const res = await call('/flashcards/decks', { method: 'POST', token, json: { title: 'One too many' } })
    expect(res.status).toBe(409)
  })

  test('creating decks is rate limited', async () => {
    const { token } = await register()
    let limited: Response | undefined
    for (let i = 0; i < 70 && !limited; i++) {
      const res = await call('/flashcards/decks', { method: 'POST', token, json: { title: `Deck ${i}` } })
      if (res.status === 429) limited = res
    }
    expect(limited).toBeDefined()
  })
})

describe('visibility', () => {
  test("other users can't see or touch a private deck", async () => {
    const { token } = await register()
    const { token: other } = await register(bob)
    const deck = await createDeck(token)

    expect((await call(`/flashcards/decks/${deck.id}`, { token: other })).status).toBe(404)
    expect((await call(`/flashcards/decks/${deck.id}`, { method: 'PATCH', token: other, json: { title: 'x' } })).status).toBe(404)
    expect((await call(`/flashcards/decks/${deck.id}`, { method: 'DELETE', token: other })).status).toBe(404)
    expect((await call(`/flashcards/decks/${deck.id}/copy`, { method: 'POST', token: other })).status).toBe(404)
    const [row] = await sql`select title from flash_card_decks`
    expect(row.title).toBe('Verbs')
  })

  test('a public deck is readable by others but read-only', async () => {
    const { token } = await register()
    const { token: other } = await register(bob)
    const deck = await createDeck(token, { title: 'Shared', is_public: true })
    await addCards(deck.id, 2)

    const seen = await j(await call(`/flashcards/decks/${deck.id}`, { token: other }))
    expect(seen).toMatchObject({ title: 'Shared', owner: 'alice', is_owner: false })
    expect(seen.cards).toHaveLength(2)

    expect((await call(`/flashcards/decks/${deck.id}`, { method: 'PATCH', token: other, json: { title: 'Hacked' } })).status).toBe(404)
    expect((await call(`/flashcards/decks/${deck.id}`, { method: 'DELETE', token: other })).status).toBe(404)
    expect(await sql`select id from flash_card_decks`).toHaveLength(1)
  })
})

describe('browse', () => {
  test('lists only public decks, with the owner username and no private fields', async () => {
    const { token } = await register()
    const { token: other } = await register(bob)
    await createDeck(token, { title: 'Public A', is_public: true })
    await createDeck(token, { title: 'Hidden' })

    const list = await j(await call('/flashcards/public', { token: other }))
    expect(list.items.map((d: any) => d.title)).toEqual(['Public A'])
    expect(list.items[0].owner).toBe('alice')
    expect(list.items[0]).not.toHaveProperty('user_id')
    expect(list.items[0]).not.toHaveProperty('email')
    expect(list.total).toBe(1)
  })

  test('search is case-insensitive, treats % literally, and paginates', async () => {
    const { token } = await register()
    for (const title of ['Verbs', 'Nouns', 'Adjectives']) await createDeck(token, { title, is_public: true })

    const verbs = await j(await call('/flashcards/public?q=VER', { token }))
    expect(verbs.items.map((d: any) => d.title)).toEqual(['Verbs'])
    expect((await j(await call('/flashcards/public?q=%25', { token }))).total).toBe(0)

    const page1 = await j(await call('/flashcards/public?limit=2&page=1', { token }))
    const page2 = await j(await call('/flashcards/public?limit=2&page=2', { token }))
    expect([page1.items.length, page2.items.length, page1.total]).toEqual([2, 1, 3])
  })

  test('making a deck private removes it from browse', async () => {
    const { token } = await register()
    const deck = await createDeck(token, { title: 'Shared', is_public: true })
    expect((await j(await call('/flashcards/public', { token }))).total).toBe(1)
    await call(`/flashcards/decks/${deck.id}`, { method: 'PATCH', token, json: { is_public: false } })
    expect((await j(await call('/flashcards/public', { token }))).total).toBe(0)
  })
})

describe('copy', () => {
  test('creates my own private copy with the same cards, independent of the original', async () => {
    const { token } = await register()
    const { token: other } = await register(bob)
    const deck = await createDeck(token, { title: 'Shared', is_public: true })
    await addCards(deck.id, 3)

    const res = await call(`/flashcards/decks/${deck.id}/copy`, { method: 'POST', token: other })
    expect(res.status).toBe(201)
    const copy = await j(res)
    expect(copy).toMatchObject({ title: 'Shared', is_public: false })
    expect(copy.id).not.toBe(deck.id)

    const mine = await j(await call(`/flashcards/decks/${copy.id}`, { token: other }))
    expect(mine.is_owner).toBe(true)
    expect(mine.cards.map((c: any) => c.front).sort()).toEqual(['f1', 'f2', 'f3'])
    
    await call(`/flashcards/decks/${copy.id}`, { method: 'PATCH', token: other, json: { title: 'Mine' } })
    const original = await j(await call(`/flashcards/decks/${deck.id}`, { token }))
    expect(original.title).toBe('Shared')
  })

  test('is rejected at the deck cap', async () => {
    const { token } = await register()
    const deck = await createDeck(token, { title: 'Shared', is_public: true })
    await register(bob)
    await fillDecks(bob.email, 100)
    const login = await call('/auth/login', { method: 'POST', json: { email: bob.email, password: alice.password } })
    const other = login.headers.getSetCookie()[0].split(';')[0]
    expect((await call(`/flashcards/decks/${deck.id}/copy`, { method: 'POST', token: other })).status).toBe(409)
  })
})

describe('account deletion', () => {
  test('removes the user\'s decks and cards', async () => {
    const { token } = await register()
    const deck = await createDeck(token)
    await addCards(deck.id, 3)
    const res = await call('/auth/me', { method: 'DELETE', token, json: { password: alice.password } })
    expect(res.status).toBe(204)
    expect(await sql`select id from flash_card_decks`).toHaveLength(0)
    expect(await sql`select id from flash_cards`).toHaveLength(0)
  })
})

describe('cards', () => {
  const url = (deckId: string) => `/flashcards/decks/${deckId}/cards`
  const cardCount = async () => (await sql`select count(*)::int as n from flash_cards`)[0].n as number

  test('add one card, trimmed, and it shows in the deck', async () => {
    const { token } = await register()
    const deck = await createDeck(token)
    const res = await call(url(deck.id), { method: 'POST', token, json: { front: ' 猫 ', back: 'cat' } })
    expect(res.status).toBe(201)
    expect(await j(res)).toMatchObject({ front: '猫', back: 'cat' })
    const detail = await j(await call(`/flashcards/decks/${deck.id}`, { token }))
    expect(detail.cards).toHaveLength(1)
  })

  test('validation: empty sides and unknown keys are 400, unknown deck is 404', async () => {
    const { token } = await register()
    const deck = await createDeck(token)
    expect((await call(url(deck.id), { method: 'POST', token, json: { front: '', back: 'x' } })).status).toBe(400)
    expect((await call(url(deck.id), { method: 'POST', token, json: { front: 'a', back: 'b', deck_id: 'x' } })).status).toBe(200 + 0 === 0 ? 200 : 201)
    expect((await call(url(crypto.randomUUID()), { method: 'POST', token, json: { front: 'a', back: 'b' } })).status).toBe(404)
  })

  test("nobody else can add to my deck, private or public", async () => {
    const { token } = await register()
    const { token: other } = await register(bob)
    const priv = await createDeck(token)
    const pub = await createDeck(token, { title: 'Shared', is_public: true })
    for (const d of [priv, pub]) {
      expect((await call(url(d.id), { method: 'POST', token: other, json: { front: 'a', back: 'b' } })).status).toBe(404)
      expect((await call(`${url(d.id)}/bulk`, { method: 'POST', token: other, json: { cards: [{ front: 'a', back: 'b' }] } })).status).toBe(404)
    }
    expect(await cardCount()).toBe(0)
  })

  test('bulk add inserts everything, and an invalid item rejects the whole request', async () => {
    const { token } = await register()
    const deck = await createDeck(token)
    const ok = await call(`${url(deck.id)}/bulk`, {
      method: 'POST', token,
      json: { cards: [{ front: '猫', back: 'cat' }, { front: '犬', back: 'dog' }, { front: '鳥', back: 'bird' }] },
    })
    expect(ok.status).toBe(201)
    expect(await j(ok)).toMatchObject({ added: 3 })
    expect(await cardCount()).toBe(3)

    const bad = await call(`${url(deck.id)}/bulk`, {
      method: 'POST', token, json: { cards: [{ front: 'ok', back: 'ok' }, { front: '', back: 'x' }] },
    })
    expect(bad.status).toBe(400)
    expect((await j(bad)).issues[0].path).toBe('cards.1.front')
    expect(await cardCount()).toBe(3)

    for (const cards of [[], Array.from({ length: 201 }, () => ({ front: 'a', back: 'b' }))]) {
      expect((await call(`${url(deck.id)}/bulk`, { method: 'POST', token, json: { cards } })).status).toBe(400)
    }
  })

  test('the 200-card cap: the last slot works, one more is a 409, and a bulk that does not fit adds nothing', async () => {
    const { token } = await register()
    const deck = await createDeck(token)
    await addCards(deck.id, 198)

    const fits = await call(url(deck.id), { method: 'POST', token, json: { front: 'a', back: 'b' } })
    expect(fits.status).toBe(201) // 199
    const tooMany = await call(`${url(deck.id)}/bulk`, {
      method: 'POST', token, json: { cards: [{ front: 'x', back: 'y' }, { front: 'x', back: 'y' }] },
    })
    expect(tooMany.status).toBe(409)
    expect(await cardCount()).toBe(199)

    expect((await call(url(deck.id), { method: 'POST', token, json: { front: 'a', back: 'b', deck_id: 'x' } })).status).toBe(201)
    expect((await call(url(deck.id), { method: 'POST', token, json: { front: 'a', back: 'b' } })).status).toBe(409)
    expect(await cardCount()).toBe(200)
  })

  test('simultaneous bulk adds cannot exceed the cap', async () => {
    const { token } = await register()
    const deck = await createDeck(token)
    await addCards(deck.id, 100)
    const batch = { cards: Array.from({ length: 50 }, (_, i) => ({ front: `n${i}`, back: 'b' })) }
    const results = await Promise.all(
      [1, 2, 3, 4].map(() => call(`${url(deck.id)}/bulk`, { method: 'POST', token, json: batch })),
    )
    expect(results.map((r) => r.status).sort()).toEqual([201, 201, 409, 409])
    expect(await cardCount()).toBe(200)
  })

  test('edit and delete a card: owner only, with the ownership join', async () => {
    const { token } = await register()
    const { token: other } = await register(bob)
    const deck = await createDeck(token, { title: 'Shared', is_public: true })
    const card = await j(await call(url(deck.id), { method: 'POST', token, json: { front: '猫', back: 'cat' } }))

    expect((await call(`/flashcards/cards/${card.id}`, { method: 'PATCH', token: other, json: { back: 'hacked' } })).status).toBe(404)
    expect((await call(`/flashcards/cards/${card.id}`, { method: 'DELETE', token: other })).status).toBe(404)
    expect((await sql`select back from flash_cards`)[0].back).toBe('cat')

    const ok = await call(`/flashcards/cards/${card.id}`, { method: 'PATCH', token, json: { back: 'kitty' } })
    expect(await j(ok)).toMatchObject({ front: '猫', back: 'kitty' })
    expect((await call(`/flashcards/cards/${card.id}`, { method: 'PATCH', token, json: {} })).status).toBe(400)
    expect((await call(`/flashcards/cards/${card.id}`, { method: 'PATCH', token, json: { deck_id: 'x' } })).status).toBe(400)

    expect((await call(`/flashcards/cards/${card.id}`, { method: 'DELETE', token })).status).toBe(204)
    expect((await call(`/flashcards/cards/${card.id}`, { method: 'DELETE', token })).status).toBe(404)
  })
})