import { join } from 'node:path'
import { importSchema } from '@jp_project/shared'
import { sql } from './db'
import { seedCurriculums } from './seed'
import { hashPassword } from './lib/password'
import * as userRepo from './feature/auth/user.repo'
import { importPathway } from './feature/pathway-admin/import.repo'
import { seedFlashcards } from './seed-flashcards'

const LESSONS_DIR = join(import.meta.dir, '..', 'lessons')

const DEV_USERS = [
  { email: 'admin@example.com', username: 'admin', role: 'admin' as const },
  { email: 'user@example.com', username: 'user', role: 'user' as const },
]
const DEV_PASSWORD = 'password123'

export async function seedDev() {
  await seedCurriculums()
  // Import every lesson file under apps/api/lessons, in natural path order (l2 before l10).
  const files = (await Array.fromAsync(new Bun.Glob('**/*.json').scan({ cwd: LESSONS_DIR })))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))

  for (const file of files) {
    try {
      const raw = JSON.parse(await Bun.file(join(LESSONS_DIR, file)).text())
      const parsed = importSchema.safeParse(raw)
      if (!parsed.success) {
        const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')
        console.warn(`dev seed: skipped ${file} (invalid: ${issues})`)
        continue
      }
      const summary = await importPathway(parsed.data)
      console.log(`dev seed: imported ${file} (${summary.lessons} lesson, ${summary.items} items)`)
    } catch (err) {
      console.warn(`dev seed: skipped ${file}`, err)
    }
  }

  // Publish every curriculum that has lessons, so learner routes show content immediately.
  await sql`
    update curriculums set status = 'published'
    where exists (select 1 from lessons l where l.curriculum_id = curriculums.id)`

  // Known dev accounts.
  const password_hash = await hashPassword(DEV_PASSWORD)
    const ids = {} as Record<'admin' | 'user', string>
    for (const u of DEV_USERS) {
      const created = await userRepo.insert({
        id: Bun.randomUUIDv7(),
        email: u.email,
        username: u.username,
        password_hash,
        first_name: null,
        last_name: null,
        role: u.role,
      })
      ids[u.username as 'admin' | 'user'] = created.id
    }
    console.log(`dev seed: accounts ${DEV_USERS.map((u) => u.email).join(', ')} (password: ${DEV_PASSWORD})`)
  
  await seedFlashcards(ids)
  
}