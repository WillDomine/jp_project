import { env } from './config/env'
import app from './app'
import { initDB, resetDB } from './db'
import { cleanup } from './feature/session/session.service'

Bun.cron('0 * * * *', cleanup)

if (env.NODE_ENV === 'production') {
  //@ts-ignore
  await initDB()
} else {
  //@ts-ignore
  await resetDB()
}

export default { port: env.PORT, fetch: app.fetch }