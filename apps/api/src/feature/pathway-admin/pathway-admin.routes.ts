import { Hono } from 'hono'
import z from 'zod'
import { idSchema, curriculumUpdateSchema, deleteCurriculumSchema, itemCreateSchema, lessonUpdateSchema, itemUpdateSchema, lessonCreateSchema, reorderSchema, importSchema } from '@jp_project/shared'
import * as service from './pathway-admin.service'
import { requireSession, type AuthEnv } from '../../middleware/auth'
import { rateLimit } from '../../middleware/rate-limit/rate-limit'
import { validate } from '../../lib/validate'
import { bodyLimit } from 'hono/body-limit'

const requireAdmin = requireSession(true)
const deleteLimit = rateLimit('deleteCurriculum', { limit: 5, windowMs: 60 * 60 * 1000 })
const idParam = z.object({ id: idSchema })

const importLimit = bodyLimit({
  maxSize: 1024 * 1024, // 1 MB
  onError: (c) => c.json({ error: 'File too large (1 MB max)' }, 413),
})

export const pathwayAdmin = new Hono<AuthEnv>()
  .get('/curriculums', requireAdmin, async (c) => c.json(await service.listCurriculums(), 200))
  .get('/curriculums/:id', requireAdmin, validate('param', idParam), async (c) => {
    const curriculum = await service.getCurriculum(c.req.valid('param').id)
    if (!curriculum) return c.json({ error: 'Not found' }, 404)
    return c.json(curriculum, 200)
  })
  .patch('/curriculums/:id', requireAdmin, validate('param', idParam), validate('json', curriculumUpdateSchema), async (c) => {
    const result = await service.updateCurriculum(c.req.valid('param').id, c.req.valid('json'))
    if (result.kind === 'not_found') return c.json({ error: 'Not found' }, 404)
    if (result.kind === 'conflict') return c.json({ error: 'Already exists' }, 409)
    return c.json(result.curriculum, 200)
  })
  .delete('/curriculums/:id', deleteLimit, requireAdmin, validate('param', idParam), validate('json', deleteCurriculumSchema), async (c) => {
    const result = await service.deleteCurriculum(
      c.req.valid('param').id, c.get('session').user_id, c.req.valid('json').password,
    )
    if (result.kind === 'bad_password') return c.json({ error: 'Invalid Credentials' }, 401)
    if (result.kind === 'not_found') return c.json({ error: 'Not found' }, 404)
    return c.body(null, 204)
  })
  .post('/curriculums/:id/lessons', requireAdmin, validate('param', idParam), validate('json', lessonCreateSchema), async (c) => {
    const result = await service.createLesson(c.req.valid('param').id, c.req.valid('json'))
    if (result.kind === 'not_found') return c.json({ error: 'Not found' }, 404)
    if (result.kind === 'conflict') return c.json({ error: 'Already exists' }, 409)
    return c.json(result.lesson, 201)
  })
  .get('/lessons/:id', requireAdmin, validate('param', idParam), async (c) => {
    const lesson = await service.getLesson(c.req.valid('param').id)
    if (!lesson) return c.json({ error: 'Not found' }, 404)
    return c.json(lesson, 200)
  })
  .patch('/lessons/:id', requireAdmin, validate('param', idParam), validate('json', lessonUpdateSchema), async (c) => {
    const result = await service.updateLesson(c.req.valid('param').id, c.req.valid('json'))
    if (result.kind === 'not_found') return c.json({ error: 'Not found' }, 404)
    if (result.kind === 'conflict') return c.json({ error: 'Already exists' }, 409)
    return c.json(result.lesson, 200)
  })
  .delete('/lessons/:id', requireAdmin, validate('param', idParam), async (c) => {
    if (!(await service.deleteLesson(c.req.valid('param').id))) return c.json({ error: 'Not found' }, 404)
    return c.body(null, 204)
  })
  .post('/lessons/:id/items', requireAdmin, validate('param', idParam), validate('json', itemCreateSchema), async (c) => {
    const result = await service.createItem(c.req.valid('param').id, c.req.valid('json'))
    if (result.kind === 'not_found') return c.json({ error: 'Not found' }, 404)
    if (result.kind === 'conflict') return c.json({ error: 'Already exists' }, 409)
    return c.json(result.item, 201)
  })
  .patch('/items/:id', requireAdmin, validate('param', idParam), validate('json', itemUpdateSchema), async (c) => {
    const result = await service.updateItem(c.req.valid('param').id, c.req.valid('json'))
    if (result.kind === 'not_found') return c.json({ error: 'Not found' }, 404)
    if (result.kind === 'conflict') return c.json({ error: 'Already exists' }, 409)
    return c.json(result.item, 200)
  })
  .delete('/items/:id', requireAdmin, validate('param', idParam), async (c) => {
    if (!(await service.deleteItem(c.req.valid('param').id))) return c.json({ error: 'Not found' }, 404)
    return c.body(null, 204)
  })
  .put('/curriculums/order', requireAdmin, validate('json', reorderSchema), async (c) => {
    const result = await service.reorderCurriculums(c.req.valid('json').ids)
    if (result === 'mismatch') return c.json({ error: 'ids must match the current curriculums exactly' }, 400)
    return c.body(null, 204)
  })
  .put('/curriculums/:id/lessons/order', requireAdmin, validate('param', idParam), validate('json', reorderSchema), async (c) => {
    const result = await service.reorderLessons(c.req.valid('param').id, c.req.valid('json').ids)
    if (result === 'not_found') return c.json({ error: 'Not found' }, 404)
    if (result === 'mismatch') return c.json({ error: 'ids must match the curriculum\'s lessons exactly' }, 400)
    return c.body(null, 204)
  })
  .put('/lessons/:id/items/order', requireAdmin, validate('param', idParam), validate('json', reorderSchema), async (c) => {
    const result = await service.reorderItems(c.req.valid('param').id, c.req.valid('json').ids)
    if (result === 'not_found') return c.json({ error: 'Not found' }, 404)
    if (result === 'mismatch') return c.json({ error: 'ids must match the lesson\'s items exactly' }, 400)
    return c.body(null, 204)
  })
  .post('/import', requireAdmin, importLimit, validate('json', importSchema), async (c) => {
    const result = await service.importPathway(c.req.valid('json'))
    if (result.kind === 'conflict') {
      return c.json({ error: 'Conflict with existing content', constraint: result.constraint }, 409)
    }
    return c.json(result.summary, 201)
  })