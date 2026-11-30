export const hashPassword = (pw: string) => Bun.password.hash(pw)

export async function verifyPassword(pw: string, hash: string) {
  if (!pw || !hash) return false
  return Bun.password.verify(pw, hash)
}

//@ts-ignore
export const DUMMY_HASH = await Bun.password.hash('dummy-password')