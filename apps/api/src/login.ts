import { User, userSchema } from "@jp_project/shared";
import { sql } from "./db";
import z from "zod";

const dbUserSchema = userSchema.extend({
  password_hash: z.string().min(3)
})

export type DBUser = z.infer<typeof dbUserSchema>

export async function fetchUserByEmail(email: string): Promise<DBUser | null> {
  const [user] = await sql`
    select id, email, username, password_hash from users
    where email = ${email}
  `
  return user ? dbUserSchema.parse(user) : null
}

export async function fetchUserByUsername(username: string): Promise<DBUser | null> {
  const [user] = await sql`
    select id, email, username, password_hash from users
    where username = ${username}
  `
  return user ? dbUserSchema.parse(user) : null
}

export async function insertUser(db_user: DBUser) {
  await sql`insert into users values (${db_user.id},${db_user.email}, ${db_user.password_hash}, ${db_user.username})`
  return db_user
}

export async function verifyPassword(password: string, password_hash: string): Promise<boolean> {
  if (!password || !password_hash) return false
  return await Bun.password.verify(password, password_hash)
}

export function dbUserToUser(user: DBUser): User {
  return userSchema.parse({id: user.id, username:user.username, email:user.email})
}