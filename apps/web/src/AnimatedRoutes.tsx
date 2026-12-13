import { useState } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router'
import SignIn from './SignIn.tsx'
import Home from './Home.tsx'
import Settings from './Settings.tsx'
import Pathways from './Pathways.tsx'
import Kana from './Kana.tsx'
import Flashcards from './Flashcards.tsx'
import AdminPathways from './AdminPathways.tsx'
import { GuestRoute, ProtectedRoute } from './RouteGuards.tsx'

function AnimatedRoutes() {
  const location = useLocation()
  const [shownLocation, setShownLocation] = useState(location) // the page on screen
  const leaving = location.pathname !== shownLocation.pathname

  return (
    <div
      className={leaving ? 'page-fade-out' : 'page-fade-in'}
      onAnimationEnd={(e) => {
        // ignore animations from elements inside the page
        if (leaving && e.target === e.currentTarget) setShownLocation(location)
      }}
    >
      <Routes location={shownLocation}>
        <Route element={<ProtectedRoute />}>
          <Route path="/" element={<Navigate to="/home" replace />} />
          <Route path="/home" element={<Home />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/pathways" element={<Pathways />} />
          <Route path="/kana" element={<Kana />} />
          <Route path="/flashcards" element={<Flashcards />} />
          <Route path="/admin/pathways" element={<AdminPathways />} />
        </Route>

        <Route element={<GuestRoute />}>
          <Route path="/signin" element={<SignIn />} />
        </Route>
      </Routes>
    </div>
  )
}

export default AnimatedRoutes