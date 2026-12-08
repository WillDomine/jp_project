import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { InferResponseType } from 'hono/client'
import { client } from './client'

// The user type comes straight from the API's GET /api/auth/me response.
export type User = InferResponseType<typeof client.api.auth.me.$get, 200>

type AuthState =
  | { status: 'loading'; user: null }
  | { status: 'unauthenticated'; user: null }
  | { status: 'authenticated'; user: User }

type AuthContextValue = AuthState & {
  /** Re-check the session cookie with the server. Call after sign-in or sign-up. */
  refresh: () => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

const toState = (user: User | null): AuthState =>
  user
    ? { status: 'authenticated', user }
    : { status: 'unauthenticated', user: null }

// Ask the server who we are. The session lives in an HttpOnly cookie, so the
// browser can't read it directly. Any failure (401, server down) means signed out.
async function fetchUser(): Promise<User | null> {
  try {
    const res = await client.api.auth.me.$get()
    return res.ok ? await res.json() : null
  } catch {
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading', user: null })

  const refresh = useCallback(async () => {
    setState(toState(await fetchUser()))
  }, [])

  const signOut = useCallback(async () => {
    try {
      await client.api.auth.signout.$delete()
    } finally {
      setState(toState(null))
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    void fetchUser().then((user) => {
      if (!cancelled) setState(toState(user))
    })
    return () => {
      cancelled = true
    }
  }, [])

  const value = useMemo(
    () => ({ ...state, refresh, signOut }),
    [state, refresh, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// oxlint-disable-next-line react/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}