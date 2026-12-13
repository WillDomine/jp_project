import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import { BookOpen, Check, Lock, RotateCcw, Sparkles, Star, Trophy, X } from 'lucide-react'
import './Pathways.css'
import { client } from '@/client'
import AppHeader from '@/components/AppHeader'
import { usePrefs } from '@/preferences'
import { useAuth } from '@/AuthContext'
import { Link } from 'react-router'

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

// The API returns raw SQL rows, so the typed client can't infer their shape.
// These mirror the response shapes in routes/API.md.
type CurriculumSummary = {
  id: string
  slug: string
  title: string
  description: string | null
  level: string | null
  color: string | null
  status: string
  position: number
}
type LessonSummary = {
  id: string
  slug: string
  title: string
  unit_title: string | null
  goal: string | null
  position: number
  completed: boolean
}
type LessonItem = {
  id: string
  position: number
  type: 'word' | 'sentence'
  text: string
  reading: string
  meaning: string
  notes: string | null
}
type CurriculumList = CurriculumSummary[]
type CurriculumDetail = CurriculumSummary & { lessons: LessonSummary[] }
type LessonDetail = LessonSummary & { curriculum_id: string; items: LessonItem[] }

type Token = { id: string; text: string; romaji?: string }
type Base = { key: string; retry?: boolean }
type Question =
  | (Base & {
      kind: 'meaning' | 'reading'
      item: LessonItem
      options: string[]
      answer: string
    })
  | (Base & { kind: 'pairs'; items: LessonItem[]; right: LessonItem[] })
  | (Base & { kind: 'build'; item: LessonItem; target: Token[]; bank: Token[] })

type Status = 'answering' | 'correct' | 'wrong'
type Draft = { ready: boolean; correct: boolean }

type Stop =
  | { kind: 'lesson'; lesson: LessonSummary }
  | { kind: 'soon'; id: string; label: string }
  | { kind: 'trophy'; id: string; label: string }

type Unit = {
  key: string
  title: string
  subtitle: string
  soon: boolean
  start: number // index into the winding pattern so the path flows between units
  stops: Stop[]
}

/* ------------------------------------------------------------------ */
/* Layout constants for the winding path                               */
/* ------------------------------------------------------------------ */

const ROW = 132
const NODE = 76
const TOP = 44
const TRAIL_W = 300
const AMP = 74
const WIND = [0, 0.6, 1, 0.6, 0, -0.6, -1, -0.6]

const COMING_SOON_STOPS = 3

const PRAISE = ['Nice!', 'Sugoi!', 'Great job!', 'Yatta!', 'Perfect!', 'Subarashii!']
const OOPS = ['Not quite', 'Almost!', 'Ganbatte!', 'Close one']

/* ------------------------------------------------------------------ */
/* Exercise generation (the API only sends items, so we build these)   */
/* ------------------------------------------------------------------ */

function shuffle<T>(list: T[]): T[] {
  const copy = [...list]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

const cycle = (list: string[], i: number) => list[i % list.length]

/* ---------- Romaji (Hepburn) ---------- */

const MONO: Record<string, string> = {}
for (const entry of (
  'あa いi うu えe おo かka きki くku けke こko がga ぎgi ぐgu げge ごgo ' +
  'さsa しshi すsu せse そso ざza じji ずzu ぜze ぞzo たta ちchi つtsu てte とto ' +
  'だda ぢji づzu でde どdo なna にni ぬnu ねne のno はha ひhi ふfu へhe ほho ' +
  'ばba びbi ぶbu べbe ぼbo ぱpa ぴpi ぷpu ぺpe ぽpo まma みmi むmu めme もmo ' +
  'やya ゆyu よyo らra りri るru れre ろro わwa ゐi ゑe をo んn ぁa ぃi ぅu ぇe ぉo ゔvu'
).split(' ')) {
  MONO[entry[0]] = entry.slice(1)
}

const DIGRAPH: Record<string, string> = {}
for (const entry of (
  'きゃkya きゅkyu きょkyo しゃsha しゅshu しょsho ちゃcha ちゅchu ちょcho ' +
  'にゃnya にゅnyu にょnyo ひゃhya ひゅhyu ひょhyo みゃmya みゅmyu みょmyo ' +
  'りゃrya りゅryu りょryo ぎゃgya ぎゅgyu ぎょgyo じゃja じゅju じょjo ' +
  'ぢゃja ぢゅju ぢょjo びゃbya びゅbyu びょbyo ぴゃpya ぴゅpyu ぴょpyo ' +
  'しぇshe じぇje ちぇche ふぁfa ふぃfi ふぇfe ふぉfo てぃti でぃdi ' +
  'うぃwi うぇwe うぉwo ゔぁva ゔぃvi ゔぇve ゔぉvo'
).split(' ')) {
  DIGRAPH[entry.slice(0, 2)] = entry.slice(2)
}

const MACRON: Record<string, string> = { a: 'ā', i: 'ī', u: 'ū', e: 'ē', o: 'ō' }

// Words and endings where a は is read "wa" (particles are handled in tokenRomaji)
const SPECIAL_ROMAJI: Record<string, string> = {
  こんにちは: 'konnichiwa',
  こんばんは: 'konbanwa',
  ではありません: 'dewa arimasen',
  じゃありません: 'ja arimasen',
}

const isKana = (text: string) => /^[\u3040-\u30ff]+$/.test(text)

// Kana (hiragana or katakana) to romaji. Anything that isn't kana passes through.
function toRomaji(input: string): string {
  if (SPECIAL_ROMAJI[input]) return SPECIAL_ROMAJI[input]
  // katakana -> hiragana so one table covers both
  const kana = [...input]
    .map((ch) => {
      const code = ch.codePointAt(0) ?? 0
      return code >= 0x30a1 && code <= 0x30f6 ? String.fromCodePoint(code - 0x60) : ch
    })
    .join('')

  let out = ''
  let doubleNext = false
  for (let i = 0; i < kana.length; i++) {
    const ch = kana[i]
    if (ch === 'っ') {
      doubleNext = true
      continue
    }
    if (ch === 'ー') {
      const last = out.slice(-1)
      out = out.slice(0, -1) + (MACRON[last] ?? last)
      continue
    }
    let rom = DIGRAPH[kana.slice(i, i + 2)]
    if (rom) i += 1
    else rom = MONO[ch]
    if (rom === undefined) {
      out += ch
      doubleNext = false
      continue
    }
    if (ch === 'ん' && 'あいうえおやゆよ'.includes(kana[i + 1] ?? '-')) rom = "n'"
    if (doubleNext) {
      rom = rom.startsWith('ch') ? `t${rom}` : rom[0] + rom
      doubleNext = false
    }
    out += rom
  }
  return out
}

// Romaji for one chunk of a sentence (a vocab word, particle or ending)
function tokenRomaji(text: string, wordReading?: string): string | undefined {
  if (wordReading) return toRomaji(wordReading)
  if (text === 'は') return 'wa'
  if (text === 'へ') return 'e'
  return isKana(text) ? toRomaji(text) : undefined
}

// Particles and endings, so sentences split into natural chunks
const FUNCTION_WORDS = [
  'ではありません',
  'じゃありません',
  'ありません',
  'でした',
  'ました',
  'ません',
  'です',
  'ます',
  'から',
  'まで',
  'より',
  'は',
  'が',
  'を',
  'に',
  'で',
  'の',
  'も',
  'と',
  'か',
  'へ',
  'や',
  'ね',
  'よ',
]

// Greedy longest match against the lesson's vocab plus particles
function tokenize(sentence: string, vocab: string[]): string[] {
  const dictionary = [...new Set([...vocab, ...FUNCTION_WORDS])].sort(
    (a, b) => b.length - a.length,
  )
  const text = sentence.replace(/[。、！？!?.,\s]/g, '')
  const out: string[] = []
  let loose = ''
  let i = 0
  while (i < text.length) {
    const hit = dictionary.find((word) => text.startsWith(word, i))
    if (hit) {
      if (loose) out.push(loose)
      loose = ''
      out.push(hit)
      i += hit.length
    } else {
      loose += text[i]
      i += 1
    }
  }
  if (loose) out.push(loose)
  return out
}

function pickOptions(correct: string, primary: string[], fallback: string[]): string[] | null {
  const others = (list: string[]) => [...new Set(list)].filter((v) => v !== correct)
  let pool = others(primary)
  if (pool.length < 3) pool = [...pool, ...others(fallback).filter((v) => !pool.includes(v))]
  const picks = shuffle(pool).slice(0, 3)
  return picks.length ? shuffle([correct, ...picks]) : null
}

function buildDeck(items: LessonItem[]): Question[] {
  const words = items.filter((i) => i.type === 'word')
  const sentences = items.filter((i) => i.type === 'sentence')
  const vocab = words.map((w) => w.text)
  let n = 0
  const nextKey = () => `q${n++}`

  // Pick the meaning + Pick the reading
  const choices: Question[] = []
  for (const word of shuffle(words)) {
    const meanings = pickOptions(
      word.meaning,
      words.map((w) => w.meaning),
      sentences.map((s) => s.meaning),
    )
    if (meanings) {
      choices.push({
        key: nextKey(),
        kind: 'meaning',
        item: word,
        options: meanings,
        answer: word.meaning,
      })
    }
    // Kana-only words give the reading away, so skip those
    if (word.reading !== word.text) {
      const readings = pickOptions(
        word.reading,
        words.map((w) => w.reading),
        [],
      )
      if (readings) {
        choices.push({
          key: nextKey(),
          kind: 'reading',
          item: word,
          options: readings,
          answer: word.reading,
        })
      }
    }
  }
  const mixed = shuffle(choices)

  // Match pairs: groups of up to 5 words
  const pairs: Question[] = []
  const shuffledWords = shuffle(words)
  for (let i = 0; i < shuffledWords.length; i += 5) {
    const group = shuffledWords.slice(i, i + 5)
    if (group.length >= 2) {
      pairs.push({ key: nextKey(), kind: 'pairs', items: group, right: shuffle(group) })
    }
  }

  // Build the sentence
  const sentenceTokens = sentences.map((s) => tokenize(s.text, vocab))
  const everyToken = new Set(sentenceTokens.flat())
  const wordReadings = new Map(words.map((w) => [w.text, w.reading]))
  const builds: Question[] = []
  sentences.forEach((sentence, index) => {
    const tokens = sentenceTokens[index]
    if (tokens.length < 2 || tokens.length > 10) return
    const target = tokens.map((text, i) => ({
      id: `t${i}`,
      text,
      romaji: tokenRomaji(text, wordReadings.get(text)),
    }))
    const extras = shuffle([...everyToken].filter((t) => !tokens.includes(t)))
      .slice(0, 2)
      .map((text, i) => ({
        id: `x${i}`,
        text,
        romaji: tokenRomaji(text, wordReadings.get(text)),
      }))
    builds.push({
      key: nextKey(),
      kind: 'build',
      item: sentence,
      target,
      bank: shuffle([...target, ...extras]),
    })
  })

  const half = Math.ceil(mixed.length / 2)
  return [...mixed.slice(0, half), ...pairs, ...mixed.slice(half), ...shuffle(builds)]
}

/* ------------------------------------------------------------------ */
/* Small shared bits                                                    */
/* ------------------------------------------------------------------ */

function Jp({
  item,
  ruby,
  romaji = false,
}: {
  item: LessonItem
  ruby: boolean
  romaji?: boolean
}) {
  const showRuby = ruby && item.reading !== item.text
  return (
    <span className="pw-jp">
      {showRuby ? (
        <ruby>
          {item.text}
          <rt>{item.reading}</rt>
        </ruby>
      ) : (
        item.text
      )}
      {romaji && <span className="pw-romaji">{toRomaji(item.reading)}</span>}
    </span>
  )
}

function Kicker({ retry, children }: { retry?: boolean; children: string }) {
  return (
    <div className="pw-kicker-row">
      <span className="pw-kicker">{children}</span>
      {retry && (
        <span className="pw-retry">
          <RotateCcw /> Try again
        </span>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Exercise: pick the meaning / pick the reading                        */
/* ------------------------------------------------------------------ */

function ChoiceQuestion({
  q,
  status,
  furigana,
  onAnswer,
}: {
  q: Extract<Question, { kind: 'meaning' | 'reading' }>
  status: Status
  furigana: boolean
  onAnswer: (correct: boolean) => void
}) {
  const [picked, setPicked] = useState<string | null>(null)
  const { romaji } = usePrefs()
  const locked = status !== 'answering'

  // Picking an option is the answer: it checks straight away
  const choose = (option: string) => {
    if (locked) return
    setPicked(option)
    onAnswer(option === q.answer)
  }

  // 1-4 pick an option
  const latest = useRef(choose)
  useEffect(() => {
    latest.current = choose
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const i = Number(e.key) - 1
      if (Number.isInteger(i) && i >= 0 && i < q.options.length) latest.current(q.options[i])
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [q.options])

  return (
    <>
      <Kicker retry={q.retry}>{q.kind === 'meaning' ? 'New word' : 'Reading'}</Kicker>
      <h2 className="pw-title">
        {q.kind === 'meaning' ? 'What does this mean?' : 'How do you read this?'}
      </h2>
      <div className="pw-prompt">
        <span className="pw-jp-big">
          <Jp item={q.item} ruby={furigana && q.kind === 'meaning'} romaji={romaji && q.kind === 'meaning'} />
        </span>
      </div>
      <div className="pw-options">
        {q.options.map((option, i) => {
          const isPicked = picked === option
          const cls = [
            'pw-option',
            isPicked && !locked && 'is-picked',
            locked && option === q.answer && 'is-right',
            locked && isPicked && option !== q.answer && 'is-wrong',
          ]
            .filter(Boolean)
            .join(' ')
          return (
            <button
              key={option}
              type="button"
              className={cls}
              disabled={locked}
              onClick={() => choose(option)}
            >
              <span className="pw-key">{i + 1}</span>
              <span className={q.kind === 'reading' ? 'pw-jp' : undefined}>
                {option}
                {q.kind === 'reading' && romaji && (
                  <span className="pw-romaji">{toRomaji(option)}</span>
                )}
              </span>
            </button>
          )
        })}
      </div>
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Exercise: match pairs                                                */
/* ------------------------------------------------------------------ */

function PairsQuestion({
  q,
  status,
  furigana,
  onDraft,
  onAuto,
}: {
  q: Extract<Question, { kind: 'pairs' }>
  status: Status
  furigana: boolean
  onDraft: (draft: Draft) => void
  onAuto: (perfect: boolean) => void
}) {
  const [left, setLeft] = useState<string | null>(null)
  const [right, setRight] = useState<string | null>(null)
  const [matched, setMatched] = useState<string[]>([])
  const [wrong, setWrong] = useState<{ l: string; r: string } | null>(null)
  const [mistakes, setMistakes] = useState(0)
  const { romaji } = usePrefs()
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => {
    onDraft({ ready: false, correct: false })
  }, [onDraft])

  useEffect(() => () => window.clearTimeout(timer.current), [])

  function pick(side: 'l' | 'r', id: string) {
    if (wrong || status !== 'answering' || matched.includes(id)) return
    const current = side === 'l' ? left : right
    if (current === id) {
      // tap again to deselect
      if (side === 'l') setLeft(null)
      else setRight(null)
      return
    }
    const l = side === 'l' ? id : left
    const r = side === 'r' ? id : right
    if (side === 'l') setLeft(id)
    else setRight(id)
    if (!l || !r) return

    if (l === r) {
      const next = [...matched, l]
      setMatched(next)
      setLeft(null)
      setRight(null)
      if (next.length === q.items.length) onAuto(mistakes === 0)
    } else {
      setWrong({ l, r })
      setMistakes((m) => m + 1)
      timer.current = window.setTimeout(() => {
        setWrong(null)
        setLeft(null)
        setRight(null)
      }, 600)
    }
  }

  const tileClass = (side: 'l' | 'r', id: string) =>
    [
      'pw-tile',
      matched.includes(id) && 'is-matched',
      (side === 'l' ? left : right) === id && !wrong && 'is-picked',
      wrong && (side === 'l' ? wrong.l : wrong.r) === id && 'is-wrong',
    ]
      .filter(Boolean)
      .join(' ')

  return (
    <>
      <Kicker retry={q.retry}>Warm-up</Kicker>
      <h2 className="pw-title">Match the pairs</h2>
      <div className="pw-pairs">
        <div className="pw-pairs-col">
          {q.items.map((item) => (
            <button
              key={item.id}
              type="button"
              className={tileClass('l', item.id)}
              onClick={() => pick('l', item.id)}
            >
              <Jp item={item} ruby={furigana} romaji={romaji} />
            </button>
          ))}
        </div>
        <div className="pw-pairs-col">
          {q.right.map((item) => (
            <button
              key={item.id}
              type="button"
              className={tileClass('r', item.id)}
              onClick={() => pick('r', item.id)}
            >
              {item.meaning}
            </button>
          ))}
        </div>
      </div>
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Exercise: build the sentence                                         */
/* ------------------------------------------------------------------ */

function BuildQuestion({
  q,
  status,
  onDraft,
}: {
  q: Extract<Question, { kind: 'build' }>
  status: Status
  onDraft: (draft: Draft) => void
}) {
  const [placed, setPlaced] = useState<string[]>([])
  const locked = status !== 'answering'
  const byId = useMemo(() => new Map(q.bank.map((t) => [t.id, t])), [q.bank])
  const answer = q.target.map((t) => t.text).join('')
  const { romaji } = usePrefs()

  // Each chip shows its romaji underneath when that setting is on
  const label = (token: Token | undefined) => (
    <>
      {token?.text}
      {romaji && token?.romaji && <span className="pw-romaji">{token.romaji}</span>}
    </>
  )

  useEffect(() => {
    const built = placed.map((id) => byId.get(id)?.text ?? '').join('')
    onDraft({ ready: placed.length > 0, correct: built === answer })
  }, [placed, byId, answer, onDraft])

  const add = (id: string) => {
    if (!locked) setPlaced((p) => [...p, id])
  }
  const remove = (id: string) => {
    if (!locked) setPlaced((p) => p.filter((x) => x !== id))
  }

  return (
    <>
      <Kicker retry={q.retry}>Sentence</Kicker>
      <h2 className="pw-title">Build this sentence in Japanese</h2>
      <div className="pw-say">
        <span className="pw-say-bubble">{q.item.meaning}</span>
      </div>
      <div className="pw-answer" aria-label="Your sentence">
        {placed.map((id) => (
          <button key={id} type="button" className="pw-chip" disabled={locked} onClick={() => remove(id)}>
            {label(byId.get(id))}
          </button>
        ))}
      </div>
      <div className="pw-bank">
        {q.bank.map((token) => (
          <button
            key={token.id}
            type="button"
            className={`pw-chip${placed.includes(token.id) ? ' is-used' : ''}`}
            disabled={locked || placed.includes(token.id)}
            onClick={() => add(token.id)}
          >
            {label(token)}
          </button>
        ))}
      </div>
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Celebration screen                                                   */
/* ------------------------------------------------------------------ */

const CONFETTI_COLORS = [
  'var(--path-color)',
  'var(--pw-gold)',
  'var(--primary)',
  'oklch(0.75 0.15 20)',
  'oklch(0.78 0.12 200)',
]

function makeConfetti() {
  return Array.from({ length: 44 }, (_, i) => ({
    left: `${Math.random() * 100}%`,
    delay: `${Math.random() * 0.9}s`,
    duration: `${2.4 + Math.random() * 1.8}s`,
    sway: `${Math.round((Math.random() - 0.5) * 160)}px`,
    rot: `${Math.round(360 + Math.random() * 540)}deg`,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
  }))
}

function Celebration({
  lesson,
  accuracy,
  firstTry,
  total,
  saveError,
  onContinue,
  onRestart,
}: {
  lesson: LessonDetail
  accuracy: number
  firstTry: number
  total: number
  saveError: boolean
  onContinue: () => void
  onRestart: () => void
}) {
  const [pieces] = useState(makeConfetti)
  const rating = accuracy >= 90 ? 3 : accuracy >= 70 ? 2 : 1
  const words = lesson.items.filter((i) => i.type === 'word').length
  const line = [
    'Every lesson counts. You showed up!',
    'Solid work. Your Japanese is growing.',
    'Flawless! Time to show off a little.',
  ][rating - 1]

  return (
    <div className="pw-celebrate">
      <div className="pw-confetti" aria-hidden="true">
        {pieces.map((p, i) => (
          <i
            key={i}
            style={
              {
                left: p.left,
                '--delay': p.delay,
                '--dur': p.duration,
                '--sway': p.sway,
                '--rot': p.rot,
                '--c': p.color,
              } as CSSProperties
            }
          />
        ))}
      </div>

      <div className="pw-celebrate-body">
        <div className="pw-trophy">
          <Trophy />
        </div>
        <div className="pw-stars" aria-label={`${rating} out of 3 stars`}>
          {[1, 2, 3].map((n) => (
            <Star
              key={n}
              className={n <= rating ? 'is-on' : ''}
              style={{ '--i': n } as CSSProperties}
            />
          ))}
        </div>
        <h2>Lesson complete!</h2>
        <p className="pw-celebrate-sub">
          {lesson.title}. {line}
        </p>

        <div className="pw-stats">
          <div className="pw-stat">
            <span className="pw-stat-label">Accuracy</span>
            <strong>{accuracy}%</strong>
          </div>
          <div className="pw-stat">
            <span className="pw-stat-label">First try</span>
            <strong>
              {firstTry}/{total}
            </strong>
          </div>
          <div className="pw-stat">
            <span className="pw-stat-label">Words</span>
            <strong>{words}</strong>
          </div>
        </div>

        {saveError && (
          <p className="pw-save-error" role="alert">
            We couldn't save your progress. Check your connection and finish the lesson again.
          </p>
        )}
      </div>

      <div className="pw-foot is-correct">
        <div className="pw-foot-inner">
          <button type="button" className="pw-btn is-ghost" onClick={onRestart}>
            Practice again
          </button>
          <button type="button" className="pw-btn" onClick={onContinue}>
            Continue
          </button>
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Lesson session: runs the deck, then shows the celebration            */
/* ------------------------------------------------------------------ */

function Session({
  lesson,
  deck,
  onExit,
  onRestart,
  onFinished,
  practice,
}: {
  practice?: boolean
  lesson: LessonDetail
  deck: Question[]
  onExit: () => void
  onRestart: () => void
  onFinished: (lessonId: string) => void
}) {
  const { furigana, romaji } = usePrefs()
  const [queue, setQueue] = useState<Question[]>(deck)
  const [idx, setIdx] = useState(0)
  const [status, setStatus] = useState<Status>('answering')
  const [draft, setDraft] = useState<Draft>({ ready: false, correct: false })
  const [feedback, setFeedback] = useState('')
  const [firstTry, setFirstTry] = useState(0)
  const [done, setDone] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [saveError, setSaveError] = useState(false)

  const total = deck.length
  const q = queue[idx]
  const accuracy = total ? Math.round((firstTry / total) * 100) : 100

  // Save progress once the celebration shows (the endpoint is idempotent)
  useEffect(() => {
    if (!done || practice) return
    let cancelled = false
    client.api.pathway.lessons[':id'].complete
      .$post({ param: { id: lesson.id } })
      .then((res) => {
        if (cancelled) return
        if (res.ok) onFinished(lesson.id)
        else setSaveError(true)
      })
      .catch(() => {
        if (!cancelled) setSaveError(true)
      })
    return () => {
      cancelled = true
    }
  }, [done, practice, lesson.id, onFinished])

  const resolve = (correct: boolean, perfect = correct) => {
    setStatus(correct ? 'correct' : 'wrong')
    setFeedback(cycle(correct ? PRAISE : OOPS, idx))
    if (correct && perfect && !q.retry) setFirstTry((n) => n + 1)
    // Missed questions come back at the end of the lesson
    if (!correct) setQueue((prev) => [...prev, { ...q, key: `${q.key}r`, retry: true }])
  }

  const check = () => {
    if (status === 'answering' && draft.ready) resolve(draft.correct)
  }
  const auto = (perfect: boolean) => {
    if (status === 'answering') resolve(true, perfect)
  }
  const answer = (correct: boolean) => {
    if (status === 'answering') resolve(correct)
  }
  const next = () => {
    if (idx + 1 >= queue.length) {
      setDone(true)
      return
    }
    setIdx((i) => i + 1)
    setStatus('answering')
    setDraft({ ready: false, correct: false })
  }

  // Enter = Check / Continue, Escape = quit prompt
  const handler = (e: KeyboardEvent) => {
    if (done) return
    if (e.key === 'Escape') {
      setConfirming((c) => !c)
    } else if (e.key === 'Enter' && !confirming) {
      e.preventDefault()
      if (status === 'answering') check()
      else next()
    }
  }
  const latest = useRef(handler)
  useEffect(() => {
    latest.current = handler
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => latest.current(e)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (done) {
    return (
      <div className="pw-player is-finished">
        <Celebration
          lesson={lesson}
          accuracy={accuracy}
          firstTry={firstTry}
          total={total}
          saveError={saveError}
          onContinue={onExit}
          onRestart={onRestart}
        />
      </div>
    )
  }

  const progress = (idx + (status === 'answering' ? 0 : 1)) / queue.length
  const correctText =
    q.kind === 'build'
      ? q.target.map((t) => t.text).join('')
      : q.kind === 'pairs'
        ? ''
        : q.answer
  const correctRomaji = !romaji
    ? ''
    : q.kind === 'build'
      ? q.target
          .map((t) => t.romaji)
          .filter(Boolean)
          .join(' ')
      : q.kind === 'reading'
        ? toRomaji(q.answer)
        : ''

  return (
    <div className="pw-player" role="dialog" aria-modal="true" aria-label={lesson.title}>
      <div className="pw-player-top">
        <button
          type="button"
          className="pw-close"
          aria-label="Quit lesson"
          onClick={() => setConfirming(true)}
        >
          <X />
        </button>
        <div
          className="pw-bar"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
        >
          <i style={{ '--p': `${progress * 100}%` } as CSSProperties} />
        </div>
      </div>

      <div className="pw-player-body">
        <div className="pw-q" key={q.key}>
          {q.kind === 'pairs' ? (
            <PairsQuestion
              q={q}
              status={status}
              furigana={furigana}
              onDraft={setDraft}
              onAuto={auto}
            />
          ) : q.kind === 'build' ? (
            <BuildQuestion q={q} status={status} onDraft={setDraft} />
          ) : (
            <ChoiceQuestion q={q} status={status} furigana={furigana} onAnswer={answer} />
          )}
        </div>
      </div>

      <div className={`pw-foot is-${status}`}>
        <div className="pw-foot-inner">
          <div className="pw-feedback" aria-live="polite">
            {status !== 'answering' && (
              <>
                <span className="pw-feedback-icon">{status === 'correct' ? <Check /> : <X />}</span>
                <div>
                  <strong>{feedback}</strong>
                  {status === 'wrong' && correctText && (
                    <p>
                      Correct answer:{' '}
                      <span className={q.kind === 'meaning' ? undefined : 'pw-jp'}>
                        {correctText}
                      </span>
                      {correctRomaji && <span className="pw-feedback-romaji">{correctRomaji}</span>}
                    </p>
                  )}
                </div>
              </>
            )}
          </div>
          {/* Check only exists for build-the-sentence; every other type answers itself */}
          {(status !== 'answering' || q.kind === 'build') && (
            <button
              type="button"
              className="pw-btn"
              disabled={status === 'answering' && !draft.ready}
              onClick={status === 'answering' ? check : next}
            >
              {status === 'answering' ? 'Check' : 'Continue'}
            </button>
          )}
        </div>
      </div>

      {confirming && (
        <div className="pw-modal-backdrop" onClick={() => setConfirming(false)}>
          <div
            className="pw-modal"
            role="alertdialog"
            aria-labelledby="pw-quit-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="pw-quit-title">Leave this lesson?</h3>
            <p>You'll lose your progress in this round.</p>
            <button type="button" className="pw-btn" onClick={() => setConfirming(false)}>
              Keep going
            </button>
            <button type="button" className="pw-btn is-plain" onClick={onExit}>
              Quit
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Teaching step: meet the words, then the lesson goal, before the quiz */
/* ------------------------------------------------------------------ */

// Romaji for a whole sentence. Goes through tokenize/tokenRomaji (not toRomaji
// directly) so particles read right: は -> "wa", ではありません -> "dewa arimasen"
function sentenceRomaji(sentence: LessonItem, words: LessonItem[]): string {
  const readings = new Map(words.map((w) => [w.text, w.reading]))
  return tokenize(
    sentence.text,
    words.map((w) => w.text),
  )
    .map((t) => tokenRomaji(t, readings.get(t)) ?? t)
    .join(' ')
}

function Intro({
  lesson,
  onStart,
  onExit,
}: {
  lesson: LessonDetail
  onStart: () => void
  onExit: () => void
}) {
  const { romaji } = usePrefs()
  const words = useMemo(() => lesson.items.filter((i) => i.type === 'word'), [lesson.items])
  const sentences = useMemo(() => lesson.items.filter((i) => i.type === 'sentence'), [lesson.items])
  const steps = words.length + (lesson.goal ? 1 : 0) // one card per word, then the goal
  const [step, setStep] = useState(0)
  const last = step === steps - 1
  const word = words[step] // undefined once we reach the goal card
  const progress = ((step + 1) / steps) * 100

  const next = () => (last ? onStart() : setStep((s) => s + 1))
  const back = () => setStep((s) => Math.max(0, s - 1))

  // Enter / → next, ← back, Esc closes (nothing to lose yet, so no confirm)
  const handler = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === 'ArrowRight') {
      e.preventDefault()
      next()
    } else if (e.key === 'ArrowLeft') back()
    else if (e.key === 'Escape') onExit()
  }
  const latest = useRef(handler)
  useEffect(() => {
    latest.current = handler
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => latest.current(e)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="pw-player" role="dialog" aria-modal="true" aria-label={lesson.title}>
      <div className="pw-player-top">
        <button type="button" className="pw-close" aria-label="Close" onClick={onExit}>
          <X />
        </button>
        <div
          className="pw-bar"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress)}
        >
          <i style={{ '--p': `${progress}%` } as CSSProperties} />
        </div>
      </div>

      <div className="pw-player-body">
        <div className="pw-q" key={step}>
          {word ? (
            <>
              <Kicker>Meet the words</Kicker>
              <h2 className="pw-title">
                Word {step + 1} of {words.length}
              </h2>
              <div className="pw-prompt pw-learn">
                <span className="pw-jp-big">{word.text}</span>
                {word.reading !== word.text && (
                  <span className="pw-learn-reading">{word.reading}</span>
                )}
                <span className="pw-romaji pw-learn-romaji">{toRomaji(word.reading)}</span>
                <strong className="pw-learn-meaning">{word.meaning}</strong>
              </div>
              {word.notes && <p className="pw-learn-note">{word.notes}</p>}
            </>
          ) : (
            <>
              <Kicker>How it fits together</Kicker>
              <h2 className="pw-title">In this lesson</h2>
              <div className="pw-prompt">
                <p className="pw-learn-goal">{lesson.goal}</p>
              </div>
              <ul className="pw-examples">
                {sentences.map((s) => (
                  <li key={s.id}>
                    <span className="pw-jp">{s.text}</span>
                    {romaji && <span className="pw-romaji">{sentenceRomaji(s, words)}</span>}
                    <span>{s.meaning}</span>
                    {s.notes && <em>{s.notes}</em>}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>

      <div className="pw-foot">
        <div className="pw-foot-inner">
          {step > 0 ? (
            <button type="button" className="pw-btn is-ghost" onClick={back}>
              Back
            </button>
          ) : lesson.completed ? (
            <button type="button" className="pw-btn is-plain" onClick={onStart}>
              Skip
            </button>
          ) : (
            <span />
          )}
          <button type="button" className="pw-btn" onClick={next}>
            {last ? 'Start quiz' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Loads a lesson, then hands off to the session                        */
/* ------------------------------------------------------------------ */

export function LessonPlayer({
  lessonId,
  run,
  preview,
  onExit,
  onRestart,
  onFinished,
}: {
  lessonId: string
  run: number
  preview?: LessonDetail
  onExit: () => void
  onRestart: () => void
  onFinished: (lessonId: string) => void
}) {
  const [lesson, setLesson] = useState<LessonDetail | null>(preview ?? null)
  const [failed, setFailed] = useState(false)
  const [introDone, setIntroDone] = useState(false)

  useEffect(() => {
    if (preview) return
    let cancelled = false
    void (async () => {
      try {
        const res = await client.api.pathway.lessons[':id'].$get({ param: { id: lessonId } })
        if (!res.ok) throw new Error('bad status')
        const data = (await res.json()) as LessonDetail
        if (!cancelled) setLesson(data)
      } catch {
        if (!cancelled) setFailed(true)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [lessonId, preview])

  // run bumps when the learner taps "Practice again" so the deck reshuffles
  const deck = useMemo(() => (lesson ? buildDeck(lesson.items) : []), [lesson, run])

  // Lock page scroll behind the lesson
  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [])

  if (lesson && deck.length > 0) {
    const hasIntro = Boolean(lesson.goal) || lesson.items.some((i) => i.type === 'word')
    if (hasIntro && !introDone) {
      return <Intro lesson={lesson} onStart={() => setIntroDone(true)} onExit={onExit} />
    }
    return (
      <Session
        key={run}
        practice={Boolean(preview)}
        lesson={lesson}
        deck={deck}
        onExit={onExit}
        onRestart={onRestart}
        onFinished={onFinished}
      />
    )
  }

  const empty = lesson && deck.length === 0
  return (
    <div className="pw-player" role="dialog" aria-modal="true" aria-label="Loading lesson">
      <div className="pw-player-top">
        <button type="button" className="pw-close" aria-label="Close" onClick={onExit}>
          <X />
        </button>
      </div>
      <div className="pw-player-body">
        <div className="pw-state">
          {failed || empty ? (
            <>
              <h2 className="pw-title">
                {empty ? "This lesson isn't ready yet" : "Couldn't open this lesson"}
              </h2>
              <p>
                {empty
                  ? "There aren't enough items to make exercises from."
                  : 'Check your connection and try again.'}
              </p>
              <button type="button" className="pw-btn" onClick={onExit}>
                Back to path
              </button>
            </>
          ) : (
            <>
              <div className="pw-spinner" aria-hidden="true" />
              <p>Getting your lesson ready…</p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* The path                                                             */
/* ------------------------------------------------------------------ */

function Trail({
  unit,
  currentId,
  onOpen,
  onSoon,
}: {
  unit: Unit
  currentId: string | undefined
  onOpen: (lessonId: string) => void
  onSoon: () => void
}) {
  const points = unit.stops.map((_, i) => ({
    x: TRAIL_W / 2 + AMP * WIND[(unit.start + i) % WIND.length],
    y: TOP + i * ROW + NODE / 2,
  }))
  const height = TOP + unit.stops.length * ROW - 10

  return (
    <div className="pw-trail" style={{ height }}>
      <svg width={TRAIL_W} height={height} viewBox={`0 0 ${TRAIL_W} ${height}`} aria-hidden="true">
        {points.slice(1).map((to, i) => {
          const from = points[i]
          const mid = (from.y + to.y) / 2
          const stop = unit.stops[i]
          const isDone = stop.kind === 'lesson' && stop.lesson.completed
          return (
            <path
              key={i}
              className={`pw-seg${isDone ? ' is-done' : ''}`}
              d={`M ${from.x} ${from.y} C ${from.x} ${mid}, ${to.x} ${mid}, ${to.x} ${to.y}`}
            />
          )
        })}
      </svg>

      <ol>
        {unit.stops.map((stop, i) => {
          const { x } = points[i]
          const style = { left: x - 75, top: TOP + i * ROW } as CSSProperties

          if (stop.kind === 'lesson') {
            const { lesson } = stop
            const isCurrent = lesson.id === currentId
            const state = lesson.completed ? 'is-done' : isCurrent ? 'is-current' : 'is-open'
            return (
              <li key={lesson.id} className="pw-stop" style={style}>
                {isCurrent && <span className="pw-start">Start</span>}
                <button
                  type="button"
                  className={`pw-node ${state}`}
                  aria-label={`${lesson.title}${lesson.completed ? ' (completed)' : ''}`}
                  onClick={() => onOpen(lesson.id)}
                >
                  {lesson.completed ? <Check strokeWidth={3.5} /> : <BookOpen strokeWidth={2.5} />}
                </button>
                <span className="pw-label">{lesson.title}</span>
              </li>
            )
          }

          return (
            <li key={stop.id} className="pw-stop" style={style}>
              <button
                type="button"
                className="pw-node is-soon"
                aria-label={`${stop.label} (coming soon)`}
                onClick={onSoon}
              >
                {stop.kind === 'trophy' ? <Trophy strokeWidth={2.5} /> : <Lock strokeWidth={2.5} />}
              </button>
              <span className="pw-label">{stop.label}</span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

function Pathways() {
  const { user } = useAuth()
  const [curriculums, setCurriculums] = useState<CurriculumList | null>(null)
  const [slug, setSlug] = useState<string | null>(null)
  const [detail, setDetail] = useState<CurriculumDetail | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [playing, setPlaying] = useState<{ id: string; run: number } | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const toastTimer = useRef<number | undefined>(undefined)

  // 1. Which curriculums can this learner see?
  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        setFailed(false)
        const res = await client.api.pathway.curriculums.$get()
        if (!res.ok) throw new Error('bad status')
        const list = (await res.json()) as CurriculumList
        if (cancelled) return
        // The main path is the curriculums with a level; sort by position
        const leveled = list.filter((c) => c.level !== null)
        const shown = [...(leveled.length ? leveled : list)].sort((a, b) => a.position - b.position)
        setCurriculums(shown)
        setSlug((current) => current ?? shown[0]?.slug ?? null)
      } catch {
        if (!cancelled) setFailed(true)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [attempt])

  // 2. The lessons (and completion state) for the selected one
  useEffect(() => {
    if (!slug) return
    let cancelled = false
    void (async () => {
      try {
        const res = await client.api.pathway.curriculums[':slug'].$get({ param: { slug } })
        if (!res.ok) throw new Error('bad status')
        const data = (await res.json()) as CurriculumDetail
        if (!cancelled) setDetail(data)
      } catch {
        if (!cancelled) setFailed(true)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [slug, attempt])

  useEffect(() => () => window.clearTimeout(toastTimer.current), [])

  const showToast = useCallback((message: string) => {
    setToast(message)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 2400)
  }, [])

  const markDone = useCallback((lessonId: string) => {
    setDetail((d) =>
      d && {
        ...d,
        lessons: d.lessons.map((l) => (l.id === lessonId ? { ...l, completed: true } : l)),
      },
    )
  }, [])

  const ready = detail !== null && detail.slug === slug
  const lessons = useMemo(
    () => (ready ? [...detail.lessons].sort((a, b) => a.position - b.position) : []),
    [ready, detail],
  )
  const currentId = lessons.find((l) => !l.completed)?.id
  const doneCount = lessons.filter((l) => l.completed).length

  // Group lessons into units, then add the "coming soon" stretch
  const units = useMemo<Unit[]>(() => {
    if (!ready) return []
    const groups: { title: string | null; lessons: LessonSummary[] }[] = []
    for (const lesson of lessons) {
      const last = groups[groups.length - 1]
      if (last && last.title === lesson.unit_title) last.lessons.push(lesson)
      else groups.push({ title: lesson.unit_title, lessons: [lesson] })
    }

    let cursor = 0
    const result: Unit[] = groups.map((group, i) => {
      const [first, ...rest] = (group.title ?? 'Lessons').split(':')
      const named = rest.length > 0
      const unit: Unit = {
        key: `unit-${i}`,
        title: named ? rest.join(':').trim() : first.trim(),
        subtitle: named ? first.trim() : `Unit ${i + 1}`,
        soon: false,
        start: cursor,
        stops: group.lessons.map((lesson) => ({ kind: 'lesson', lesson })),
      }
      cursor += group.lessons.length
      return unit
    })

    const soonStops: Stop[] = [
      ...Array.from({ length: COMING_SOON_STOPS }, (_, i) => ({
        kind: 'soon' as const,
        id: `soon-${i}`,
        label: 'Coming soon',
      })),
      { kind: 'trophy' as const, id: 'finish', label: `${detail?.title ?? 'Path'} complete` },
    ]
    result.push({
      key: 'soon',
      title: 'More lessons on the way',
      subtitle: 'Up next',
      soon: true,
      start: cursor,
      stops: soonStops,
    })
    return result
  }, [ready, lessons, detail?.title])

  const color = detail?.color ?? 'var(--primary)'
  const percent = lessons.length ? Math.round((doneCount / lessons.length) * 100) : 0

  return (
    <div className="pw" style={{ '--path-color': color } as CSSProperties}>
      <AppHeader />

      <main className="pw-main">
        {user?.role === 'admin' && <Link to="/admin/pathways">Edit lessons</Link>}
        {curriculums && curriculums.length > 1 && (
          <div className="pw-levels" role="tablist" aria-label="Choose a level">
            {curriculums.map((c) => (
              <button
                key={c.id}
                type="button"
                role="tab"
                aria-selected={c.slug === slug}
                className={`pw-level${c.slug === slug ? ' is-active' : ''}`}
                onClick={() => setSlug(c.slug)}
              >
                {c.level ?? c.title}
              </button>
            ))}
          </div>
        )}

        {failed ? (
          <div className="pw-state">
            <h2 className="pw-title">Couldn't load your pathway</h2>
            <p>Check your connection and try again.</p>
            <button
              type="button"
              className="pw-btn"
              onClick={() => {
                setFailed(false)
                setAttempt((a) => a + 1)
              }}
            >
              Try again
            </button>
          </div>
        ) : !ready ? (
          <div className="pw-skeleton" aria-busy="true" aria-label="Loading pathway">
            <div className="pw-skel-hero" />
            <div className="pw-skel-node" style={{ marginLeft: 150 }} />
            <div className="pw-skel-node" style={{ marginLeft: 224 }} />
            <div className="pw-skel-node" style={{ marginLeft: 150 }} />
          </div>
        ) : (
          <>
            <section className="pw-hero">
              <span className="pw-kana" aria-hidden="true">
                <b style={{ top: '14%', right: '8%' }}>あ</b>
                <b style={{ top: '58%', right: '22%' }}>日</b>
                <b style={{ top: '10%', right: '34%' }}>ア</b>
                <b style={{ top: '62%', right: '4%' }}>本</b>
              </span>
              <div className="pw-hero-top">
                {detail.level && <span className="pw-badge">{detail.level}</span>}
                <Sparkles aria-hidden="true" />
              </div>
              <h1>{detail.title}</h1>
              {detail.description && <p>{detail.description}</p>}
              <div className="pw-progress">
                <div
                  className="pw-progress-track"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={percent}
                >
                  <i style={{ width: `${percent}%` }} />
                </div>
                <span>
                  {doneCount} / {lessons.length} lessons
                </span>
              </div>
            </section>

            {units.map((unit) => (
              <section key={unit.key} className={`pw-unit${unit.soon ? ' is-soon' : ''}`}>
                <header className="pw-unit-banner">
                  <div>
                    <span className="pw-unit-eyebrow">{unit.subtitle}</span>
                    <h2>{unit.title}</h2>
                  </div>
                  {unit.soon ? <Lock aria-hidden="true" /> : <BookOpen aria-hidden="true" />}
                </header>
                <Trail
                  unit={unit}
                  currentId={currentId}
                  onOpen={(id) => setPlaying({ id, run: 0 })}
                  onSoon={() => showToast('Coming soon! New lessons are on the way.')}
                />
              </section>
            ))}
          </>
        )}
      </main>

      {playing && (
        <LessonPlayer
          key={playing.id}
          lessonId={playing.id}
          run={playing.run}
          onExit={() => setPlaying(null)}
          onRestart={() => setPlaying((p) => p && { ...p, run: p.run + 1 })}
          onFinished={markDone}
        />
      )}

      {toast && (
        <div className="pw-toast" role="status">
          {toast}
        </div>
      )}
    </div>
  )
}

export default Pathways