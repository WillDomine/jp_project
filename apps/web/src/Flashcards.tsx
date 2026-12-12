import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import './Flashcards.css'
import { client } from '@/client'
import AppHeader from '@/components/AppHeader'
import { usePrefs } from '@/preferences'
import { useAuth } from '@/AuthContext'

const api = client.api.flashcards

type Card = { id: string; front: string; back: string }
type Deck = { id: string; title: string; description?: string | null; cards: Card[] }
type Summary = { id: string; title: string; card_count: number; owner?: string }
type Progress = Record<string, { level: number; due: number }>
type Store = { decks: Deck[]; progress: Progress } // everything you make or learn, kept in this browser
type View = { name: 'list' } | { name: 'deck' | 'study'; id: string; local: boolean }
type Tab = 'local' | 'mine' | 'public'

// This page only reads from the API. It never sends changes or progress.
async function get<T>(request: Promise<Pick<Response, 'ok' | 'json'>>): Promise<T> {
  const res = await request
  if (!res.ok) throw new Error('Couldn’t load from your account. Try again.')
  return (await res.json()) as T
}

// Time until the next review after reaching level 1 to 5
const DAY = 86_400_000
const WAIT = [DAY / 144, DAY, 3 * DAY, 7 * DAY, 21 * DAY]

function review(progress: Progress, id: string, correct: boolean): Progress {
  const old = progress[id] ?? { level: 0, due: 0 }
  // A right answer only counts once the word is due, so cramming can't fake mastery
  if (correct && old.due > Date.now()) return progress
  const level = correct ? Math.min(old.level + 1, 5) : Math.max(old.level - 2, 0)
  return { ...progress, [id]: { level, due: correct ? Date.now() + WAIT[level - 1] : Date.now() } }
}

// Card backs look like "たべる - to eat"
function split(back: string) {
  const [first, ...rest] = back.split(' - ')
  return rest.length ? { reading: first, meaning: rest.join(' - ') } : { reading: '', meaning: back }
}
const clean = (s: string) => s.trim().toLowerCase().replace(/^to /, '').replace(/[.!?。]/g, '')
const shuffle = <T,>(list: T[]) =>
  list.map((v) => [Math.random(), v] as const).sort((a, b) => a[0] - b[0]).map(([, v]) => v)
const isDue = (p?: { due: number }) => !p || p.due <= Date.now()

function speak(text: string) {
  if (!('speechSynthesis' in window)) return
  const u = new SpeechSynthesisUtterance(text)
  u.lang = 'ja-JP'
  speechSynthesis.cancel()
  speechSynthesis.speak(u)
}

function Meter({ level }: { level: number }) {
  return (
    <span className="fc-meter" role="img" aria-label={`Level ${level} of 5`}>
      {[1, 2, 3, 4, 5].map((n) => <i key={n} data-on={n <= level} />)}
    </span>
  )
}

// Needs two clicks, so nothing is deleted by accident
function Delete({ onDelete, label = 'Delete' }: { onDelete: () => void; label?: string }) {
  const [armed, setArmed] = useState(false)
  return (
    <button type="button" className="fc-link fc-danger" onBlur={() => setArmed(false)}
      onClick={() => (armed ? onDelete() : setArmed(true))}>
      {armed ? 'Click again to delete' : label}
    </button>
  )
}

/* ---------- Deck lists ---------- */

const TABS: Record<Tab, string> = { local: 'My decks', mine: 'Account decks', public: 'Public decks' }

function DeckList({ tab, setTab, local, open, create, fail }: {
  tab: Tab; setTab: (t: Tab) => void; local: Deck[]; open: (id: string, local: boolean) => void
  create: (title: string) => void; fail: (e: Error) => void
}) {
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const [remote, setRemote] = useState<Summary[] | null>(null)
  const [total, setTotal] = useState(0)

  useEffect(() => {
    if (tab === 'local') return
    let stale = false
    setRemote(null)
    const timer = setTimeout(async () => {
      try {
        if (tab === 'mine') {
          const mine = await get<Summary[]>(api.decks.$get())
          if (!stale) setRemote(mine)
        } else {
          const res = await get<{ items: Summary[]; total: number }>(
            api.public.$get({ query: { q, page: String(page), limit: '20' } }),
          )
          if (!stale) {
            setRemote(res.items)
            setTotal(res.total)
          }
        }
      } catch (e) {
        if (!stale) {
          setRemote([])
          fail(e as Error)
        }
      }
    }, 250)
    return () => {
      stale = true
      clearTimeout(timer)
    }
  }, [tab, q, page, fail])

  const decks: Summary[] | null =
    tab === 'local' ? local.map((d) => ({ id: d.id, title: d.title, card_count: d.cards.length })) : remote

  return (
    <>
      <h1>Flashcards</h1>
      <div className="fc-row">
        {(Object.keys(TABS) as Tab[]).map((t) => (
          <button key={t} type="button" className="fc-tab" aria-pressed={tab === t}
            onClick={() => { setRemote(null); setTab(t) }}>
            {TABS[t]}
          </button>
        ))}
      </div>

      {tab === 'local' && (
        <form className="fc-row" onSubmit={(e) => {
          e.preventDefault()
          const title = String(new FormData(e.currentTarget).get('title')).trim()
          if (title) create(title)
        }}>
          <input name="title" aria-label="New deck name" placeholder="New deck name" maxLength={255} />
          <button className="fc-btn">Create deck</button>
        </form>
      )}
      {tab === 'public' && (
        <input aria-label="Search public decks" placeholder="Search public decks" value={q}
          onChange={(e) => { setQ(e.target.value); setPage(1) }} />
      )}

      {!decks && <p>Loading…</p>}
      {decks?.length === 0 && <p>{tab === 'local' ? 'No decks yet. Name one above to start.' : 'No decks found.'}</p>}
      <ul className="fc-decks">
        {decks?.map((d) => (
          <li key={d.id}>
            <button type="button" onClick={() => open(d.id, tab === 'local')}>
              <strong>{d.title}</strong>
              <span>{d.card_count} words{d.owner ? ` by ${d.owner}` : ''}</span>
            </button>
          </li>
        ))}
      </ul>
      {tab === 'public' && total > 20 && (
        <div className="fc-row">
          <button type="button" className="fc-link" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
          <button type="button" className="fc-link" disabled={page * 20 >= total} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}
    </>
  )
}

/* ---------- One deck ---------- */

function CardRow({ card, level, owner, onSave, onDelete }: {
  card: Card; level: number; owner: boolean
  onSave: (front: string, back: string) => void; onDelete: () => void
}) {
  const [editing, setEditing] = useState(false)
  const [front, setFront] = useState(card.front)
  const [back, setBack] = useState(card.back)

  if (editing)
    return (
      <li>
        <form className="fc-row" onSubmit={(e) => { e.preventDefault(); onSave(front, back); setEditing(false) }}>
          <input aria-label="Word" value={front} onChange={(e) => setFront(e.target.value)} required maxLength={500} />
          <input aria-label="Reading and meaning" value={back} onChange={(e) => setBack(e.target.value)} required maxLength={500} />
          <button className="fc-btn">Save word</button>
        </form>
      </li>
    )

  return (
    <li>
      <span className="fc-jp">{card.front}</span>
      <span className="fc-back">{card.back}</span>
      <Meter level={level} />
      {owner && (
        <span className="fc-row">
          <button type="button" className="fc-link" onClick={() => setEditing(true)}>Edit</button>
          <Delete onDelete={onDelete} />
        </span>
      )}
    </li>
  )
}

function DeckView({ deck, local, progress, setCards, remove, study, back }: {
  deck: Deck; local: boolean; progress: Progress
  setCards: (cards: Card[]) => void; remove: () => void; study: () => void; back: () => void
}) {
  const [text, setText] = useState('')
  const [problem, setProblem] = useState('')
  const due = deck.cards.filter((c) => isDue(progress[c.id])).length
  const mastered = deck.cards.filter((c) => progress[c.id]?.level === 5).length

  function add(e: FormEvent) {
    e.preventDefault()
    const added = text.split('\n').filter((line) => line.trim()).map((line) => {
      const [front, ...rest] = line.split(/[|\t]/)
      return { id: crypto.randomUUID(), front: front.trim(), back: rest.join(' ').trim() }
    })
    if (!added.length || added.some((c) => !c.front || !c.back))
      return setProblem('Each line needs a word, then |, then its reading and meaning.')
    setProblem('')
    setText('')
    setCards([...deck.cards, ...added])
  }

  return (
    <>
      <button type="button" className="fc-link" onClick={back}>Back to decks</button>
      <h1>{deck.title}</h1>
      {deck.description && <p>{deck.description}</p>}
      <p>{mastered} of {deck.cards.length} mastered, {due} ready to review</p>

      <div className="fc-row">
        <button type="button" className="fc-btn" disabled={!due} onClick={study}>
          {due ? 'Study now' : 'Nothing due yet'}
        </button>
        {local && <Delete label="Delete deck" onDelete={remove} />}
      </div>

      <ul className="fc-cards">
        {deck.cards.map((c) => (
          <CardRow key={c.id} card={c} level={progress[c.id]?.level ?? 0} owner={local}
            onSave={(front, back) => setCards(deck.cards.map((x) => (x.id === c.id ? { ...x, front, back } : x)))}
            onDelete={() => setCards(deck.cards.filter((x) => x.id !== c.id))} />
        ))}
      </ul>

      {local && (
        <form onSubmit={add} className="fc-add">
          <label htmlFor="fc-bulk">Add words, one per line</label>
          <textarea id="fc-bulk" rows={4} value={text} onChange={(e) => setText(e.target.value)}
            placeholder="食べる | たべる - to eat" />
          {problem && <p className="fc-error" role="alert">{problem}</p>}
          <button className="fc-btn">Add words</button>
        </form>
      )}
    </>
  )
}

/* ---------- Study ---------- */

function Study({ deck, progress, onReview, done }: {
  deck: Deck; progress: Progress; onReview: (id: string, correct: boolean) => void; done: () => void
}) {
  const { dailyGoal, autoplay, furigana } = usePrefs()
  const [queue, setQueue] = useState(() =>
    shuffle(deck.cards.filter((c) => isDue(progress[c.id])))
      .slice(0, parseInt(dailyGoal) || 20)
      .map((card) => ({ card, retry: false })),
  )
  const [turn, setTurn] = useState(0)
  const [typed, setTyped] = useState('')
  const [result, setResult] = useState<boolean | null>(null)
  const [pending, setPending] = useState<boolean | null>(null) // answer waiting for result

  const current = queue[turn]
  // Wrong choices come from the same deck
  const options = useMemo(() => {
    if (!current) return []
    const answer = split(current.card.back).meaning
    const others = [...new Set(deck.cards.map((c) => split(c.back).meaning))].filter((m) => m !== answer)
    return shuffle([answer, ...shuffle(others).slice(0, 3)])
  }, [current, deck])

  if (!current)
    return (
      <>
        <h1>Session complete</h1>
        <p>You reviewed {queue.filter((i) => !i.retry).length} words. They come back when it’s time to recall them again.</p>
        <button type="button" className="fc-btn" onClick={done}>Back to deck</button>
      </>
    )

  const { card, retry } = current
  const { reading, meaning } = split(card.back)
  const level = progress[card.id]?.level ?? 0
  // Levels 0-1 choose the meaning, 2-3 type it, 4 and up type the Japanese
  const mode = level >= 4 ? 'produce' : level >= 2 || options.length < 2 ? 'type' : 'choose'

  function answer(value: string) {
    const accepted = mode === 'produce' ? [card.front, reading] : [meaning, ...meaning.split(/[,;]/)]
    setResult(accepted.some((a) => a && clean(a) === clean(value)))
    if (autoplay) speak(reading || card.front)
  }

  // Recorded on Continue, so "I was right" can fix a typo first
  function next(correct: boolean) {
    if (!retry) onReview(card.id, correct)
    if (!correct) setQueue((q) => [...q, { card, retry: true }])
    setTurn(turn + 1)
    setTyped('')
    setResult(null)
  }

  return (
    <>
      <div className="fc-row fc-between">
        <button type="button" className="fc-link" onClick={done}>End session</button>
        <span>{queue.length - turn} left</span>
      </div>

            <div
        key={turn}
        className={pending === null ? 'fc-card' : 'fc-card fc-leaving'}
        data-result={result === null ? undefined : result}
        onAnimationEnd={(e) => {
          if (pending === null || e.target !== e.currentTarget) return
          next(pending)
          setPending(null)
        }}
      >
        <Meter level={level} />
                <p className={mode === 'produce' ? 'fc-prompt' : 'fc-prompt fc-jp'}>
          {mode === 'produce' ? (
            meaning
          ) : furigana && reading && reading !== card.front && result === null ? (
            <ruby>{card.front}<rt>{reading}</rt></ruby>
          ) : (
            card.front
          )}
        </p>
        {result !== null && (
          <div aria-live="polite">
            <p className="fc-jp">{card.front} {reading && `(${reading})`}</p>
            <p>{meaning}</p>
            <button type="button" className="fc-link" onClick={() => speak(reading || card.front)}>Hear it</button>
          </div>
        )}
      </div>

      {result !== null ? (
        <div className="fc-row fc-center">
          <button type="button" className="fc-btn" autoFocus onClick={() => setPending(result)}>Continue</button>
          {!result && mode !== 'choose' && (
            <button type="button" className="fc-link" onClick={() => setPending(true)}>I was right</button>
          )}
        </div>
      ) : mode === 'choose' ? (
        <div key={turn} className="fc-options">
          {options.map((o) => <button key={o} type="button" onClick={() => answer(o)}>{o}</button>)}
        </div>
      ) : (
        <form className="fc-row" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) answer(typed) }}>
          <input key={turn} autoFocus value={typed} onChange={(e) => setTyped(e.target.value)}
            lang={mode === 'produce' ? 'ja' : 'en'} autoComplete="off"
            aria-label="Your answer" placeholder={mode === 'produce' ? 'Type it in Japanese' : 'Type the meaning'} />
          <button className="fc-btn">Check</button>
          <button type="button" className="fc-link" onClick={() => setResult(false)}>I don’t know</button>
        </form>
      )}
    </>
  )
}

/* ---------- Page ---------- */

function Flashcards() {
  const { user } = useAuth()
  const key = `hajime-flashcards:${user?.id}`
  const [store, setStore] = useState<Store>(() => {
    try {
      return { decks: [], progress: {}, ...JSON.parse(localStorage.getItem(key) ?? '{}') }
    } catch {
      return { decks: [], progress: {} }
    }
  })
  const [tab, setTab] = useState<Tab>('local')
  const [view, setView] = useState<View>({ name: 'list' })
  const [remote, setRemote] = useState<Deck | null>(null)
  const [error, setError] = useState('')
  const fail = useCallback((e: Error) => setError(e.message), [])

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(store))
    } catch {
      setError('This browser couldn’t save your changes. Its storage may be full or blocked.')
    }
  }, [key, store])

  function open(id: string, local: boolean) {
    setError('')
    setRemote(null)
    setView({ name: 'deck', id, local })
    if (!local) get<Deck>(api.decks[':id'].$get({ param: { id } })).then(setRemote).catch(fail)
  }
  const back = () => { setError(''); setView({ name: 'list' }) }

  function create(title: string) {
    const deck = { id: crypto.randomUUID(), title, cards: [] }
    setStore((s) => ({ ...s, decks: [deck, ...s.decks] }))
    open(deck.id, true)
  }

  const deck =
    view.name === 'list' ? null
    : view.local ? store.decks.find((d) => d.id === view.id)
    : remote?.id === view.id ? remote : null

  return (
    <div className="fc">
      <AppHeader />
      <main className="fc-main">
        {error && <p className="fc-error" role="alert">{error}</p>}
        {view.name === 'list' ? (
          <DeckList tab={tab} setTab={(t) => { setError(''); setTab(t) }} local={store.decks}
            open={open} create={create} fail={fail} />
        ) : !deck ? (
          <>
            {!error && <p>Loading…</p>}
            <button type="button" className="fc-link" onClick={back}>Back to decks</button>
          </>
        ) : view.name === 'study' ? (
          <Study deck={deck} progress={store.progress} done={() => setView({ ...view, name: 'deck' })}
            onReview={(id, correct) => setStore((s) => ({ ...s, progress: review(s.progress, id, correct) }))} />
        ) : (
          <DeckView key={deck.id} deck={deck} local={view.local} progress={store.progress} back={back}
            study={() => setView({ ...view, name: 'study' })}
            setCards={(cards) => setStore((s) => ({ ...s, decks: s.decks.map((d) => (d.id === deck.id ? { ...d, cards } : d)) }))}
            remove={() => { setStore((s) => ({ ...s, decks: s.decks.filter((d) => d.id !== deck.id) })); back() }} />
        )}
      </main>
    </div>
  )
}

export default Flashcards
