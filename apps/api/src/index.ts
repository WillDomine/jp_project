import { Hono } from 'hono'
import { zValidator } from "@hono/zod-validator"
import { loginSchema } from '@jp_project/shared'
import { createSession, sessionToSessionResponse } from './session'

const app = new Hono()
  .basePath("/api")

app.get(
  "/login", zValidator("json", loginSchema), (c) => {
    return c.json(sessionToSessionResponse(createSession({id:Bun.randomUUIDv7(), email:"willdomine@gmail.com", username:"spec_domino"})),200)
  }
)

export type AppType = typeof app
export default {port:3000, fetch: app.fetch}