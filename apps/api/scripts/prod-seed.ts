import { seedDev } from '../src/dev-seed'
import { sql } from '../src/db'

await seedDev()
await sql.close()