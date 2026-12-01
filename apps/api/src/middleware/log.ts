import { createMiddleware } from 'hono/factory'
import type { RequestEnv } from './request-id'

export const logRequest = createMiddleware<RequestEnv>(async (c, next) => {
  const start = performance.now()
  try {
    await next()
  } finally {
    const ms = (performance.now() - start).toFixed(1)
    console.log(`${c.get('requestId')} ${c.req.method} ${c.req.path} ${c.res.status} ${ms}ms`)
  }
})