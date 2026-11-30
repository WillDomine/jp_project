import { Hono } from 'hono'
import { zValidator } from "@hono/zod-validator"
import { loginSchema, registerSchema } from '@jp_project/shared'
import { cleanSessions, createSession, deleteSession, insertSession, sessionResponse, sessionToSessionResponse } from './session'
import { dropDB, initDB } from './db'
import { dbUserToUser, fetchUserByEmail, fetchUserByUsername, insertUser, verifyPassword } from './login'

const app = new Hono()
  .basePath("/api")

app.get("/health", (c) => {
  return c.json({status:"healthy"}, 200)
})

app.post(
  "/login", zValidator("json", loginSchema), async (c) => {
    const { email, password } = c.req.valid("json")
    const db_user = await fetchUserByEmail(email)
    if (!db_user || !(await verifyPassword(password, db_user.password_hash))) {
      return c.json({ error: "Invalid Credentials" }, 401)
    }
    const session = createSession(dbUserToUser(db_user))
    await insertSession(session)
    return c.json(sessionToSessionResponse(session),200)
  }
)

app.post(
  "/register",
  zValidator("json", registerSchema),
  async (c) => {
    const { username, email, password } = c.req.valid("json")
    if (await fetchUserByEmail(email) || await fetchUserByUsername(username)) {
      return c.json({error:"Already exists"}, 409)
    }
    const password_hash = await Bun.password.hash(password)
    const db_user = await insertUser({ email: email, username: username, id: Bun.randomUUIDv7(), password_hash: password_hash })
    const session = createSession(dbUserToUser(db_user))
    await insertSession(session)
    return c.json(sessionToSessionResponse(session),200)
  }
)

app.delete(
  "/signout",
  zValidator("json", sessionResponse),
  async (c) => {
    const { session_id } = c.req.valid("json")
    await deleteSession(session_id)
    return c.json(200)
  }
)

Bun.cron(
  '0 * * * *', async () => {
    cleanSessions()
  }
)

//@ts-ignore
await dropDB();
//@ts-ignore
await initDB();

export type AppType = typeof app
export default {port:3000, fetch: app.fetch}