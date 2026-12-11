import { sql } from '../src/db'
import { seedCurriculums } from '../src/seed'

await seedCurriculums()
console.log('seeded curriculums')

const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase()
if (adminEmail) {
  const rows = await sql`update users set role = 'admin' where email = ${adminEmail} returning email`
  console.log(rows.length ? `promoted ${adminEmail} to admin` : `no user found with email ${adminEmail}`)
}

await sql.close()