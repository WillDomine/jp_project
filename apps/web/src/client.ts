import type { AppType } from "../../api/src/app"
import { hc } from 'hono/client'

//Examples: https://hono.dev/docs/concepts/stacks

export const client = hc<AppType>('/')
