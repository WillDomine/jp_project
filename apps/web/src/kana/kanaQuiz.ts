import { AVAILABLE_ROWS, activeScripts } from './kanaImages'
import { KANA_ALT_SPELLINGS } from './kanaData'
import type { PracticeType, QuizMode, QuizQuestion, ScriptType } from './kanaTypes'

function shuffle<T>(items: T[]): T[] {
  const arr = [...items]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

export function buildQuizQuestions(
  selectedIds: string[],
  practiceTypes: Record<PracticeType, boolean>,
  scriptType: ScriptType,
): QuizQuestion[] {
  const sounds = activeScripts(scriptType).flatMap((script) =>
    selectedIds.flatMap((id) => AVAILABLE_ROWS[script][id] ?? []),
  )
  const bothModes = practiceTypes.reading && practiceTypes.writing
  const singleMode: QuizMode = practiceTypes.writing ? 'writing' : 'reading'

  const questions: QuizQuestion[] = sounds.map((sound) => ({
    ...sound,
    mode: bothModes ? (Math.random() < 0.5 ? 'reading' : 'writing') : singleMode,
  }))

  return shuffle(questions)
}

// Kept at module level so the Image objects aren't garbage-collected before
// they finish loading.
const preloadedImages: HTMLImageElement[] = []

// Warms the browser cache for just the questions in this quiz. Every question
// needs its final image (it's the prompt in reading mode and the answer in
// writing mode); stroke hints are only needed for writing questions.
export function preloadQuestionImages(questions: QuizQuestion[]) {
  preloadedImages.length = 0
  for (const q of questions) {
    const urls = q.mode === 'writing' ? [q.finalImage, ...q.strokeImages] : [q.finalImage]
    for (const src of urls) {
      const img = new Image()
      img.src = src
      preloadedImages.push(img)
    }
  }
}

export function displayRomaji(romaji: string) {
  return [romaji, ...(KANA_ALT_SPELLINGS[romaji.toLowerCase()] ?? [])].join('/')
}
