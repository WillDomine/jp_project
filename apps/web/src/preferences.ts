import { useSyncExternalStore } from 'react'

const FONTS = {
  gothic: '"Hiragino Kaku Gothic ProN", "Yu Gothic", Meiryo, sans-serif',
  mincho: '"Hiragino Mincho ProN", "Yu Mincho", serif',
}
const SIZES = { normal: '1.5rem', large: '2rem', 'x-large': '2.5rem' }

const DEFAULTS = {
  theme: 'system' as 'light' | 'dark' | 'system',
  textSize: 'normal' as keyof typeof SIZES,
  jpFont: 'gothic' as keyof typeof FONTS,
  dailyGoal: '20 cards',
  furigana: true,
  romaji: true,
  autoplay: false,
  avatars: {} as Record<string, string>, // keyed by user id
}
export type Prefs = typeof DEFAULTS

const KEY = 'hajime-prefs'
const media = window.matchMedia('(prefers-color-scheme: dark)')
const listeners = new Set<() => void>()

function load(): Prefs {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
  } catch {
    return DEFAULTS
  }
}
let prefs = load()

function apply() {
  const root = document.documentElement
  const dark = prefs.theme === 'dark' || (prefs.theme === 'system' && media.matches)
  root.classList.toggle('dark', dark)
  root.style.colorScheme = dark ? 'dark' : 'light'
  root.style.setProperty('--jp-font', FONTS[prefs.jpFont])
  root.style.setProperty('--jp-size', SIZES[prefs.textSize])
}
apply() // runs once when the app loads
media.addEventListener('change', apply)

export function setPrefs(patch: Partial<Prefs>) {
  const next = { ...prefs, ...patch }
  localStorage.setItem(KEY, JSON.stringify(next))
  prefs = next
  apply()
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const usePrefs = () => useSyncExternalStore(subscribe, () => prefs)