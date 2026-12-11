import { env } from './config/env'
import app from './app'
import { migrate, resetDB } from './db'
import { cleanup } from './feature/session/session.service'
import { seedDev } from './dev-seed'

Bun.cron('0 * * * *', cleanup)

if (env.NODE_ENV === 'production') {
  await migrate()
} else {
  await resetDB()
  await seedDev()
}
export default { port: env.PORT, fetch: app.fetch }