import app from './app'
import { dropDB, initDB } from './db'
import { cleanSessions } from './services/session.service'

Bun.cron('0 * * * *', cleanSessions)

//@ts-ignore
await dropDB()
//@ts-ignore
await initDB()

export default { port: 3000, fetch: app.fetch }