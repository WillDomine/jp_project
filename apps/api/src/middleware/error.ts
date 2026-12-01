import type { ErrorHandler } from 'hono'
import { HTTPException } from 'hono/http-exception'
import type { RequestEnv } from './request-id'

export const onError: ErrorHandler<RequestEnv> = (err, c) => {
  if (err instanceof HTTPException) {
    return c.json({ error: err.message }, err.status)
  }
  console.error(`[${c.get('requestId')}] unhandled error`, err)
  return c.json({ error: 'Internal Server Error' }, 500)
}