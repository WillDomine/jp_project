import { Hono } from 'hono'
import { health } from './routes/health'
import { auth } from './routes/auth'
import { logRequest } from './middleware/log'

const app = new Hono()
  .basePath('/api')
  .use(logRequest)
  .route('/health', health)
  .route('/', auth)

export type AppType = typeof app
export default app