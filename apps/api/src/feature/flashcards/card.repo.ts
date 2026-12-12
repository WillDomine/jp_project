import { sql } from '../../db'
import type { CardCreate, CardUpdate } from '@jp_project/shared'

const cardCols = sql`id, front, back, created_at`

// Locks the deck row so two simultaneous adds run one after the other,
// then checks the cap against the current count. All or nothing.
export function addMany(deckId: string, userId: string, cards: CardCreate[], maxCards: number) {
  return sql.begin(async (tx) => {
    const [deck] = await tx`
      select id from flash_card_decks where id = ${deckId} and user_id = ${userId} for update`
    if (!deck) return 'not_found' as const

    const [{ count }] = await tx`select count(*)::int as count from flash_cards where deck_id = ${deckId}`
    if (count + cards.length > maxCards) return 'limit' as const

    const created = []
    for (const c of cards) {
      const [row] = await tx`
        insert into flash_cards (id, deck_id, front, back)
        values (${Bun.randomUUIDv7()}, ${deckId}, ${c.front}, ${c.back})
        returning id, front, back, created_at`
      created.push(row)
    }
    return created
  })
}

// Cards have no user_id, so ownership is checked through the deck.
export async function update(id: string, userId: string, fields: CardUpdate) {
  const defined = Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined))
  const [row] = await sql`
    update flash_cards set ${sql(defined)}
    where id = ${id}
      and deck_id in (select id from flash_card_decks where user_id = ${userId})
    returning id, front, back, created_at`
  return row ?? null
}

export async function remove(id: string, userId: string) {
  const rows = await sql`
    delete from flash_cards
    where id = ${id}
      and deck_id in (select id from flash_card_decks where user_id = ${userId})
    returning id`
  return rows.length > 0
}