import type { BrowseQuery, DeckCreate, DeckUpdate } from '@jp_project/shared'
import * as repo from './deck.repo'
import type { CardCreate, CardUpdate } from '@jp_project/shared'
import * as cardRepo from './card.repo'

export const MAX_DECKS = 100
export const MAX_CARDS = 200

export const listMine = repo.listMine

export async function browse({ q, page, limit }: BrowseQuery) {
  const { items, total } = await repo.browse(q || undefined, limit, (page - 1) * limit)
  return { items, page, limit, total }
}

export async function getDeck(id: string, userId: string) {
  const deck = await repo.findVisible(id, userId)
  if (!deck) return null
  return { ...deck, cards: await repo.listCards(id) }
}

export async function createDeck(userId: string, input: DeckCreate) {
  const deck = await repo.create(userId, input, MAX_DECKS)
  return deck ? { kind: 'ok' as const, deck } : { kind: 'limit' as const }
}

export async function updateDeck(id: string, userId: string, input: DeckUpdate) {
  const deck = await repo.update(id, userId, input)
  return deck ? { kind: 'ok' as const, deck } : { kind: 'not_found' as const }
}

export const deleteDeck = repo.remove

export async function copyDeck(id: string, userId: string) {
  const result = await repo.copy(id, userId, MAX_DECKS)
  if (result === 'not_found') return { kind: 'not_found' as const }
  if (result === 'limit') return { kind: 'limit' as const }
  return { kind: 'ok' as const, deck: result }
}



export async function addCards(deckId: string, userId: string, cards: CardCreate[]) {
  const result = await cardRepo.addMany(deckId, userId, cards, MAX_CARDS)
  if (result === 'not_found') return { kind: 'not_found' as const }
  if (result === 'limit') return { kind: 'limit' as const }
  return { kind: 'ok' as const, cards: result }
}

export async function updateCard(id: string, userId: string, input: CardUpdate) {
  const card = await cardRepo.update(id, userId, input)
  return card ? { kind: 'ok' as const, card } : { kind: 'not_found' as const }
}

export const deleteCard = cardRepo.remove