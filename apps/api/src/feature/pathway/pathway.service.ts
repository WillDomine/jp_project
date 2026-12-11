import * as repo from './pathway.repo'

export const listCurriculums = repo.listPublished

export async function getCurriculum(slug: string, userId: string) {
  const curriculum = await repo.findPublishedBySlug(slug)
  if (!curriculum) return null
  return { ...curriculum, lessons: await repo.lessonsWithProgress(curriculum.id, userId) }
}

export async function getLesson(id: string, userId: string) {
  const lesson = await repo.findPublishedLesson(id, userId)
  if (!lesson) return null
  return { ...lesson, items: await repo.listItems(id) }
}

// Only published lessons can be completed, so drafts can't be probed.
export async function setCompleted(id: string, userId: string, completed: boolean) {
  const lesson = await repo.findPublishedLesson(id, userId)
  if (!lesson) return false
  await (completed ? repo.markComplete(userId, id) : repo.unmarkComplete(userId, id))
  return true
}