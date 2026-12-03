import { createInterface } from "node:readline/promises"
import nextEnv from "@next/env"
import pg from "pg"

nextEnv.loadEnvConfig(process.cwd())

const neonUrl = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL
if (!neonUrl) {
  throw new Error("DATABASE_URL or DATABASE_URL_UNPOOLED is required in .env.local")
}

let localUrl = process.env.LOCAL_DATABASE_URL?.trim()
if (!localUrl) {
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  try {
    const user = (await rl.question("Local PostgreSQL username [postgres]: ")).trim() || "postgres"
    const password = await rl.question("Local PostgreSQL password: ")
    const dbName = (await rl.question("Local database name [economics_studies]: ")).trim() || "economics_studies"
    const host = (await rl.question("Local host [127.0.0.1]: ")).trim() || "127.0.0.1"
    const port = (await rl.question("Local port [5432]: ")).trim() || "5432"
    localUrl = `postgresql://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:${port}/${encodeURIComponent(dbName)}`
  } finally {
    rl.close()
  }
}

const source = new pg.Pool({ connectionString: localUrl })
const target = new pg.Pool({
  connectionString: neonUrl.includes("neon.tech")
    ? neonUrl.replace("sslmode=require", "sslmode=verify-full")
    : neonUrl,
})

// Ordered so foreign-key parents are copied before children.
const tables = [
  "users",
  "courses",
  "deleted_courses",
  "landing_page_configuration",
  "site_settings",
  "payment_method_settings",
  "stored_assets",
  "email_deliveries",
  "password_reset_tokens",
  "password_reset_requests",
  "payment_sms_receipts",
  "live_announcements",
  "suspension_appeals",
  "sessions",
  "enrollments",
  "course_reviews",
  "lesson_questions",
  "assignments",
  "assignment_submissions",
  "quiz_attempts",
  "payment_requests",
  "student_notifications",
  "notification_deliveries",
]

function quoteIdent(name) {
  return `"${name.replace(/"/g, '""')}"`
}

try {
  const existingSourceTables = new Set(
    (
      await source.query(
        `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`,
      )
    ).rows.map((r) => r.table_name),
  )

  const targetClient = await target.connect()
  try {
    await targetClient.query("BEGIN")

    for (const table of tables) {
      if (!existingSourceTables.has(table)) continue

      const { rows, fields } = await source.query(`SELECT * FROM ${quoteIdent(table)}`)
      if (rows.length === 0) {
        console.log(`${table}: 0 rows (skipped)`)
        continue
      }

      const pkRes = await targetClient.query(
        `SELECT a.attname AS column_name
         FROM pg_index i
         JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey)
         WHERE i.indrelid = $1::regclass AND i.indisprimary`,
        [`public.${quoteIdent(table)}`],
      )
      const pkCols = pkRes.rows.map((r) => r.column_name)
      const cols = fields.map((f) => f.name)
      const colList = cols.map(quoteIdent).join(", ")
      const conflictClause =
        pkCols.length > 0
          ? `ON CONFLICT (${pkCols.map(quoteIdent).join(", ")}) DO UPDATE SET ${cols
              .filter((c) => !pkCols.includes(c))
              .map((c) => `${quoteIdent(c)} = EXCLUDED.${quoteIdent(c)}`)
              .join(", ") || `${quoteIdent(pkCols[0])} = EXCLUDED.${quoteIdent(pkCols[0])}`}`
          : "ON CONFLICT DO NOTHING"

      for (const row of rows) {
        if (table === "users" && row.email) {
          await targetClient.query(
            `DELETE FROM "users" WHERE LOWER("email") = LOWER($1) AND "id" <> $2::uuid`,
            [row.email, row.id],
          )
        }
        const placeholders = cols.map((_, idx) => `$${idx + 1}`).join(", ")
        const values = cols.map((col) => {
          const val = row[col]
          if (val !== null && typeof val === "object" && !(val instanceof Date) && !Array.isArray(val) && !Buffer.isBuffer(val)) {
            return JSON.stringify(val)
          }
          return val
        })
        await targetClient.query(
          `INSERT INTO ${quoteIdent(table)} (${colList}) VALUES (${placeholders}) ${conflictClause}`,
          values,
        )
      }

      console.log(`${table}: synced ${rows.length} rows`)
    }

    await targetClient.query("COMMIT")
    console.log("Local PostgreSQL -> Neon sync completed successfully.")
  } catch (error) {
    await targetClient.query("ROLLBACK")
    throw error
  } finally {
    targetClient.release()
  }
} finally {
  await source.end()
  await target.end()
}
