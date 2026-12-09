import './Settings.css'
import AppHeader from '@/components/AppHeader'

function Settings() {
  return (
    <div className="min-h-svh">
      <AppHeader />
      <main className="settings">
        <h1>Settings</h1>
        <p>Manage your account.</p>
      </main>
    </div>
  )
}

export default Settings