import { useState } from 'react'
import { CATEGORIES, KANA_CHAR_MAP, KANA_DATA, ROW_ORDER } from './kanaData'
import type { KanaCategory, KanaScript } from './kanaTypes'

const CHART_COLS: Record<KanaCategory, number> = { main: 5, dakuten: 5, combination: 3 }

const BLURBS: Record<KanaCategory, string> = {
  main: 'The 46 core characters. は is "wa" and へ is "e" when used as particles; を is pronounced "o".',
  dakuten: 'Add ゛ (dakuten) or ゜ (handakuten) to change the consonant.',
  combination: 'An i-column kana plus a small ゃ, ゅ or ょ blends into one syllable.',
}

// Rows with fewer than five sounds sit in these columns (や ゆ よ and わ を keep their
// traditional gaps); every other short row starts at the left.
const SLOTS: Record<string, number[]> = { ya: [0, 2, 4], wa: [0, 4] }

// The chart shows how ぢ / づ are actually pronounced
const CHART_ROMAJI: Record<string, string> = { di: 'ji', du: 'zu' }

// One flat list of kana ids (null = empty cell) per category, laid out row by row.
function chartCells(category: KanaCategory): (string | null)[] {
  const cols = CHART_COLS[category]
  return KANA_DATA.filter((entry) => entry.category === category).flatMap((entry) => {
    const ids = ROW_ORDER[entry.id]
    const slots = SLOTS[entry.id] ?? ids.map((_, i) => i)
    const row: (string | null)[] = Array(cols).fill(null)
    ids.forEach((id, i) => {
      row[slots[i]] = id
    })
    return row
  })
}

// Browser text-to-speech. Quality depends on the Japanese voices the device has installed.
function speak(text: string) {
  if (!('speechSynthesis' in window)) return
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = 'ja-JP'
  utterance.rate = 0.8
  window.speechSynthesis.cancel()
  window.speechSynthesis.speak(utterance)
}

function KanaChart({ script }: { script: KanaScript }) {
  const [hide, setHide] = useState(false)
  const [revealed, setRevealed] = useState<Set<string>>(new Set())

  const toggleHide = (value: boolean) => {
    setHide(value)
    setRevealed(new Set())
  }

  return (
    <>
      <label className="kn-check">
        <input type="checkbox" checked={hide} onChange={(e) => toggleHide(e.target.checked)} />
        Hide romaji (tap a character to reveal it)
      </label>

      {CATEGORIES.map((cat) => {
        const cols = CHART_COLS[cat.key]
        return (
          <section key={cat.key} className="kn-group">
            <h2>{cat.label}</h2>
            <p>{BLURBS[cat.key]}</p>
            <div
              className="kn-grid"
              data-cols={cols}
              style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
            >
              {chartCells(cat.key).map((id, i) => {
                if (!id) return <span key={i} aria-hidden="true" />
                const meta = KANA_CHAR_MAP[id]
                const kana = meta[script]
                const romaji = CHART_ROMAJI[id] ?? meta.romaji
                const key = `${script}:${id}`
                const hidden = hide && !revealed.has(key)
                return (
                  <button
                    key={key}
                    type="button"
                    className="kn-tile"
                    aria-label={hidden ? kana : `${kana}, ${romaji}`}
                    onClick={() => {
                      speak(kana)
                      if (hide) setRevealed((r) => new Set(r).add(key))
                    }}
                  >
                    <span className="kn-kana">{kana}</span>
                    <span className={`kn-rom${hidden ? ' is-hidden' : ''}`}>{romaji}</span>
                  </button>
                )
              })}
            </div>
          </section>
        )
      })}
    </>
  )
}

export default KanaChart
