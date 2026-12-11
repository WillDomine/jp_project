import { importSchema } from '@jp_project/shared'
import { sql } from '../src/db'

const [file, ...flags] = process.argv.slice(2)
if (!file) {
  console.error('usage: bun scripts/validate.ts <file.json> [--db]')
  process.exit(1)
}
const useDb = flags.includes('--db')

let raw: unknown
try {
  raw = JSON.parse(await Bun.file(file).text())
} catch (e) {
  console.error(`Not valid JSON: ${(e as Error).message}`)
  process.exit(1)
}

const parsed = importSchema.safeParse(raw)
if (!parsed.success) {
  console.error('INVALID (the API would return 400):')
  for (const i of parsed.error.issues) console.error(`  ${i.path.join('.')}: ${i.message}`)
  process.exit(1)
}

const data = parsed.data
const errors: string[] = []
const warnings: string[] = []
const KANJI = /[\u4E00-\u9FFF]/g

// What the database already holds for this curriculum (empty if it doesn't exist yet).
const taught = new Set<string>()
const lessonSlugs = new Set<string>()
if (useDb) {
  const words = await sql`
    select i.text, i.reading from items i
    join curriculums c on c.id = i.curriculum_id
    where c.slug = ${data.curriculum.slug} and i.type = 'word'`
  for (const w of words) taught.add(`${w.text}|${w.reading}`)
  const lessons = await sql`
    select l.slug from lessons l
    join curriculums c on c.id = l.curriculum_id where c.slug = ${data.curriculum.slug}`
  for (const l of lessons) lessonSlugs.add(l.slug)
}

// Kanji that appear in any word taught so far (taught words + this file's words as we walk it).
const knownKanji = new Set<string>()
const addKanji = (s: string) => (s.match(KANJI) ?? []).forEach((k) => knownKanji.add(k))
for (const key of taught) addKanji(key.split('|')[0])

data.lessons.forEach((lesson, li) => {
  if (lesson.slug && lessonSlugs.has(lesson.slug)) {
    errors.push(`lessons.${li}.slug: "${lesson.slug}" already exists in this curriculum`)
  }

  // Words first, so a sentence in the same lesson may use them.
  lesson.items.forEach((item, ii) => {
    if (item.type !== 'word') return
    if (taught.has(`${item.text}|${item.reading}`)) {
      errors.push(`lessons.${li}.items.${ii}.text: "${item.text}" is already taught in this curriculum`)
    }
    addKanji(item.text)
  })

  lesson.items.forEach((item, ii) => {
    if (item.type !== 'sentence') return
    const unknown = [...new Set(item.text.match(KANJI) ?? [])].filter((k) => !knownKanji.has(k))
    if (unknown.length) {
      warnings.push(`lessons.${li}.items.${ii}: "${item.text}" uses kanji not in any taught word: ${unknown.join(' ')}`)
    }
  })

  const words = lesson.items.filter((i) => i.type === 'word').length
  const sentences = lesson.items.length - words
  if (words === 0) warnings.push(`lessons.${li}: no word items`)
  if (sentences === 0) warnings.push(`lessons.${li}: no sentence items`)
})

if (useDb) await sql.close()

for (const w of warnings) console.warn(`warning  ${w}`)
if (errors.length) {
  for (const e of errors) console.error(`error    ${e}`)
  process.exit(1)
}

const itemCount = data.lessons.reduce((n, l) => n + l.items.length, 0)
console.log(`OK: ${data.lessons.length} lesson(s), ${itemCount} item(s)${useDb ? '' : ' (run with --db to check against existing content)'}`)