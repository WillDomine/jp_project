import { Menu } from 'lucide-react'
import { useAuth } from '@/AuthContext'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { usePrefs } from '@/preferences'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { NAV_LINKS } from '@/navLinks'
import { Link, useNavigate } from 'react-router'

function AppHeader() {
  const { user } = useAuth()
  const { avatars } = usePrefs()
  const navigate = useNavigate()

  // First + last initial, falling back to the username
  const initials = (
    (user?.first_name?.[0] ?? '') + (user?.last_name?.[0] ?? '') ||
    user?.username?.[0] ||
    '?'
  ).toUpperCase()

  return (
    <header className="flex h-16 items-center justify-between border-b px-4 md:grid md:grid-cols-[1fr_auto_1fr] md:px-6">
      <Link to="/home" className="justify-self-start font-serif text-2xl font-bold tracking-tight">
        Hajimete!
      </Link>

      {/* Desktop links */}
      <nav className="hidden items-center gap-1 md:flex">
        {NAV_LINKS.map(({ label, to }) => (
          <Button key={label} type="button" variant="ghost" onClick={() => to && navigate(to)}>
            {label}
          </Button>
        ))}
      </nav>

      <div className="flex items-center gap-2 justify-self-end">
        {/* Phone menu */}
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open menu" />
            }
          >
            <Menu />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            {NAV_LINKS.map(({ label, to }) => (
              <DropdownMenuItem key={label} onClick={() => to && navigate(to)}>
                {label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Will open settings once that page exists */}
        <button
          type="button"
          onClick={() => navigate('/settings')}
          aria-label="Settings"
          className="cursor-pointer rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <Avatar>
            <AvatarImage src={user ? avatars[user.id] : undefined} />
            <AvatarFallback>{initials}</AvatarFallback>
          </Avatar>
        </button>
      </div>
    </header>
  )
}

export default AppHeader