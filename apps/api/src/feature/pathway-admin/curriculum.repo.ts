import { sql } from '../../db'
import type { CurriculumUpdate } from '@jp_project/shared'

const toCurriculum = (r: any) => ({
  id: r.id, slug: r.slug, title: r.title, description: r.description,
  level: r.level, color: r.color, status: r.status, position: r.position,
})

export async function list() {
  const rows = await sql`
    select c.*, (select count(*) from lessons l where l.curriculum_id = c.id)::int as lesson_count
    from curriculums c order by c.position, c.created_at`
  return rows.map((r: any) => ({ ...toCurriculum(r), lesson_count: r.lesson_count as number }))
}

export async function findById(id: string) {
  const [row] = await sql`select * from curriculums where id = ${id}`
  return row ? toCurriculum(row) : null
}

export async function listLessons(curriculumId: string) {
  const rows = await sql`
    select l.id, l.slug, l.title, l.unit_title, l.goal, l.position,
           (select count(*) from items i where i.lesson_id = l.id)::int as item_count
    from lessons l where l.curriculum_id = ${curriculumId} order by l.position`
  return rows.map((r: any) => ({
    id: r.id, slug: r.slug, title: r.title, unit_title: r.unit_title,
    goal: r.goal, position: r.position, item_count: r.item_count as number,
  }))
}

export async function update(id: string, fields: CurriculumUpdate) {
  const defined = Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined))
  const [row] = await sql`update curriculums set ${sql(defined)} where id = ${id} returning *`
  return row ? toCurriculum(row) : null
}

export async function removeById(id: string) {
  const rows = await sql`delete from curriculums where id = ${id} returning id`
  return rows.length > 0
}