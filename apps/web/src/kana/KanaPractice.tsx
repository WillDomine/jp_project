import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import type {
  KanaCategory,
  KanaEntry,
  PracticeType,
  QuizQuestion,
  QuizResultItem,
  ScriptType,
} from './kanaTypes'
import { CATEGORIES, KANA_ALT_SPELLINGS, KANA_DATA, TILE_SOUNDS } from './kanaData'
import { isRowAvailable } from './kanaImages'
import { buildQuizQuestions, displayRomaji, preloadQuestionImages } from './kanaQuiz'

export type Stage = 'setup' | 'quiz' | 'results'

// Hover tooltip listing the sounds a setup tile covers (e.g. "ka · ki · ku · ke · ko").
function TileSounds({ id }: { id: string }) {
  const sounds = TILE_SOUNDS[id]
  if (!sounds || sounds.length < 2) return null
  return (
    <span className="kn-tile-sounds" role="tooltip">
      {sounds.join(' · ')}
    </span>
  )
}

function joinList(items: string[]) {
  if (items.length <= 2) return items.join(' and ')
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`
}

// Describes what currently has practice images: the whole category name when
// every entry in it is available, otherwise just the individual rows.
function describeAvailable(scriptType: ScriptType) {
  const parts: string[] = []
  for (const cat of CATEGORIES) {
    const items = KANA_DATA.filter((entry) => entry.category === cat.key)
    const available = items.filter((entry) => isRowAvailable(scriptType, entry.id))
    if (available.length === 0) continue
    if (available.length === items.length) {
      parts.push(cat.label.toLowerCase())
    } else {
      parts.push(...available.map((entry) => entry.id))
    }
  }
  return joinList(parts)
}

// An image that falls back gracefully if the file isn't there (yet), so the
// quiz still works while the artwork is being moved to its final home.
function KanaImage({ src, alt, fallback }: { src: string; alt: string; fallback?: string }) {
  const [failed, setFailed] = useState(false)
  if (failed) {
    return fallback ? (
      <span className="kn-fallback-glyph">{fallback}</span>
    ) : (
      <p className="kn-box-placeholder">Image not found.</p>
    )
  }
  return <img className="kn-quiz-image" src={src} alt={alt} onError={() => setFailed(true)} />
}

function KanaPractice({ onStageChange }: { onStageChange?: (stage: Stage) => void }) {
  const [scriptType, setScriptType] = useState<ScriptType>('hiragana')
  const [selected, setSelected] = useState<Record<string, boolean>>({})
  const [practiceTypes, setPracticeTypes] = useState<Record<PracticeType, boolean>>({
    reading: false,
    writing: false,
  })

  const [stage, setStage] = useState<Stage>('setup')
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [results, setResults] = useState<QuizResultItem[]>([])
  const [readingInput, setReadingInput] = useState('')
  const [hintStep, setHintStep] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [lastScript, setLastScript] = useState<'hiragana' | 'katakana'>('hiragana')
  const revealSectionRef = useRef<HTMLDivElement | null>(null)

  // Every new question should open with the character in view, no matter
  // where the page happened to be scrolled when the last question ended.
  // requestAnimationFrame waits for the browser to finish settling the new
  // (often much shorter) quiz layout first, so the jump isn't cut short.
  useLayoutEffect(() => {
    if (stage === 'quiz') {
      const toTop = () => {
        window.scrollTo(0, 0)
        document.documentElement.scrollTop = 0
        document.body.scrollTop = 0
      }
      toTop() // before the new question paints
      const id = requestAnimationFrame(toTop) // again once layout has settled
      return () => cancelAnimationFrame(id)
    }
  }, [stage, currentIndex])

  // Once the writing answer is revealed, bring it (and the right/wrong
  // buttons) into view instead of making the user scroll down for it.
  useEffect(() => {
    if (revealed && !window.matchMedia('(max-width: 860px)').matches) {
      revealSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }, [revealed])

  // Tell the page where we are so it can hide its tabs mid-quiz.
  useEffect(() => {
    onStageChange?.(stage)
  }, [stage, onStageChange])

  const handleScriptChange = (type: ScriptType) => {
    setScriptType(type)
    if (type === 'hiragana' || type === 'katakana') {
      setLastScript(type)
    }
    if (type === 'all') {
      const allSelected: Record<string, boolean> = {}
      KANA_DATA.forEach((entry) => {
        allSelected[entry.id] = true
      })
      setSelected(allSelected)
    } else {
      setSelected({})
    }
  }

  const toggleKana = (id: string) => {
    setSelected((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const togglePracticeType = (type: PracticeType) => {
    setPracticeTypes((prev) => ({ ...prev, [type]: !prev[type] }))
  }

  const isCategoryFullySelected = (category: KanaCategory) =>
    KANA_DATA.filter((entry) => entry.category === category).every((entry) => selected[entry.id])

  const toggleCategory = (category: KanaCategory) => {
    const items = KANA_DATA.filter((entry) => entry.category === category)
    const allOn = items.every((entry) => selected[entry.id])
    setSelected((prev) => {
      const next = { ...prev }
      items.forEach((entry) => {
        next[entry.id] = !allOn
      })
      return next
    })
  }

  const getGlyph = (entry: KanaEntry) => {
    const effectiveScript = scriptType === 'all' ? lastScript : scriptType
    return effectiveScript === 'hiragana' ? entry.hiragana : entry.katakana
  }

  const selectedIds = Object.entries(selected)
    .filter(([, checked]) => checked)
    .map(([id]) => id)
  const selectedCount = selectedIds.length
  const practiceTypeCount = Object.values(practiceTypes).filter(Boolean).length
  const hasUnavailableSelection = selectedIds.some((id) => !isRowAvailable(scriptType, id))
  const availableDescription = describeAvailable(scriptType)
  const canStart = selectedCount > 0 && practiceTypeCount > 0 && !hasUnavailableSelection

  const handleStart = () => {
    if (!canStart) return
    const pool = buildQuizQuestions(selectedIds, practiceTypes, scriptType)
    preloadQuestionImages(pool)
    setQuizQuestions(pool)
    setCurrentIndex(0)
    setResults([])
    setReadingInput('')
    setHintStep(0)
    setRevealed(false)
    setStage('quiz')
  }

  const recordAnswerAndAdvance = (correct: boolean, userAnswer?: string) => {
    const current = quizQuestions[currentIndex]
    setResults((prev) => [...prev, { ...current, correct, userAnswer }])
    setReadingInput('')
    setHintStep(0)
    setRevealed(false)
    if (currentIndex + 1 >= quizQuestions.length) {
      setStage('results')
    } else {
      setCurrentIndex((i) => i + 1)
    }
  }

  const handleReadingSubmit = () => {
    if (readingInput.trim() === '') return
    const current = quizQuestions[currentIndex]
    const typed = readingInput.trim().toLowerCase()
    const accepted = [
      current.romaji,
      ...(KANA_ALT_SPELLINGS[current.romaji.toLowerCase()] ?? []),
    ].map((s) => s.toLowerCase())
    recordAnswerAndAdvance(accepted.includes(typed), readingInput.trim())
  }

  const handleHint = () => {
    const current = quizQuestions[currentIndex]
    if (hintStep < current.strokeImages.length) {
      setHintStep((s) => s + 1)
    }
  }

  const currentQuestion = quizQuestions[currentIndex]
  const correctResults = results.filter((r) => r.correct)
  const incorrectResults = results.filter((r) => !r.correct)

  return (
    <>
      {stage === 'setup' && (
        <div className="kn-fade-in">
          <div className="kn-mode-row">
            <button
              type="button"
              className={'kn-mode-btn' + (scriptType === 'hiragana' ? ' kn-mode-btn--active' : '')}
              onClick={() => handleScriptChange('hiragana')}
            >
              Practice Hiragana
            </button>
            <button
              type="button"
              className={'kn-mode-btn' + (scriptType === 'katakana' ? ' kn-mode-btn--active' : '')}
              onClick={() => handleScriptChange('katakana')}
            >
              Practice Katakana
            </button>
          </div>
          <button
            type="button"
            className={
              'kn-mode-btn kn-mode-btn--full' + (scriptType === 'all' ? ' kn-mode-btn--active' : '')
            }
            onClick={() => handleScriptChange('all')}
          >
            All Kana
          </button>

          <section className="kn-columns">
            {CATEGORIES.map((cat) => {
              const items = KANA_DATA.filter((entry) => entry.category === cat.key)
              const fullySelected = isCategoryFullySelected(cat.key)

              return (
                <div className={`kn-column kn-column--${cat.key}`} key={cat.key}>
                  <h2 className="kn-column-title">{cat.label}</h2>
                  <button
                    type="button"
                    className={'kn-all-btn' + (fullySelected ? ' kn-all-btn--active' : '')}
                    onClick={() => toggleCategory(cat.key)}
                  >
                    All {cat.label}
                  </button>
                  <div className="kn-pick-grid">
                    {items.map((entry) => (
                      <button
                        key={entry.id}
                        type="button"
                        aria-pressed={!!selected[entry.id]}
                        className={'kn-btn' + (selected[entry.id] ? ' kn-btn--active' : '')}
                        onClick={() => toggleKana(entry.id)}
                      >
                        <span className="kn-glyph">{getGlyph(entry)}</span>
                        <span className="kn-romaji">/{entry.romaji}</span>
                        <TileSounds id={entry.id} />
                      </button>
                    ))}
                  </div>
                </div>
              )
            })}
          </section>

          <section className="kn-practice-section">
            <h2 className="kn-practice-title">What do you want to practice?</h2>
            <div className="kn-practice-row">
              <button
                type="button"
                aria-pressed={practiceTypes.reading}
                className={'kn-practice-btn' + (practiceTypes.reading ? ' kn-practice-btn--active' : '')}
                onClick={() => togglePracticeType('reading')}
              >
                Reading
              </button>
              <button
                type="button"
                aria-pressed={practiceTypes.writing}
                className={'kn-practice-btn' + (practiceTypes.writing ? ' kn-practice-btn--active' : '')}
                onClick={() => togglePracticeType('writing')}
              >
                Writing
              </button>
            </div>
            {practiceTypeCount === 0 && (
              <p className="kn-hint kn-hint--warning">Select at least one practice type to continue.</p>
            )}
          </section>

          <div className="kn-start-row">
            <Button size="lg" disabled={!canStart} onClick={handleStart}>
              Start Quiz!
            </Button>
            {selectedCount === 0 && (
              <p className="kn-hint kn-hint--warning">Select at least one kana to continue.</p>
            )}
            {selectedCount > 0 && hasUnavailableSelection && (
              <p className="kn-hint kn-hint--warning">
                Only {availableDescription} rows currently have practice images. Deselect the others to
                continue.
              </p>
            )}
          </div>
        </div>
      )}

      {stage === 'quiz' && currentQuestion && (
        <div className="kn-quiz kn-fade-in">
          <div className="kn-quiz-top">
            <Button variant="ghost" size="sm" onClick={() => setStage('setup')}>
              ← Quit
            </Button>
            <p className="kn-quiz-progress">
              Question {currentIndex + 1} of {quizQuestions.length}
            </p>
          </div>

          <div className="kn-quiz-question kn-fade-in" key={`${currentQuestion.script}-${currentQuestion.id}`}>
            {currentQuestion.mode === 'reading' ? (
              <>
                <div className="kn-image-frame">
                  <KanaImage
                    src={currentQuestion.finalImage}
                    alt="Kana to identify"
                    fallback={currentQuestion[currentQuestion.script]}
                  />
                </div>
                <form
                  className="kn-quiz-form"
                  onSubmit={(e) => {
                    e.preventDefault()
                    handleReadingSubmit()
                  }}
                >
                  <input
                    type="text"
                    className="kn-quiz-input"
                    value={readingInput}
                    onChange={(e) => setReadingInput(e.target.value)}
                    placeholder="Type the romaji..."
                    autoComplete="off"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    autoFocus
                  />
                  <Button type="submit" size="lg" disabled={readingInput.trim() === ''}>
                    Submit
                  </Button>
                </form>
              </>
            ) : (
              <>
                <p className="kn-quiz-romaji">{displayRomaji(currentQuestion.romaji)}</p>
                <p className="kn-quiz-instruction">
                  Write this {currentQuestion.script} character on paper, then reveal the answer.
                </p>

                <div className="kn-writing-boxes">
                  <div className="kn-hint-box">
                    <h3 className="kn-box-title">Hint</h3>
                    {hintStep > 0 ? (
                      <>
                        <p className="kn-box-caption">
                          Stroke {hintStep} of {currentQuestion.strokeImages.length}
                        </p>
                        <div className="kn-image-frame">
                          <KanaImage
                            key={currentQuestion.strokeImages[hintStep - 1]}
                            src={currentQuestion.strokeImages[hintStep - 1]}
                            alt={`Stroke ${hintStep}`}
                          />
                        </div>
                      </>
                    ) : (
                      <div className="kn-image-frame kn-image-frame--placeholder">
                        <p className="kn-box-placeholder">
                          {currentQuestion.strokeImages.length === 0
                            ? 'No stroke hints for this character.'
                            : 'No hints revealed yet.'}
                        </p>
                      </div>
                    )}
                    <Button
                      variant="outline"
                      onClick={handleHint}
                      disabled={
                        currentQuestion.strokeImages.length === 0 ||
                        hintStep >= currentQuestion.strokeImages.length
                      }
                    >
                      Show Hint
                    </Button>
                  </div>

                  <div className="kn-reveal-box" ref={revealSectionRef}>
                    <h3 className="kn-box-title">Reveal Answer</h3>
                    {revealed ? (
                      <div className="kn-image-frame">
                        <KanaImage
                          src={currentQuestion.finalImage}
                          alt="Correct character"
                          fallback={currentQuestion[currentQuestion.script]}
                        />
                      </div>
                    ) : (
                      <div className="kn-image-frame kn-image-frame--placeholder">
                        <p className="kn-box-placeholder">Answer hidden.</p>
                      </div>
                    )}
                    <Button variant="outline" onClick={() => setRevealed(true)} disabled={revealed}>
                      Reveal Answer
                    </Button>
                  </div>
                </div>

                <div className={'kn-judge-row' + (revealed ? '' : ' kn-judge-row--pending')}>
                  <p className="kn-judge-prompt">Did you get it right?</p>
                  <button
                    type="button"
                    className="kn-judge-btn kn-judge-btn--correct"
                    onClick={() => recordAnswerAndAdvance(true)}
                  >
                    I got it right
                  </button>
                  <button
                    type="button"
                    className="kn-judge-btn kn-judge-btn--incorrect"
                    onClick={() => recordAnswerAndAdvance(false)}
                  >
                    I got it wrong
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {stage === 'results' && (
        <div className="kn-results kn-fade-in">
          <h2 className="kn-results-title">Quiz Complete!</h2>
          <p className="kn-results-score">
            You got {correctResults.length} out of {results.length} correct.
          </p>

          <div className="kn-results-columns">
            <div className="kn-results-column">
              <h3 className="kn-results-column-title kn-results-column-title--correct">Correct</h3>
              <ul className="kn-results-list">
                {correctResults.map((r, index) => (
                  <li key={`${r.script}-${r.id}-${index}`} className="kn-results-item">
                    <span className="kn-glyph">{r[r.script]}</span>
                    <span className="kn-results-romaji">{displayRomaji(r.romaji)}</span>
                    <span className="kn-results-mode">({r.mode})</span>
                  </li>
                ))}
                {correctResults.length === 0 && (
                  <li className="kn-results-empty">None yet, keep practicing!</li>
                )}
              </ul>
            </div>

            <div className="kn-results-column">
              <h3 className="kn-results-column-title kn-results-column-title--incorrect">Incorrect</h3>
              <ul className="kn-results-list">
                {incorrectResults.map((r, index) => (
                  <li key={`${r.script}-${r.id}-${index}`} className="kn-results-item">
                    <span className="kn-glyph">{r[r.script]}</span>
                    <span className="kn-results-romaji">{displayRomaji(r.romaji)}</span>
                    <span className="kn-results-mode">({r.mode})</span>
                    {r.mode === 'reading' && r.userAnswer && (
                      <span className="kn-results-user-answer">You wrote: "{r.userAnswer}"</span>
                    )}
                  </li>
                ))}
                {incorrectResults.length === 0 && <li className="kn-results-empty">None, great job!</li>}
              </ul>
            </div>
          </div>

          <div className="kn-results-actions">
            <Button variant="outline" size="lg" onClick={() => setStage('setup')}>
              Back to Setup
            </Button>
            <Button size="lg" onClick={handleStart}>
              Practice Again
            </Button>
          </div>
        </div>
      )}
    </>
  )
}

export default KanaPractice
