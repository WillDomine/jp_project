import { sql } from '../../db'

export async function listPublished() {
  return sql`
    select id, slug, title, description, level, color, status, position
    from curriculums where status = 'published'
    order by position, created_at`
}

export async function findPublishedBySlug(slug: string) {
  const [row] = await sql`
    select id, slug, title, description, level, color, status, position
    from curriculums where slug = ${slug} and status = 'published'`
  return row ?? null
}

export async function lessonsWithProgress(curriculumId: string, userId: string) {
  return sql`
    select l.id, l.slug, l.title, l.unit_title, l.goal, l.position,
           (p.lesson_id is not null) as completed
    from lessons l
    left join lesson_progress p on p.lesson_id = l.id and p.user_id = ${userId}
    where l.curriculum_id = ${curriculumId}
    order by l.position`
}

// Returns null when the lesson doesn't exist or its curriculum is a draft.
export async function findPublishedLesson(lessonId: string, userId: string) {
  const [row] = await sql`
    select l.id, l.curriculum_id, l.slug, l.title, l.unit_title, l.goal, l.position,
           (p.lesson_id is not null) as completed
    from lessons l
    join curriculums c on c.id = l.curriculum_id and c.status = 'published'
    left join lesson_progress p on p.lesson_id = l.id and p.user_id = ${userId}
    where l.id = ${lessonId}`
  return row ?? null
}

export async function listItems(lessonId: string) {
  return sql`
    select id, position, type, text, reading, meaning, notes
    from items where lesson_id = ${lessonId} order by position`
}

export async function markComplete(userId: string, lessonId: string) {
  await sql`
    insert into lesson_progress (user_id, lesson_id) values (${userId}, ${lessonId})
    on conflict (user_id, lesson_id) do nothing`
}

export async function unmarkComplete(userId: string, lessonId: string) {
  await sql`delete from lesson_progress where user_id = ${userId} and lesson_id = ${lessonId}`
}