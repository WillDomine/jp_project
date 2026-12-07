import { useState, type SyntheticEvent } from 'react'
import { useNavigate } from 'react-router'
import type { SessionResponse } from '@jp_project/shared'
import { client } from './client'
import './SignIn.css'

type Mode = 'signin' | 'signup'

function SignIn() {
  const navigate = useNavigate()
  const [mode, setMode] = useState<Mode>('signin')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const isSignUp = mode === 'signup'

  function switchMode() {
    setMode(isSignUp ? 'signin' : 'signup')
    setError(null)
  }

  async function handleSubmit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      const res = isSignUp
        ? await client.api.auth.register.$post({
            json: {
              username,
              email,
              password,
              first_name: firstName.trim(),
              last_name: lastName.trim(),
            },
          })
        : await client.api.auth.login.$post({ json: { email, password } })

      if (res.ok) {
        const session = (await res.json()) as SessionResponse
        localStorage.setItem('session_id', session.session_id)
        localStorage.setItem('session_expires_at', session.expires_at)
        navigate('/')
        return
      }

      const status: number = res.status
      if (status === 401) setError('Incorrect email or password.')
      else if (status === 409) setError('That email or username is already taken.')
      else if (status === 429) setError('Too many attempts. Please wait a bit and try again.')
      else if (status === 400) setError('Please check your details and try again.')
      else setError('Something went wrong. Please try again.')
    } catch {
      setError('Could not reach the server. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <header className="auth-header">
        <span className="auth-logo">Hajime!</span>
      </header>

      <main className="auth-card">
        <h1>{isSignUp ? 'Create your account' : 'Sign in'}</h1>

        <p className="auth-switch">
          {isSignUp ? 'Already have an account? ' : 'Need a Hajime! account? '}
          <button type="button" className="auth-link" onClick={switchMode}>
            {isSignUp ? 'Sign in' : 'Create an account'}
          </button>
        </p>

        <form onSubmit={handleSubmit}>
          {isSignUp && (
            <>
              <div className="auth-field">
                <label htmlFor="firstName">First name</label>
                <input
                  id="firstName"
                  type="text"
                  autoComplete="given-name"
                  maxLength={64}
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                />
              </div>

              <div className="auth-field">
                <label htmlFor="lastName">Last name</label>
                <input
                  id="lastName"
                  type="text"
                  autoComplete="family-name"
                  maxLength={64}
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                />
              </div>

              <div className="auth-field">
                <label htmlFor="username">Username</label>
                <input
                  id="username"
                  name="handle"
                  type="text"
                  autoComplete="nickname"
                  minLength={3}
                  maxLength={32}
                  pattern="[A-Za-z0-9_]+"
                  title="Letters, numbers, and underscores only"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </div>
            </>
          )}

          <div className="auth-field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="auth-field">
            <div className="auth-label-row">
              <label htmlFor="password">Password</label>
              <button
                type="button"
                className="auth-link"
                onClick={() => setShowPassword((s) => !s)}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete={isSignUp ? 'new-password' : 'current-password'}
              minLength={isSignUp ? 8 : undefined}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {isSignUp && <p className="auth-hint">At least 8 characters.</p>}
          </div>

          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="auth-button" disabled={loading}>
            {loading ? 'Please wait…' : isSignUp ? 'Create account' : 'Sign in'}
          </button>
        </form>
      </main>
    </div>
  )
}

export default SignIn
