import { sql } from '../../db'
import type { DeckCreate, DeckUpdate } from '@jp_project/shared'

// user_id is deliberately never returned
const toDeck = (r: any) => ({
  id: r.id, title: r.title, description: r.description,
  is_public: r.is_public, created_at: r.created_at, updated_at: r.updated_at,
})

export async function listMine(userId: string) {
  const rows = await sql`
    select d.*, (select count(*) from flash_cards c where c.deck_id = d.id)::int as card_count
    from flash_card_decks d where d.user_id = ${userId}
    order by d.created_at desc, d.id`
  return rows.map((r: any) => ({ ...toDeck(r), card_count: r.card_count as number }))
}

export async function browse(q: string | undefined, limit: number, offset: number) {
  // escape LIKE wildcards so a search for "%" matches a literal percent sign
  const pattern = q ? `%${q.replace(/[\\%_]/g, '\\$&')}%` : null
  const rows = await sql`
    select d.id, d.title, d.description, d.created_at, u.username as owner,
           (select count(*) from flash_cards c where c.deck_id = d.id)::int as card_count
    from flash_card_decks d join users u on u.id = d.user_id
    where d.is_public and (${pattern}::text is null or d.title ilike ${pattern}::text)
    order by d.created_at desc, d.id
    limit ${limit} offset ${offset}`
  const [{ total }] = await sql`
    select count(*)::int as total from flash_card_decks d
    where d.is_public and (${pattern}::text is null or d.title ilike ${pattern}::text)`
  return {
    items: rows.map((r: any) => ({
      id: r.id, title: r.title, description: r.description,
      created_at: r.created_at, owner: r.owner as string, card_count: r.card_count as number,
    })),
    total: total as number,
  }
}

// Visible = I own it, or it is public.
export async function findVisible(id: string, userId: string) {
  const [row] = await sql`
    select d.*, u.username as owner
    from flash_card_decks d join users u on u.id = d.user_id
    where d.id = ${id} and (d.is_public or d.user_id = ${userId})`
  return row ? { ...toDeck(row), owner: row.owner as string, is_owner: row.user_id === userId } : null
}

export async function listCards(deckId: string) {
  return sql`
    select id, front, back, created_at from flash_cards
    where deck_id = ${deckId} order by created_at, id`
}

// Locks the user's row so two simultaneous creates can't both slip past the cap.
export function create(userId: string, v: DeckCreate, maxDecks: number) {
  return sql.begin(async (tx) => {
    await tx`select id from users where id = ${userId} for update`
    const [{ count }] = await tx`select count(*)::int as count from flash_card_decks where user_id = ${userId}`
    if (count >= maxDecks) return null
    const [row] = await tx`
      insert into flash_card_decks (id, user_id, title, description, is_public)
      values (${Bun.randomUUIDv7()}, ${userId}, ${v.title}, ${v.description ?? null}, ${v.is_public ?? false})
      returning *`
    return toDeck(row)
  })
}

// Owner-only: the where clause includes user_id, so someone else's deck simply matches no row.
export async function update(id: string, userId: string, fields: DeckUpdate) {
  const defined = Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined))
  const [row] = await sql`
    update flash_card_decks set ${sql(defined)}
    where id = ${id} and user_id = ${userId} returning *`
  return row ? toDeck(row) : null
}

export async function remove(id: string, userId: string) {
  const rows = await sql`delete from flash_card_decks where id = ${id} and user_id = ${userId} returning id`
  return rows.length > 0
}

export function copy(deckId: string, userId: string, maxDecks: number) {
  return sql.begin(async (tx) => {
    await tx`select id from users where id = ${userId} for update`
    const [src] = await tx`
      select title, description from flash_card_decks
      where id = ${deckId} and (is_public or user_id = ${userId})`
    if (!src) return 'not_found' as const
    const [{ count }] = await tx`select count(*)::int as count from flash_card_decks where user_id = ${userId}`
    if (count >= maxDecks) return 'limit' as const

    const newId = Bun.randomUUIDv7()
    const [row] = await tx`
      insert into flash_card_decks (id, user_id, title, description, is_public)
      values (${newId}, ${userId}, ${src.title}, ${src.description}, false)
      returning *`
    // created_at is copied so the cards keep their original order
    await tx`
      insert into flash_cards (id, deck_id, front, back, created_at)
      select gen_random_uuid()::text, ${newId}::text, front, back, created_at
      from flash_cards where deck_id = ${deckId}`
    return toDeck(row)
  })
}