import type { Context } from 'hono'
import { createMiddleware } from 'hono/factory'
import { getConnInfo } from 'hono/bun'
import * as rateLimitRepo from '../repo/rate-limit.repo'

export function getClientIp(c: Context): string {
  try {
    const ip = getConnInfo(c).remote.address
    if (ip) return ip
  } catch {}
  console.warn('rate limit: no client IP, using "unknown"')
  return 'unknown'
}

type Options = { limit: number; windowMs: number }

export const rateLimit = (name: string, { limit, windowMs }: Options) =>
  createMiddleware(async (c, next) => {
    const count = await rateLimitRepo.hit(`${name}:${getClientIp(c)}`, windowMs)

    if (count > limit) {
      const retryAfter = Math.ceil((windowMs - (Date.now() % windowMs)) / 1000)
      c.header('Retry-After', String(retryAfter))
      return c.json({ error: 'Too many requests' }, 429)
    }

    await next()
  })