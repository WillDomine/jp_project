import { Hono } from 'hono'
import { health } from './feature/health/health.routes'
import { auth } from './feature/auth/auth.routes'
import { logRequest } from './middleware/log'
import { requestId } from './middleware/request-id'
import { onError } from './middleware/error'
import { pathwayAdmin } from './feature/pathway-admin/pathway-admin.routes'
import { pathway } from './feature/pathway/pathway.routes'
import { flashcards } from './feature/flashcards/flashcards.routes'

const app = new Hono()
  .basePath('/api')
  .use(requestId)
  .use(logRequest)
  .route('/health', health)
  .route('/auth', auth)
  .route('/admin/pathway', pathwayAdmin)
  .route('/pathway', pathway)
  .route('/flashcards', flashcards)

app.onError(onError)

export type AppType = typeof app
export default app