import { Hono } from 'hono'
import z from 'zod'
import { idSchema, slugSchema } from '@jp_project/shared'
import * as service from './pathway.service'
import { requireSession, type AuthEnv } from '../../middleware/auth'
import { validate } from '../../lib/validate'

const requireUser = requireSession()
const idParam = z.object({ id: idSchema })
const slugParam = z.object({ slug: slugSchema })

export const pathway = new Hono<AuthEnv>()
  .get('/curriculums', requireUser, async (c) => c.json(await service.listCurriculums(), 200))
  .get('/curriculums/:slug', requireUser, validate('param', slugParam), async (c) => {
    const result = await service.getCurriculum(c.req.valid('param').slug, c.get('session').user_id)
    if (!result) return c.json({ error: 'Not found' }, 404)
    return c.json(result, 200)
  })
  .get('/lessons/:id', requireUser, validate('param', idParam), async (c) => {
    const lesson = await service.getLesson(c.req.valid('param').id, c.get('session').user_id)
    if (!lesson) return c.json({ error: 'Not found' }, 404)
    return c.json(lesson, 200)
  })
  .post('/lessons/:id/complete', requireUser, validate('param', idParam), async (c) => {
    if (!(await service.setCompleted(c.req.valid('param').id, c.get('session').user_id, true))) {
      return c.json({ error: 'Not found' }, 404)
    }
    return c.body(null, 204)
  })
  .delete('/lessons/:id/complete', requireUser, validate('param', idParam), async (c) => {
    if (!(await service.setCompleted(c.req.valid('param').id, c.get('session').user_id, false))) {
      return c.json({ error: 'Not found' }, 404)
    }
    return c.body(null, 204)
  })