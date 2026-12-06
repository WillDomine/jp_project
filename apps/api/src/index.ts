import { env } from './config/env'
import app from './app'
import { migrate, resetDB } from './db'
import { cleanup } from './feature/session/session.service'

Bun.cron('0 * * * *', cleanup)

if (env.NODE_ENV === 'production') {
  //@ts-ignore
  await migrate()
} else {
  //@ts-ignore
  await resetDB()   // dev: fresh schema every start tests the migrations
}

export default { port: env.PORT, fetch: app.fetch }