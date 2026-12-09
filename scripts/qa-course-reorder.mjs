import { randomUUID } from "node:crypto"
import pg from "pg"

const databaseUrl = process.env.DATABASE_URL
const origin = process.argv[2]
if (!databaseUrl || !origin) throw new Error("Set the isolated DATABASE_URL and pass the local app origin.")
const database = new URL(databaseUrl)
if (!(database.hostname === "127.0.0.1" || database.hostname === "localhost" || database.hostname === "::1") || !/(^|[-_])test($|[-_])/i.test(database.pathname)) throw new Error("Refusing curriculum QA against a non-local test database.")
if (!new Set(["127.0.0.1", "localhost", "::1"]).has(new URL(origin).hostname)) throw new Error("Curriculum QA only accepts a local app origin.")

const client = new pg.Client({ connectionString: databaseUrl })
const studentId = "a0a00000-0000-4000-8000-000000000002"
let createdCourseId = null
const enrollmentId = randomUUID()
const attemptId = randomUUID()
const now = new Date()
const end = new Date(now.getTime() + 21 * 86_400_000).toISOString().slice(0, 10)
let originalActivation = null
let connected = false

const quiz = (title) => ({
  title,
  availableOn: "",
  latePenaltyPercent: 10,
  durationMinutes: 10,
  practice: true,
  questions: [{ prompt: `Question for ${title}`, options: ["A", "B"], correctOption: 0 }],
})
const lesson = (id, title) => ({ id, title, videoUrl: "", releaseAt: "", thumbnail: "", isPreview: false, materials: [], submodules: [] })
const content = [
  { id: "chapter-a", title: "Chapter A", duration: "", startAt: "", lessons: [lesson("lesson-a1", "Lesson A1"), lesson("lesson-a2", "Lesson A2")], liveClasses: [], quiz: quiz("Quiz A") },
  { id: "chapter-b", title: "Chapter B", duration: "", startAt: "", lessons: [lesson("lesson-b1", "Lesson B1")], liveClasses: [], quiz: quiz("Quiz B") },
]

async function publicCourses() {
  const response = await fetch(new URL("/api/courses", origin), { cache: "no-store" })
  if (!response.ok) throw new Error(`Public course catalog returned ${response.status}.`)
  return response.json()
}

async function api(path, method, body, cookie) {
  const response = await fetch(new URL(path, origin), { method, headers: { cookie, "content-type": "application/json" }, body: JSON.stringify(body) })
  return { status: response.status, body: await response.json().catch(() => null) }
}

try {
  await client.connect()
  connected = true
  originalActivation = (await client.query("SELECT value FROM site_settings WHERE key='learning-notification-activation'")).rows[0] ?? null
  const course = {
    title: "QA curriculum reordering",
    studentLevel: "HSC",
    category: "Economics",
    level: "Beginner",
    type: "Recorded",
    language: "English",
    description: "Synthetic local QA course only.",
    shortDescription: "Curriculum integrity QA.",
    instructor: "QA Instructor",
    batch: "Synthetic QA cohort",
    schedule: "On demand",
    kickoffAt: now.toISOString(),
    courseEndAt: end,
    publishAt: "",
    price: 1000,
    discount: 0,
    image: "/placeholder.svg",
    learningOutcomes: ["Test stable course records"],
    published: true,
    content,
  }
  const cookie = "economics_session=local-qa-admin-session-only"
  await publicCourses() // Prime the shared public-course data cache before the write.
  const created = await api("/api/admin/courses", "POST", course, cookie)
  if (created.status !== 201 || !created.body?.id) throw new Error(`Could not create synthetic QA course: ${created.status} ${JSON.stringify(created.body)}`)
  const id = created.body.id
  createdCourseId = id
  if (!(await publicCourses()).some((item) => item.id === id)) throw new Error("Creating a published course did not invalidate the public catalog cache.")
  await client.query(`INSERT INTO enrollments (id,user_id,course_id,completed_lesson_ids,completed_at)
    VALUES ($1,$2,$3,ARRAY['lesson-a1']::text[],NULL)`, [enrollmentId, studentId, id])
  await client.query(`INSERT INTO quiz_attempts (id,user_id,course_id,week_index,started_at,total_questions,quiz_snapshot)
    VALUES ($1,$2,$3,0,now(),1,$4::jsonb)`, [attemptId, studentId, id, JSON.stringify(content[0].quiz)])

  const reorder = [...content].reverse()
  const blocked = await api("/api/admin/courses", "PUT", { id, course: { ...created.body, content: reorder } }, cookie)
  if (blocked.status !== 409 || blocked.body?.code !== "QUIZ_ATTEMPT_INTEGRITY") throw new Error(`Attempted quiz reorder was not safely blocked: ${blocked.status} ${JSON.stringify(blocked.body)}`)

  const reorderLessons = structuredClone(content)
  reorderLessons[0].lessons.reverse()
  const updatedCourse = { ...created.body, title: "QA curriculum integrity updated", localized: { ...created.body.localized, title: { ...created.body.localized?.title, en: "QA curriculum integrity updated" } }, content: reorderLessons }
  const allowed = await api("/api/admin/courses", "PUT", { id, course: updatedCourse }, cookie)
  if (allowed.status !== 200) throw new Error(`Lesson-only reorder failed: ${allowed.status} ${JSON.stringify(allowed.body)}`)
  const updatedPublicItem = (await publicCourses()).find((item) => item.id === id)
  if (updatedPublicItem?.title !== updatedCourse.title) throw new Error(`Updating the public course cache returned ${JSON.stringify({ expected: updatedCourse.title, cached: updatedPublicItem?.title, api: allowed.body?.title })}.`)
  const persisted = await client.query(`SELECT c.data->'content' AS content, e.completed_lesson_ids, e.completed_at,
      (SELECT count(*)::int FROM quiz_attempts q WHERE q.course_id=c.id) AS attempts
    FROM courses c JOIN enrollments e ON e.course_id=c.id WHERE c.id=$1`, [id])
  const saved = persisted.rows[0]
  if (saved.content[0].lessons[0].id !== "lesson-a2" || !saved.completed_lesson_ids.includes("lesson-a1") || saved.completed_at !== null || saved.attempts !== 1) {
    throw new Error("Saving a lesson order changed enrollment completion or quiz-attempt records.")
  }
  const unauthorized = await api("/api/admin/courses", "PUT", { id, course: { ...created.body, content: reorderLessons } }, "")
  if (![401, 403].includes(unauthorized.status)) throw new Error(`Unauthenticated curriculum save returned ${unauthorized.status}.`)
  console.log("Curriculum integrity: PASS — lesson order persists; completed-lesson IDs, enrollment, and quiz attempt remain; moving an attempted quiz to another index is rejected; unauthenticated save is denied.")
} finally {
  if (connected) {
    if (createdCourseId) {
      const deleted = await fetch(new URL(`/api/admin/courses?id=${encodeURIComponent(createdCourseId)}`, origin), { method: "DELETE", headers: { cookie: "economics_session=local-qa-admin-session-only" } }).catch(() => null)
      if (deleted?.ok) {
        const absent = !(await publicCourses()).some((item) => item.id === createdCourseId)
        if (!absent) console.error("QA cleanup could not verify course-cache invalidation after delete.")
      } else {
        console.error("QA course cleanup route failed; using isolated test-database cleanup.")
        await client.query("DELETE FROM courses WHERE id=$1", [createdCourseId]).catch(() => undefined)
      }
      await client.query("DELETE FROM deleted_courses WHERE course_id=$1", [createdCourseId]).catch(() => undefined)
    }
    if (originalActivation) await client.query("INSERT INTO site_settings (key,value,updated_at) VALUES ('learning-notification-activation',$1::jsonb,now()) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value,updated_at=now()", [JSON.stringify(originalActivation.value)]).catch(() => undefined)
    else await client.query("DELETE FROM site_settings WHERE key='learning-notification-activation'").catch(() => undefined)
    await client.end()
  }
}
