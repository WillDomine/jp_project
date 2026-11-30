import { sql } from "bun"

export { sql }

export async function initDB() {
  await sql`
    CREATE TABLE IF NOT EXISTS users (
      id VARCHAR(255) PRIMARY KEY,
      email VARCHAR(255) NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      username VARCHAR(255) NOT NULL
    )
  `

  await sql`
    CREATE TABLE IF NOT EXISTS sessions (
      id VARCHAR(255) PRIMARY KEY,
      user_id VARCHAR(255) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TIMESTAMPTZ NOT NULL
    )
  `
}

export async function dropDB() {
  await sql`DROP TABLE IF EXISTS sessions`
  await sql`DROP TABLE IF EXISTS users`
}