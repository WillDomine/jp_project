import { sql } from '../../db'
import type { LessonUpdate } from '@jp_project/shared'

const toLesson = (r: any) => ({
  id: r.id, curriculum_id: r.curriculum_id, slug: r.slug, title: r.title,
  unit_title: r.unit_title, goal: r.goal, position: r.position,
})

export async function findById(id: string) {
  const [row] = await sql`select * from lessons where id = ${id}`
  return row ? toLesson(row) : null
}

export async function listItems(lessonId: string) {
  return sql`
    select id, position, type, text, reading, meaning, notes
    from items where lesson_id = ${lessonId} order by position`
}

export async function slugsInCurriculum(curriculumId: string): Promise<Set<string>> {
  const rows = await sql`select slug from lessons where curriculum_id = ${curriculumId}`
  return new Set(rows.map((r: any) => r.slug as string))
}

// Appends at the end. Two simultaneous inserts could pick the same position;
// the UNIQUE constraint turns that into a 409 instead of corrupt order.
export async function insert(
  curriculumId: string,
  v: { slug: string; title: string; unit_title?: string | null; goal?: string | null },
) {
  const [row] = await sql`
    insert into lessons (id, curriculum_id, slug, title, unit_title, goal, position)
    values (
      ${Bun.randomUUIDv7()}, ${curriculumId}, ${v.slug}, ${v.title},
      ${v.unit_title ?? null}, ${v.goal ?? null},
      (select coalesce(max(position), -1) + 1 from lessons where curriculum_id = ${curriculumId})
    )
    returning *`
  return toLesson(row)
}

export async function update(id: string, fields: LessonUpdate) {
  const defined = Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined))
  const [row] = await sql`update lessons set ${sql(defined)} where id = ${id} returning *`
  return row ? toLesson(row) : null
}

export async function removeById(id: string) {
  const rows = await sql`delete from lessons where id = ${id} returning id`
  return rows.length > 0
}