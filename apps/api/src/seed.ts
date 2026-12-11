import { sql } from './db'

export const JLPT = [
  { slug: 'n5', title: 'JLPT N5', level: 'N5', color: '#22C55E', position: 0, description: 'Beginner: basic greetings, everyday vocabulary, and simple sentences.' },
  { slug: 'n4', title: 'JLPT N4', level: 'N4', color: '#3B82F6', position: 1, description: 'Upper beginner: daily-life topics and simple grammar patterns.' },
  { slug: 'n3', title: 'JLPT N3', level: 'N3', color: '#EAB308', position: 2, description: 'Intermediate: everyday situations and more complex sentences.' },
  { slug: 'n2', title: 'JLPT N2', level: 'N2', color: '#F97316', position: 3, description: 'Upper intermediate: news, work, and abstract topics.' },
  { slug: 'n1', title: 'JLPT N1', level: 'N1', color: '#EF4444', position: 4, description: 'Advanced: nuanced, academic, and professional Japanese.' },
] as const

export async function seedCurriculums() {
  for (const c of JLPT) {
    await sql`
      insert into curriculums (id, slug, title, description, level, color, status, position)
      values (${Bun.randomUUIDv7()}, ${c.slug}, ${c.title}, ${c.description}, ${c.level}, ${c.color}, 'draft', ${c.position})
      on conflict (slug) do nothing`
  }
}