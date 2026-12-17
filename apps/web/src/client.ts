import type { AppType } from "../../api/src/app"
import { hc } from 'hono/client'

//Examples: https://hono.dev/docs/concepts/stacks
// Libraries
// Tanstack Query for Server State
// Zustand for Client State
// Zod is used for validation throughout the app and backend already use in frontend too -> shared folder.

export const client = hc<AppType>(
  window.location.origin,
  { init: { credentials: 'include' } },
)