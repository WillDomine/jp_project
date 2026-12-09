import './Home.css'
import AppHeader from '@/components/AppHeader'

function Home() {
  return (
    <div className="min-h-svh">
      <AppHeader />
      <main className="home">
        <h1>Home</h1>
        <p>Welcome to Hajime!</p>
      </main>
    </div>
  )
}

export default Home