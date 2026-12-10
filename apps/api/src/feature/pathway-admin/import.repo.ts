import { sql } from '../../db'
import type { PathwayImport } from '@jp_project/shared'
import { slugify, uniqueSlug } from '../../lib/slug'

export type ImportSummary = {
  curriculum_id: string
  created_curriculum: boolean
  lessons: number
  items: number
}

export function importPathway(data: PathwayImport): Promise<ImportSummary> {
  return sql.begin(async (tx) => {
    // Find or create the curriculum. Existing rows are never modified.
    let [cur] = await tx`select id from curriculums where slug = ${data.curriculum.slug}`
    let created = false
    if (!cur) {
      const c = data.curriculum
      ;[cur] = await tx`
        insert into curriculums (id, slug, title, description, level, color, status, position)
        values (
          ${Bun.randomUUIDv7()}, ${c.slug}, ${c.title}, ${c.description ?? null},
          ${c.level ?? null}, ${c.color ?? '#4F46E5'}, 'draft',
          (select coalesce(max(position), -1) + 1 from curriculums)
        )
        returning id`
      created = true
    }
    const curriculumId = cur.id as string

    const slugRows = await tx`select slug from lessons where curriculum_id = ${curriculumId}`
    const taken = new Set<string>(slugRows.map((r: any) => r.slug))
    const [{ next }] = await tx`
      select coalesce(max(position), -1) + 1 as next from lessons where curriculum_id = ${curriculumId}`
    let position = Number(next)

    let itemCount = 0
    for (const lesson of data.lessons) {
      const slug = lesson.slug ?? uniqueSlug(slugify(lesson.title), taken)
      taken.add(slug)
      const lessonId = Bun.randomUUIDv7()
      await tx`
        insert into lessons (id, curriculum_id, slug, title, unit_title, goal, position)
        values (${lessonId}, ${curriculumId}, ${slug}, ${lesson.title},
                ${lesson.unit_title ?? null}, ${lesson.goal ?? null}, ${position++})`

      for (const [i, item] of lesson.items.entries()) {
        await tx`
          insert into items (id, curriculum_id, lesson_id, position, type, text, reading, meaning, notes)
          values (${Bun.randomUUIDv7()}, ${curriculumId}, ${lessonId}, ${i},
                  ${item.type}, ${item.text}, ${item.reading}, ${item.meaning}, ${item.notes ?? null})`
        itemCount++
      }
    }

    return { curriculum_id: curriculumId, created_curriculum: created, lessons: data.lessons.length, items: itemCount }
  })
}