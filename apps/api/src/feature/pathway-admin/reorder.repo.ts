import { sql } from '../../db'

export type ReorderResult = 'ok' | 'not_found' | 'mismatch'

const sameSet = (current: string[], ids: string[]) =>
  current.length === ids.length && ids.every((id) => current.includes(id))

export function reorderCurriculums(ids: string[]): Promise<ReorderResult> {
  return sql.begin(async (tx) => {
    const rows = await tx`select id from curriculums for update`
    if (!sameSet(rows.map((r: any) => r.id), ids)) return 'mismatch' as const
    for (const [i, id] of ids.entries()) {
      await tx`update curriculums set position = ${i} where id = ${id}`
    }
    return 'ok' as const
  })
}

export function reorderLessons(curriculumId: string, ids: string[]): Promise<ReorderResult> {
  return sql.begin(async (tx) => {
    const [parent] = await tx`select id from curriculums where id = ${curriculumId} for update`
    if (!parent) return 'not_found' as const
    const rows = await tx`select id from lessons where curriculum_id = ${curriculumId}`
    if (!sameSet(rows.map((r: any) => r.id), ids)) return 'mismatch' as const
    for (const [i, id] of ids.entries()) {
      await tx`update lessons set position = ${i} where id = ${id}`
    }
    return 'ok' as const
  })
}

export function reorderItems(lessonId: string, ids: string[]): Promise<ReorderResult> {
  return sql.begin(async (tx) => {
    const [parent] = await tx`select id from lessons where id = ${lessonId} for update`
    if (!parent) return 'not_found' as const
    const rows = await tx`select id from items where lesson_id = ${lessonId}`
    if (!sameSet(rows.map((r: any) => r.id), ids)) return 'mismatch' as const
    for (const [i, id] of ids.entries()) {
      await tx`update items set position = ${i} where id = ${id}`
    }
    return 'ok' as const
  })
}