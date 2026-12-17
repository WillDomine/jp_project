import { useState, type ChangeEvent, type ComponentProps, type ReactNode, type SyntheticEvent } from 'react'
import './Settings.css'
import { useAuth } from '@/AuthContext'
import { client } from '@/client'
import AppHeader from '@/components/AppHeader'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { setPrefs, usePrefs, type Prefs } from '@/preferences'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="mt-4">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">{children}</CardContent>
    </Card>
  )
}

function TextField({ label, ...props }: ComponentProps<typeof Input> & { label: string }) {
  return (
    <Label className="flex-col items-stretch gap-1.5">
      {label}
      <Input {...props} />
    </Label>
  )
}

function Choice({ label, value, options, onChange }: {
  label: string
  value: string
  options: string[]
  onChange: (value: string) => void
}) {
  return (
    <label className="flex items-center justify-between gap-4 capitalize">
      {label}
      <select
        className="rounded-lg border bg-background px-2 py-1 capitalize"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map((option) => (
          <option key={option} value={option}>{option}</option>
        ))}
      </select>
    </label>
  )
}

function Toggle({ label, name }: { label: string; name: 'furigana' | 'romaji' | 'autoplay' }) {
  const prefs = usePrefs()
  return (
    <label className="flex items-center justify-between gap-4">
      {label}
      <input
        type="checkbox"
        className="size-4"
        checked={prefs[name]}
        onChange={(e) => setPrefs({ [name]: e.target.checked })}
      />
    </label>
  )
}

// A form that sends one API request and shows the result
function ApiForm({ button, send, reset, destructive, children }: {
  button: string
  send: (data: Record<string, string>) => Promise<{ ok: boolean; status: number } | null>
  reset?: boolean
  destructive?: boolean
  children: ReactNode
}) {
  const { refresh } = useAuth()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    setMessage('')
    setBusy(true)
    try {
      const res = await send(Object.fromEntries(new FormData(form)) as Record<string, string>)
      if (!res) return
      if (res.ok) {
        if (reset) form.reset()
        setMessage('Saved.')
      } else if (res.status === 401) setMessage('Incorrect password or expired session.')
      else if (res.status === 409) setMessage('That email or username is already taken.')
      else if (res.status === 429) setMessage('Too many attempts. Try again later.')
      else setMessage('Something went wrong. Check your details.')
      await refresh() // updates the user, or redirects if signed out
    } catch {
      setMessage('Could not reach the server.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      {children}
      <Button type="submit" disabled={busy} variant={destructive ? 'destructive' : 'default'} className="self-start">
        {button}
      </Button>
      <div role="status" className="text-sm text-muted-foreground">{message}</div>
    </form>
  )
}

// Crop to a square and shrink so it fits in localStorage
async function shrinkImage(file: File) {
  const image = await createImageBitmap(file)
  const side = Math.min(image.width, image.height)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  canvas
    .getContext('2d')!
    .drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 256, 256)
    return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No image'))), 'image/jpeg', 0.85),
  )
}

function Settings() {
  const { user, signOut, refresh } = useAuth()
  const prefs = usePrefs()
  const [avatarError, setAvatarError] = useState('')

  if (!user) return null
  const avatar = user.avatar_url ?? undefined

    async function handleAvatar(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // lets the same file be picked again
    if (!file) return
    setAvatarError('')
    try {
      const image = new File([await shrinkImage(file)], 'avatar.jpg', { type: 'image/jpeg' })
      const res = await client.api.auth.me.avatar.$put({ form: { file: image } })
      if (!res.ok) throw new Error('Upload failed')
      await refresh()
    } catch {
      setAvatarError('Could not upload that image. Try a JPG or PNG.')
    }
  }

  async function removeAvatar() {
    await client.api.auth.me.avatar.$delete()
    await refresh()
  }

  async function signOutEverywhere() {
    await client.api.auth.sessions.$delete()
    await refresh()
  }

  return (
    <div className="min-h-svh">
      <AppHeader />
      <main className="settings">
        <h1>Settings</h1>

        <Section title="Profile picture">
          <Avatar className="size-20">
            <AvatarImage src={avatar} alt="Your profile picture" />
            <AvatarFallback>{user.username[0].toUpperCase()}</AvatarFallback>
          </Avatar>
          <Input type="file" accept="image/*" aria-label="Upload picture" onChange={handleAvatar} />
          {avatar && (
            <Button variant="outline" className="self-start" onClick={removeAvatar}>Remove picture</Button>
          )}
          {avatarError && <div className="text-sm text-destructive">{avatarError}</div>}
        </Section>

        <Section title="Appearance">
          <Choice label="Theme" value={prefs.theme} options={['light', 'dark', 'system']}
            onChange={(v) => setPrefs({ theme: v as Prefs['theme'] })} />
          <Choice label="Japanese text size" value={prefs.textSize} options={['normal', 'large', 'x-large']}
            onChange={(v) => setPrefs({ textSize: v as Prefs['textSize'] })} />
          <Choice label="Japanese font" value={prefs.jpFont} options={['gothic', 'mincho']}
            onChange={(v) => setPrefs({ jpFont: v as Prefs['jpFont'] })} />
        </Section>

        <Section title="Learning">
          <Choice label="Daily goal" value={prefs.dailyGoal} options={['10 cards', '20 cards', '40 cards', '10 minutes']}
            onChange={(dailyGoal) => setPrefs({ dailyGoal })} />
          <Toggle label="Show furigana" name="furigana" />
          <Toggle label="Show romaji" name="romaji" />
          <Toggle label="Autoplay audio" name="autoplay" />
          <div lang="ja" className="rounded-lg bg-muted p-4 text-center"
            style={{ fontFamily: 'var(--jp-font)', fontSize: 'var(--jp-size)' }}>
            <ruby>日本語{prefs.furigana && <rt>にほんご</rt>}</ruby>
            {prefs.romaji && <div className="text-sm text-muted-foreground">nihongo</div>}
          </div>
        </Section>

        <Section title="Your details">
          <ApiForm button="Save profile"
            send={({ first_name, last_name, username }) =>
              client.api.auth.me.$patch({ json: { first_name, last_name, username } })}>
            <TextField label="First name" name="first_name" defaultValue={user.first_name ?? ''} required />
            <TextField label="Last name" name="last_name" defaultValue={user.last_name ?? ''} required />
            <TextField label="Username" name="username" defaultValue={user.username} required />
          </ApiForm>
        </Section>

        <Section title="Email and password">
          <ApiForm button="Update sign-in details" reset
            send={async ({ email, new_password, current_password }) => {
              if (!email && !new_password) return null
              return client.api.auth.credentials.$patch({
                json: { current_password, email: email || undefined, new_password: new_password || undefined },
              })
            }}>
            <TextField label="New email (optional)" name="email" type="email" />
            <TextField label="New password (optional)" name="new_password" type="password" minLength={8} autoComplete="new-password" />
            <TextField label="Current password" name="current_password" type="password" required autoComplete="current-password" />
          </ApiForm>
        </Section>

        <Section title="Sessions">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => void signOut()}>Sign out</Button>
            <Button variant="outline" onClick={() => void signOutEverywhere()}>Sign out of all devices</Button>
          </div>
        </Section>

        <Section title="Danger zone">
          <ApiForm button="Delete account" destructive
            send={async ({ password }) =>
              window.confirm('Permanently delete your account?')
                ? client.api.auth.me.$delete({ json: { password } })
                : null}>
            <TextField label="Password" name="password" type="password" required />
          </ApiForm>
        </Section>
      </main>
    </div>
  )
}

export default Settings