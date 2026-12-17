import { useState, type SyntheticEvent } from 'react'
import { useNavigate } from 'react-router'
import { client } from './client'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ui/input-group'
import { useAuth } from './AuthContext.tsx'

type Mode = 'signin' | 'signup'

function SignIn() {
  const navigate = useNavigate()
  const { refresh } = useAuth()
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
        await refresh()
        navigate('/home', { replace: true })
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
    <div className="flex min-h-svh flex-col items-center bg-muted/40 text-left">
      <header className="self-stretch px-7 py-5 text-center">
        <span className="font-serif text-3xl font-bold tracking-tight">Hajimete!</span>
      </header>

      <main className="flex w-full justify-center px-4 pt-6 pb-16">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="font-serif text-3xl tracking-tight">
              {isSignUp ? 'Create your account' : 'Sign in'}
            </CardTitle>
            <CardDescription>
              {isSignUp ? 'Already have an account? ' : 'Need a Hajimete! account? '}
              <Button
                type="button"
                variant="link"
                className="h-auto p-0"
                onClick={switchMode}
              >
                {isSignUp ? 'Sign in' : 'Create an account'}
              </Button>
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit}>
              <FieldGroup>
                {isSignUp && (
                  <>
                    <Field>
                      <FieldLabel htmlFor="firstName">First name</FieldLabel>
                      <InputGroup>
                        <InputGroupInput
                          id="firstName"
                          type="text"
                          autoComplete="given-name"
                          maxLength={64}
                          required
                          value={firstName}
                          onChange={(e) => setFirstName(e.target.value)}
                        />
                      </InputGroup>
                    </Field>

                    <Field>
                      <FieldLabel htmlFor="lastName">Last name</FieldLabel>
                      <InputGroup>
                        <InputGroupInput
                          id="lastName"
                          type="text"
                          autoComplete="family-name"
                          maxLength={64}
                          required
                          value={lastName}
                          onChange={(e) => setLastName(e.target.value)}
                        />
                      </InputGroup>
                    </Field>

                    <Field>
                      <FieldLabel htmlFor="username">Username</FieldLabel>
                      <InputGroup>
                        <InputGroupInput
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
                      </InputGroup>
                      <FieldDescription>
                        Letters, numbers, and underscores only.
                      </FieldDescription>
                    </Field>
                  </>
                )}

                <Field>
                  <FieldLabel htmlFor="email">Email</FieldLabel>
                  <InputGroup>
                    <InputGroupInput
                      id="email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </InputGroup>
                </Field>

                <Field>
                  <FieldLabel htmlFor="password">Password</FieldLabel>
                  <InputGroup>
                    <InputGroupInput
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={isSignUp ? 'new-password' : 'current-password'}
                      minLength={isSignUp ? 8 : undefined}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <InputGroupAddon align="inline-end">
                      <InputGroupButton
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                      >
                        {showPassword ? 'Hide' : 'Show'}
                      </InputGroupButton>
                    </InputGroupAddon>
                  </InputGroup>
                  {isSignUp && <FieldDescription>At least 8 characters.</FieldDescription>}
                </Field>

                {error && (
                  <Alert variant="destructive" role="alert">
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}

                <Button type="submit" size="lg" className="w-full" disabled={loading}>
                  {loading ? 'Please wait…' : isSignUp ? 'Create account' : 'Sign in'}
                </Button>
              </FieldGroup>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  )
}

export default SignIn
