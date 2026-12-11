import { sql } from '../../db'
import type { ItemCreate, ItemUpdate } from '@jp_project/shared'

const toItem = (r: any) => ({
  id: r.id, lesson_id: r.lesson_id, position: r.position, type: r.type,
  text: r.text, reading: r.reading, meaning: r.meaning, notes: r.notes,
})

export async function findById(id: string) {
  const [row] = await sql`select * from items where id = ${id}`
  return row ? toItem(row) : null
}

// curriculum_id is copied from the lesson so the two can never disagree.
export async function insert(lessonId: string, v: ItemCreate) {
  const [row] = await sql`
    insert into items (id, curriculum_id, lesson_id, position, type, text, reading, meaning, notes)
    select ${Bun.randomUUIDv7()}, l.curriculum_id, l.id,
           (select coalesce(max(position), -1) + 1 from items where lesson_id = l.id),
           ${v.type}, ${v.text}, ${v.reading}, ${v.meaning}, ${v.notes ?? null}
    from lessons l where l.id = ${lessonId}
    returning *`
  return row ? toItem(row) : null // null when the lesson doesn't exist
}

export async function update(id: string, fields: ItemUpdate) {
  const defined = Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined))
  const [row] = await sql`update items set ${sql(defined)} where id = ${id} returning *`
  return row ? toItem(row) : null
}

export async function removeById(id: string) {
  const rows = await sql`delete from items where id = ${id} returning id`
  return rows.length > 0
}