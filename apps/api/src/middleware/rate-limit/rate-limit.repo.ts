import { sql } from '../../db'

export async function hit(key: string, windowMs: number): Promise<number> {
  const windowStart = new Date(Math.floor(Date.now() / windowMs) * windowMs)
  const [row] = await sql`
    insert into rate_limits (key, window_start, count)
    values (${key}, ${windowStart}, 1)
    on conflict (key, window_start)
    do update set count = rate_limits.count + 1
    returning count`
  return Number(row.count)
}

export async function removeOld() {
  await sql`delete from rate_limits where window_start < now() - interval '1 day'`
}