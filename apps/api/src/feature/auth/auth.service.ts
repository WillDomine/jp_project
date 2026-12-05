import { Login, Register, UpdateUser, userSchema } from '@jp_project/shared'
import type z from 'zod'
import * as userRepo from './user.repo'
import { startSession, endSession } from '../session/session.service'
import { hashPassword, verifyPassword, DUMMY_HASH } from '../../lib/password'
 

const toUser = (u: userRepo.DBUser) => userSchema.parse(u)  // strips password_hash

export async function login({ email, password }: Login) {
  const dbUser = await userRepo.findByEmail(email)
  const ok = await verifyPassword(password, dbUser?.password_hash ?? DUMMY_HASH)
  if (!dbUser || !ok) return null
  return startSession(toUser(dbUser))
}

export async function register({ username, email, password, first_name, last_name }: Register) {
  if ((await userRepo.findByEmail(email)) || (await userRepo.findByUsername(username))) {
    return { kind: 'conflict' as const }
  }
  try {
    const dbUser = await userRepo.insert({
      id: Bun.randomUUIDv7(),
      email,
      username,
      password_hash: await hashPassword(password),
      first_name: first_name ?? null,
      last_name: last_name ?? null
    })
    return { kind: 'ok' as const, session: await startSession(toUser(dbUser)) }
  } catch (err) {
    if (isUniqueViolation(err)) return { kind: 'conflict' as const }
    throw err
  }
}

export async function getUser(id: string) {
  const dbUser = await userRepo.findById(id)
  return dbUser ? toUser(dbUser) : null
}

export async function updateProfile(id: string, input: UpdateUser) {
  try {
    const updated = await userRepo.updateById(id, input)
    return updated ? { kind: 'ok' as const, user: toUser(updated) } : { kind: 'not_found' as const }
  } catch (err) {
    if (isUniqueViolation(err)) return { kind: 'conflict' as const }
    throw err
  }
}

export const signout = endSession

export async function deleteUser(id: string, password: string) {
  const dbUser = await userRepo.findById(id)
  const ok = await verifyPassword(password, dbUser?.password_hash ?? DUMMY_HASH)
  if (!dbUser || !ok) return false
  await userRepo.removeById(id)
  return true
}

function isUniqueViolation(err: unknown) {
  // Postgres SQLSTATE 23505. Check which field your Bun version puts it on (errno vs code).
  return (err as any)?.errno === '23505' || (err as any)?.code === '23505'
}