import crypto from "node:crypto"
import fs from "node:fs"
import vm from "node:vm"
import pg from "pg"
const landingSource = fs.readFileSync(new URL("../lib/landing-page.ts", import.meta.url), "utf8")
function extractLiteral(source, marker, opener) {
  const markerAt = source.indexOf(marker)
  const start = source.indexOf(opener, markerAt + marker.length)
  if (markerAt < 0 || start < 0) throw new Error(`Could not locate default test data: ${marker}`)
  const pairs = { "{": "}", "[": "]" }, stack = []
  let quote = ""
  let escaped = false
  for (let index = start; index < source.length; index += 1) {
    const char = source[index]
    if (quote) { if (escaped) escaped = false; else if (char === "\\") escaped = true; else if (char === quote) quote = ""; continue }
    if (char === '"' || char === "'" || char === "`") { quote = char; continue }
    if (pairs[char]) stack.push(pairs[char])
    else if (char === stack.at(-1)) { stack.pop(); if (!stack.length) return source.slice(start, index + 1) }
  }
  throw new Error(`Could not parse default test data: ${marker}`)
}
const showcaseSource = fs.readFileSync(new URL("../lib/hero-showcase-data.ts", import.meta.url), "utf8")
const youtubeSource = fs.readFileSync(new URL("../lib/youtube-community.ts", import.meta.url), "utf8")
const socialSource = fs.readFileSync(new URL("../lib/social-share-settings.ts", import.meta.url), "utf8")
const defaultShowcaseItems = vm.runInNewContext(extractLiteral(showcaseSource, "export const defaultShowcaseItems: HeroShowcaseItem[] =", "["))
const defaultYoutubeCommunity = vm.runInNewContext(`(${extractLiteral(youtubeSource, "export const defaultYoutubeCommunity: YoutubeCommunity =", "{")})`)
const defaultSocialShareSettings = vm.runInNewContext(`(${extractLiteral(socialSource, "export const defaultSocialShareSettings =", "{")})`)
const levelDefaults = vm.runInNewContext(`(${extractLiteral(landingSource, "const studentLevelSelectorDefaults =", "{")})`)
const defaultLandingPageSettings = vm.runInNewContext(`(${extractLiteral(landingSource, "export const defaultLandingPageSettings: LandingPageSettings =", "{")})`, { defaultShowcaseItems, studentLevelSelectorDefaults: levelDefaults, defaultYoutubeCommunity, defaultSocialShareSettings })

const url = new URL(process.env.DATABASE_URL || "postgresql://postgres:postgres@127.0.0.1:55432/economics_studies_test")
if (!new Set(["127.0.0.1", "localhost", "::1", "[::1]"]).has(url.hostname) || !/test/i.test(url.pathname)) {
  throw new Error("QA seeding is restricted to a loopback database with 'test' in its name.")
}

const client = new pg.Client({ connectionString: url.toString() })
const ids = { admin: "a0a00000-0000-4000-8000-000000000001", student: "a0a00000-0000-4000-8000-000000000002" }
const tokens = { admin: "local-qa-admin-session-only", student: "local-qa-student-session-only" }
const now = new Date()
const courseBase = {
  slug: "qa-localization", shortDescription: "Synthetic database-backed QA course.",
  description: "Synthetic QA content for isolated local testing.", instructor: "QA Instructor", level: "Beginner",
  language: "English", duration: "4 weeks", type: "Recorded", price: 1000, discount: 10, finalPrice: 900,
  rating: 0, students: 0, image: "/placeholder.svg", batch: "QA cohort", schedule: "QA schedule",
  learningOutcomes: ["Understand core economic concepts"], curriculum: [{ title: "QA module", duration: "1 hour", items: ["QA lesson"] }],
}
const courseData = (id, studentLevel, published, videoUrl = "", discount = 10) => ({
  ...courseBase, id, title: `QA ${studentLevel} Economics`, category: "Economics", studentLevel, published, discount, finalPrice: courseBase.price * (1 - discount / 100),
  content: [{ id: `module-${id}`, title: "QA module", lessons: [{ id: `lesson-${id}`, title: "QA lesson", isPreview: true, ...(videoUrl ? { videoUrl } : {}) }],
    quiz: { title: "QA practice quiz", availableOn: now.toISOString(), durationMinutes: 5, practice: true, questions: [{ prompt: "What is scarcity?", options: ["Limited resources", "Unlimited resources"], correctOption: 0 }] } }],
})
const books = ["SSC", "HSC", "HONOURS", "MASTERS"].map((level) => ({
  id: `qa-book-${level.toLowerCase()}`, title: `QA ${level} Economics`, author: "QA Author", description: "Synthetic local QA book.",
  category: "Economics", level, edition: "QA", language: "English", format: "Printed", price: 500, discount: 10,
  rating: 0, reviewCount: 0, inStock: true, image: "https://drive.google.com/uc?id=1a2b3c4d5e6f7g8h9i0j", pdfUrl: "https://drive.google.com/file/d/1a2b3c4d5e6f7g8h9i0j/view", published: true,
}))

await client.connect()
try {
  await client.query("BEGIN")
  for (const [key, role] of [["admin", "ADMIN"], ["student", "STUDENT"]]) {
    await client.query(`INSERT INTO users (id,name,email,password_hash,role,account_status,created_at,updated_at)
      VALUES ($1,$2,$3,'qa-only-unused',$4,'APPROVED',now(),now())
      ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name,email=EXCLUDED.email,role=EXCLUDED.role,account_status='APPROVED',updated_at=now()`,
    [ids[key], `QA ${role}`, `qa-${role.toLowerCase()}@example.test`, role])
    const tokenHash = crypto.createHash("sha256").update(tokens[key]).digest("hex")
    await client.query("INSERT INTO sessions (id,user_id,token_hash,created_at,expires_at) VALUES ($1,$2,$3,now(),now()+interval '1 day') ON CONFLICT (token_hash) DO NOTHING", [crypto.randomUUID(), ids[key], tokenHash])
    const verifiedSession = await client.query("SELECT token_hash FROM sessions WHERE user_id=$1 AND token_hash=$2", [ids[key], tokenHash])
    if (!verifiedSession.rowCount) throw new Error(`Failed to verify synthetic ${role} session in the isolated QA database.`)
  }
  const courseDefinitions = [
    ["qa-course-ssc", "SSC", true, "https://www.youtube.com/watch?v=M7lc1UVf-VE"],
    ["qa-course-hsc", "HSC", true, ""],
    ["qa-course-honours", "Honours", true, ""],
    ["qa-course-masters", "Masters", true, "", 0],
    ["qa-course-unpublished", "HSC", false, ""],
  ]
  for (const [id, level, published, video] of courseDefinitions) {
    const data = courseData(id, level, published, video)
    await client.query(`INSERT INTO courses (id,title,category,published,featured_order,data,created_at,updated_at)
      VALUES ($1,$2,'Economics',$3,0,$4::jsonb,now(),now())
      ON CONFLICT (id) DO UPDATE SET title=EXCLUDED.title,category=EXCLUDED.category,published=EXCLUDED.published,data=EXCLUDED.data,updated_at=now()`,
    [id, data.title, published, JSON.stringify(data)])
  }
  await client.query("INSERT INTO enrollments (id,user_id,course_id,completed_lesson_ids) VALUES ($1,$2,'qa-course-hsc',ARRAY[]::text[]) ON CONFLICT (user_id,course_id) DO NOTHING", [crypto.randomUUID(), ids.student])
  await client.query("INSERT INTO assignments (id,course_id,title,description,due_date,max_marks,created_at,updated_at) VALUES ('qa-assignment','qa-course-hsc','QA assignment','Synthetic local QA assignment',now()+interval '7 days',10,now(),now()) ON CONFLICT (id) DO UPDATE SET course_id=EXCLUDED.course_id,title=EXCLUDED.title,description=EXCLUDED.description,due_date=EXCLUDED.due_date,max_marks=EXCLUDED.max_marks,updated_at=now()")
  const priorSettings = await client.query("SELECT settings FROM landing_page_configuration WHERE id=1")
  const settings = priorSettings.rows[0]?.settings && typeof priorSettings.rows[0].settings === "object"
    ? { ...priorSettings.rows[0].settings, books }
    : { ...defaultLandingPageSettings, books }
  await client.query("INSERT INTO landing_page_configuration (id,settings,updated_at) VALUES (1,$1::jsonb,now()) ON CONFLICT (id) DO UPDATE SET settings=EXCLUDED.settings,updated_at=now()", [JSON.stringify(settings)])
  await client.query("COMMIT")
  console.log(JSON.stringify({ database: url.pathname.slice(1), courses: courseDefinitions.length, books: books.length, users: 2, enrollment: 1, assignments: 1, credentials: { adminCookie: `economics_session=${tokens.admin}`, studentCookie: `economics_session=${tokens.student}` }, demoVideo: "YouTube IFrame API official demo video M7lc1UVf-VE" }, null, 2))
} catch (error) {
  await client.query("ROLLBACK")
  throw error
} finally {
  await client.end()
}
