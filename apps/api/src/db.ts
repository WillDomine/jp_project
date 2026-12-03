import { sql } from "bun"

export { sql }

export async function dropDB() {
  await sql.begin(async (tx) => {
    await tx`DROP TABLE IF EXISTS sessions`
    await tx`DROP TABLE IF EXISTS users`
    await tx`DROP TABLE IF EXISTS rate_limits`
  })
}

export async function initDB() {
  await sql.begin(async (tx) => {
    await tx`
      CREATE TABLE IF NOT EXISTS users (
        id VARCHAR(255) PRIMARY KEY,
        email VARCHAR(255) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        username VARCHAR(255) NOT NULL UNIQUE,
        first_name VARCHAR(255),
        last_name VARCHAR(255)
      );
    `

    await tx`
      CREATE TABLE IF NOT EXISTS sessions (
        id VARCHAR(255) PRIMARY KEY,
        user_id VARCHAR(255) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at TIMESTAMPTZ NOT NULL
      );
    `
    await tx`
      CREATE TABLE IF NOT EXISTS rate_limits (
        key TEXT NOT NULL,
        window_start TIMESTAMPTZ NOT NULL,
        count INT NOT NULL,
        PRIMARY KEY (key, window_start)
      );
    `
    
    await tx`
      CREATE INDEX IF NOT EXISTS sessions_expires_at_idx
      ON sessions (expires_at);
    `
  })
}

export async function resetDB() {
  await dropDB()
  await initDB()
}