import { Hono } from 'hono'
import { health } from './routes/health'
import { auth } from './routes/auth'

const app = new Hono()
  .basePath('/api')
  .route('/health', health)
  .route('/', auth)

export type AppType = typeof app
export default app