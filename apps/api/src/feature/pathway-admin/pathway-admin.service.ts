import type { CurriculumUpdate } from '@jp_project/shared'
import * as curriculumRepo from './curriculum.repo'
import { confirmPassword } from '../auth/auth.service'
import type { LessonCreate, LessonUpdate, ItemCreate, ItemUpdate } from '@jp_project/shared'
import * as lessonRepo from './lesson.repo'
import * as itemRepo from './item.repo'
import { slugify, uniqueSlug } from '../../lib/slug'
import { isUniqueViolation } from '../../lib/db-errors'
export const listCurriculums = curriculumRepo.list
import * as reorderRepo from '../pathway-admin/reorder.repo'
import type { PathwayImport } from '@jp_project/shared'
import * as importRepo from './import.repo'


export async function getCurriculum(id: string) {
  const curriculum = await curriculumRepo.findById(id)
  if (!curriculum) return null
  return { ...curriculum, lessons: await curriculumRepo.listLessons(id) }
}

export async function updateCurriculum(id: string, input: CurriculumUpdate) {
  try {
    const updated = await curriculumRepo.update(id, input)
    return updated ? { kind: 'ok' as const, curriculum: updated } : { kind: 'not_found' as const }
  } catch (err) {
    if (isUniqueViolation(err)) return { kind: 'conflict' as const } // level already taken
    throw err
  }
}

export async function deleteCurriculum(id: string, adminId: string, password: string) {
  if (!(await confirmPassword(adminId, password))) return { kind: 'bad_password' as const }
  return (await curriculumRepo.removeById(id)) ? { kind: 'ok' as const } : { kind: 'not_found' as const }
}

export async function getLesson(id: string) {
  const lesson = await lessonRepo.findById(id)
  if (!lesson) return null
  return { ...lesson, items: await lessonRepo.listItems(id) }
}

export async function createLesson(curriculumId: string, input: LessonCreate) {
  if (!(await curriculumRepo.findById(curriculumId))) return { kind: 'not_found' as const }
  const taken = await lessonRepo.slugsInCurriculum(curriculumId)
  const slug = input.slug ?? uniqueSlug(slugify(input.title), taken)
  try {
    const lesson = await lessonRepo.insert(curriculumId, { ...input, slug })
    return { kind: 'ok' as const, lesson }
  } catch (err) {
    if (isUniqueViolation(err)) return { kind: 'conflict' as const } // explicit slug taken, or a race
    throw err
  }
}

export async function updateLesson(id: string, input: LessonUpdate) {
  try {
    const lesson = await lessonRepo.update(id, input)
    return lesson ? { kind: 'ok' as const, lesson } : { kind: 'not_found' as const }
  } catch (err) {
    if (isUniqueViolation(err)) return { kind: 'conflict' as const } // position taken
    throw err
  }
}

export const deleteLesson = (id: string) => lessonRepo.removeById(id)

export async function createItem(lessonId: string, input: ItemCreate) {
  try {
    const item = await itemRepo.insert(lessonId, input)
    return item ? { kind: 'ok' as const, item } : { kind: 'not_found' as const }
  } catch (err) {
    if (isUniqueViolation(err)) return { kind: 'conflict' as const } // word already in this curriculum
    throw err
  }
}

export async function updateItem(id: string, input: ItemUpdate) {
  try {
    const item = await itemRepo.update(id, input)
    return item ? { kind: 'ok' as const, item } : { kind: 'not_found' as const }
  } catch (err) {
    if (isUniqueViolation(err)) return { kind: 'conflict' as const }
    throw err
  }
}

export const deleteItem = (id: string) => itemRepo.removeById(id)

export const reorderCurriculums = (ids: string[]) => reorderRepo.reorderCurriculums(ids)
export const reorderLessons = (curriculumId: string, ids: string[]) => reorderRepo.reorderLessons(curriculumId, ids)
export const reorderItems = (lessonId: string, ids: string[]) => reorderRepo.reorderItems(lessonId, ids)

export async function importPathway(data: PathwayImport) {
  try {
    return { kind: 'ok' as const, summary: await importRepo.importPathway(data) }
  } catch (err) {
    if (isUniqueViolation(err)) {
      const constraint = (err as { constraint?: string }).constraint ?? 'unknown'
      return { kind: 'conflict' as const, constraint }
    }
    throw err
  }
}