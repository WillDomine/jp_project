import { UpdateUser, userSchema } from '@jp_project/shared'
import z from 'zod'
import { EXECUTOR, sql } from '../../db'


const dbUserSchema = userSchema.extend({
  password_hash: z.string().min(3),
  avatar_key: z.string().nullish(),
})

export type DBUser = z.infer<typeof dbUserSchema>

const parse = (row: unknown) => (row ? dbUserSchema.parse(row) : null)

const userColumns = ['id', 'email', 'username', 'password_hash', 'first_name', 'last_name', 'role'] as const

export async function findByEmail(email: string) {
  const [row] = await sql`
    select * from users where email = ${email}`
  return parse(row)
}

export async function findByUsername(username: string) {
  const [row] = await sql`
    select * from users where username = ${username}`
  return parse(row)
}

export async function findById(id: string) {
  const [row] = await sql`
    select * from users where id = ${id}`
  return parse(row)
}

export async function insert(u: Omit<DBUser, 'role'> & { role?: DBUser['role'] }) {
  const role = u.role ?? 'user'
  await sql`
    insert into users (id, email, username, password_hash, first_name, last_name, role)
    values (${u.id}, ${u.email}, ${u.username}, ${u.password_hash}, ${u.first_name}, ${u.last_name}, ${role})`
  return { ...u, role }
}

export async function updateById(id: string, fields: UpdateUser) {
  const defined = Object.fromEntries(
    Object.entries(fields).filter(([, v]) => v !== undefined),
  )
  const [row] = await sql`
    update users set ${sql(defined)}
    where id = ${id}
    returning *`
  return parse(row)
}

export async function setAvatarKey(id: string, key: string | null) {
  await sql`update users set avatar_key = ${key} where id = ${id}`
}

export async function removeById(id: string) {
  await sql`
    delete from users where id = ${id}
  `
}

export async function updateCredentialsById(
  id: string,
  fields: { email?: string; password_hash?: string },
  db: EXECUTOR = sql,
) {
  const [row] = await db`
    update users set ${db(fields)}
    where id = ${id}
    returning *`
  return parse(row)
}