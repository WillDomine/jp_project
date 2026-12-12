import { Hono } from 'hono'
import z from 'zod'
import { idSchema, deckCreateSchema, deckUpdateSchema, browseQuerySchema, cardCreateSchema, cardsBulkSchema, cardUpdateSchema } from '@jp_project/shared'
import * as service from './flashcards.service'
import { requireSession, type AuthEnv } from '../../middleware/auth'
import { rateLimit } from '../../middleware/rate-limit/rate-limit'
import { validate } from '../../lib/validate'
import { bodyLimit } from 'hono/body-limit'

const requireUser = requireSession()
const idParam = z.object({ id: idSchema })
const createLimit = rateLimit('flashcardCreate', { limit: 60, windowMs: 60 * 60 * 1000 })
const cardLimit = rateLimit('flashcardCard', { limit: 200, windowMs: 60 * 60 * 1000 })

const bulkBody = bodyLimit({
  maxSize: 1024 * 1024, // 200 cards of 1000 Japanese characters is about 600 KB
  onError: (c) => c.json({ error: 'Request too large (1 MB max)' }, 413),
})

export const flashcards = new Hono<AuthEnv>()
  .get('/decks', requireUser, async (c) => c.json(await service.listMine(c.get('session').user_id), 200))
  .post('/decks', createLimit, requireUser, validate('json', deckCreateSchema), async (c) => {
    const result = await service.createDeck(c.get('session').user_id, c.req.valid('json'))
    if (result.kind === 'limit') return c.json({ error: 'Deck limit reached (100)' }, 409)
    return c.json(result.deck, 201)
  })
  .get('/decks/:id', requireUser, validate('param', idParam), async (c) => {
    const deck = await service.getDeck(c.req.valid('param').id, c.get('session').user_id)
    if (!deck) return c.json({ error: 'Not found' }, 404)
    return c.json(deck, 200)
  })
  .patch('/decks/:id', requireUser, validate('param', idParam), validate('json', deckUpdateSchema), async (c) => {
    const result = await service.updateDeck(c.req.valid('param').id, c.get('session').user_id, c.req.valid('json'))
    if (result.kind === 'not_found') return c.json({ error: 'Not found' }, 404)
    return c.json(result.deck, 200)
  })
  .delete('/decks/:id', requireUser, validate('param', idParam), async (c) => {
    if (!(await service.deleteDeck(c.req.valid('param').id, c.get('session').user_id))) {
      return c.json({ error: 'Not found' }, 404)
    }
    return c.body(null, 204)
  })
  .get('/public', requireUser, validate('query', browseQuerySchema), async (c) =>
    c.json(await service.browse(c.req.valid('query')), 200))
  .post('/decks/:id/copy', createLimit, requireUser, validate('param', idParam), async (c) => {
    const result = await service.copyDeck(c.req.valid('param').id, c.get('session').user_id)
    if (result.kind === 'not_found') return c.json({ error: 'Not found' }, 404)
    if (result.kind === 'limit') return c.json({ error: 'Deck limit reached (100)' }, 409)
    return c.json(result.deck, 201)
  })
  .post('/decks/:id/cards', cardLimit, requireUser, validate('param', idParam), validate('json', cardCreateSchema), async (c) => {
    const result = await service.addCards(c.req.valid('param').id, c.get('session').user_id, [c.req.valid('json')])
    if (result.kind === 'not_found') return c.json({ error: 'Not found' }, 404)
    if (result.kind === 'limit') return c.json({ error: 'Deck is full (200 cards max)' }, 409)
    return c.json(result.cards[0], 201)
  })
  .post('/decks/:id/cards/bulk', cardLimit, requireUser, bulkBody, validate('param', idParam), validate('json', cardsBulkSchema), async (c) => {
    const result = await service.addCards(c.req.valid('param').id, c.get('session').user_id, c.req.valid('json').cards)
    if (result.kind === 'not_found') return c.json({ error: 'Not found' }, 404)
    if (result.kind === 'limit') return c.json({ error: 'Not enough room in this deck (200 cards max)' }, 409)
    return c.json({ added: result.cards.length, cards: result.cards }, 201)
  })
  .patch('/cards/:id', requireUser, validate('param', idParam), validate('json', cardUpdateSchema), async (c) => {
    const result = await service.updateCard(c.req.valid('param').id, c.get('session').user_id, c.req.valid('json'))
    if (result.kind === 'not_found') return c.json({ error: 'Not found' }, 404)
    return c.json(result.card, 200)
  })
  .delete('/cards/:id', requireUser, validate('param', idParam), async (c) => {
    if (!(await service.deleteCard(c.req.valid('param').id, c.get('session').user_id))) {
      return c.json({ error: 'Not found' }, 404)
    }
    return c.body(null, 204)
  })