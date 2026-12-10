import AppHeader from '@/components/AppHeader'
import { NAV_LINKS } from '@/navLinks'

function Home() {
  return (
    <div className="min-h-svh">
      <AppHeader />
      <main className="mx-auto max-w-4xl p-6">
        <h1 className="text-3xl font-semibold">Home</h1>
        <p className="mt-1 text-muted-foreground">Welcome to Hajime!</p>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {NAV_LINKS.map(({ label, description }) => (
            <button
              key={label}
              type="button"
              className="flex min-h-44 cursor-pointer flex-col justify-end gap-2 rounded-xl border bg-card p-6 text-left outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className="text-xl font-semibold">{label}</span>
              <span className="text-muted-foreground">{description}</span>
            </button>
          ))}
        </div>
      </main>
    </div>
  )
}

export default Home