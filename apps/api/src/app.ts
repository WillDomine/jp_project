import { Hono } from 'hono'
import { health } from './feature/health/health.routes'
import { auth } from './feature/auth/auth.routes'
import { logRequest } from './middleware/log'
import { requestId } from './middleware/request-id'
import { onError } from './middleware/error'

const app = new Hono()
  .basePath('/api')
  .use(requestId)
  .use(logRequest)
  .route('/health', health)
  .route('/auth', auth)

app.onError(onError)

export type AppType = typeof app
export default app