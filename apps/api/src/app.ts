import { Hono } from 'hono'
import { health } from './routes/health'
import { auth } from './routes/auth'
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