import { createMiddleware } from 'hono/factory'

export type RequestEnv = { Variables: { requestId: string } }

export const requestId = createMiddleware<RequestEnv>(async (c, next) => {
  const id = crypto.randomUUID()
  c.set('requestId', id)
  c.header('X-Request-Id', id)
  await next()
})