import { sql, type SQL } from "bun"
import { readdir } from "node:fs/promises"
import { join } from "node:path"

export { sql }
export type EXECUTOR = SQL

//@ts-ignore
const MIGRATIONS_DIR = join(import.meta.dir, "migrations")

export async function migrate() {
  await sql`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`

  const files = (await readdir(MIGRATIONS_DIR)).filter((f) => f.endsWith(".sql")).sort()

  for (const file of files) {
    const [done] = await sql`select 1 from schema_migrations where name = ${file}`
    if (done) continue

    const text = await Bun.file(join(MIGRATIONS_DIR, file)).text()
    await sql.begin(async (tx) => {
      await tx.unsafe(text)
      await tx`insert into schema_migrations (name) values (${file})`
    })
    console.log(`migrated ${file}`)
  }
}

export async function dropDB() {
  await sql.unsafe(`
    DROP SCHEMA public CASCADE;
    CREATE SCHEMA public;
  `)
}

export async function resetDB() {
  await dropDB()
  await migrate()
}