import { Login, Register, UpdateCredentials, UpdateUser, userSchema } from '@jp_project/shared'
import type z from 'zod'
import * as userRepo from './user.repo'
import { startSession, endSession, clearSessions } from '../session/session.service'
import { hashPassword, verifyPassword, DUMMY_HASH } from '../../lib/password'
import { sql } from '../../db'
import { isUniqueViolation } from '../../lib/db-errors'
import { deleteObject, publicUrl, putObject } from '../../s3'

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
      last_name: last_name ?? null,
    })
    return { kind: 'ok' as const, session: await startSession(toUser(dbUser)) }
  } catch (err) {
    if (isUniqueViolation(err)) return { kind: 'conflict' as const }
    throw err
  }
}

export async function getUser(id: string) {
  const dbUser = await userRepo.findById(id)
  if (!dbUser) return null
  const avatar_url = dbUser.avatar_key ? publicUrl(dbUser.avatar_key) : null
  return { ...toUser(dbUser), avatar_url }
}

// A leftover file in the bucket is harmless, so a failed cleanup shouldn't fail the request
async function discardAvatar(key: string | null | undefined) {
  if (!key) return
  await deleteObject(key).catch((err) => console.error('could not delete avatar', key, err))
}

export async function setAvatar(id: string, image: Uint8Array) {
  const dbUser = await userRepo.findById(id)
  if (!dbUser) return null
  const key = `avatars/${crypto.randomUUID()}.jpg`
  await putObject(key, image, 'image/jpeg')
  await userRepo.setAvatarKey(id, key)
  await discardAvatar(dbUser.avatar_key)
  return publicUrl(key)
}

export async function removeAvatar(id: string) {
  const dbUser = await userRepo.findById(id)
  if (!dbUser) return
  await userRepo.setAvatarKey(id, null)
  await discardAvatar(dbUser.avatar_key)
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
export const signoutEverywhere = clearSessions

export async function deleteUser(id: string, password: string) {
  const dbUser = await userRepo.findById(id)
  const ok = await verifyPassword(password, dbUser?.password_hash ?? DUMMY_HASH)
  if (!dbUser || !ok) return false
  await userRepo.removeById(id)
  await discardAvatar(dbUser.avatar_key)
  return true
}

export async function updateCredentials(id: string, input: UpdateCredentials) {
  const dbUser = await userRepo.findById(id)
  const ok = await verifyPassword(input.current_password, dbUser?.password_hash ?? DUMMY_HASH)
  if (!dbUser || !ok) return { kind: 'bad_password' as const }

  const fields: { email?: string; password_hash?: string } = {}
  if (input.email !== undefined) fields.email = input.email
  if (input.new_password !== undefined) fields.password_hash = await hashPassword(input.new_password)

  try {
    return await sql.begin(async (tx) => {
      const updated = await userRepo.updateCredentialsById(id, fields, tx)
      if (!updated) return { kind: 'not_found' as const }
      await clearSessions(id, tx)
      const session = await startSession(toUser(updated), tx)
      return { kind: 'ok' as const, session }
    })
  } catch (err) {
    if (isUniqueViolation(err)) return { kind: 'conflict' as const }
    throw err
  }
}

export async function confirmPassword(id: string, password: string): Promise<boolean> {
  const dbUser = await userRepo.findById(id)
  const ok = await verifyPassword(password, dbUser?.password_hash ?? DUMMY_HASH)
  return !!dbUser && ok
}
