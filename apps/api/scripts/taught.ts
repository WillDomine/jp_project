import { sql } from '../src/db'

const slug = process.argv[2]
if (!slug) {
  console.error('usage: bun scripts/taught.ts <curriculum-slug>')
  process.exit(1)
}

const rows = await sql`
  select i.text, i.reading, i.meaning
  from items i
  join curriculums c on c.id = i.curriculum_id
  join lessons l on l.id = i.lesson_id
  where c.slug = ${slug} and i.type = 'word'
  order by l.position, i.position`

console.log(rows.length ? rows.map((r: any) => `${r.text} (${r.reading}) = ${r.meaning}`).join('\n') : 'none yet')
await sql.close()