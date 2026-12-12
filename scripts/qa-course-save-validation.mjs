import pg from "pg"
import { chromium } from "@playwright/test"

const databaseUrl = process.env.DATABASE_URL
const origin = process.argv[2]
if (!databaseUrl || !origin) throw new Error("Set an isolated DATABASE_URL and pass the local app origin.")
const database = new URL(databaseUrl)
if (!new Set(["127.0.0.1", "localhost", "::1", "[::1]"]).has(database.hostname) || !/(^|[-_])test($|[-_])/i.test(database.pathname)) {
  throw new Error("Refusing course-save QA against a non-local test database.")
}
if (!new Set(["127.0.0.1", "localhost", "::1"]).has(new URL(origin).hostname)) throw new Error("Course-save QA only accepts a local app origin.")

const client = new pg.Client({ connectionString: databaseUrl })
const cookie = "economics_session=local-qa-admin-session-only"
const syntheticPrefix = "QA save validation"
let courseId = null
let assignmentId = null
let connected = false

async function api(method, body, requestCookie = cookie) {
  const response = await fetch(new URL("/api/admin/courses", origin), {
    method,
    headers: { cookie: requestCookie, "content-type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  return { status: response.status, body: await response.json().catch(() => null) }
}

async function assignmentApi(method, body) {
  const response = await fetch(new URL("/api/assignments", origin), {
    method,
    headers: { cookie, "content-type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  return { status: response.status, body: await response.json().catch(() => null) }
}

function expectStatus(result, status, label) {
  if (result.status !== status) throw new Error(`${label} returned HTTP ${result.status}: ${JSON.stringify(result.body)}`)
}

function courseContent() {
  return [{
    id: "qa-save-week-1", title: "QA week 1", duration: "", startAt: "",
    lessons: [{ id: "qa-save-lesson-1", title: "QA lesson", videoUrl: "", releaseAt: "", thumbnail: "", isPreview: true, materials: [], submodules: [] }],
    liveClasses: [],
    quiz: { title: "QA quiz", availableOn: "", deadlineAt: "", latePenaltyPercent: 10, durationMinutes: 10, practice: true,
      questions: [{ prompt: "Original synthetic MCQ?", options: ["Option A", "Option B"], correctOption: 0 }] },
  }]
}

try {
  await client.connect()
  connected = true
  const start = new Date(Date.now() + 86_400_000).toISOString()
  const end = new Date(Date.now() + 15 * 86_400_000).toISOString().slice(0, 10)
  const course = {
    title: `${syntheticPrefix} title`, studentLevel: "HSC", whatsappGroupUrl: "", category: "Economics",
    level: "Beginner", type: "Recorded", language: "English", description: "Synthetic isolated QA record.",
    shortDescription: "Course-save regression test.", instructor: "QA Instructor", duration: "", batch: "QA cohort",
    schedule: "", supportClassSchedule: "", liveClassDays: [], supportClassDays: [], seatCapacity: null,
    enrollmentOpen: true, kickoffAt: start, courseEndAt: end, publishAt: "", reviewOpenAt: "",
    price: 1000, discount: 0, featuredOrder: 0, image: "/placeholder.svg", learningOutcomes: ["QA save persistence"],
    published: false, content: courseContent(),
  }

  const created = await api("POST", course)
  expectStatus(created, 201, "Create synthetic course")
  if (!created.body?.id) throw new Error("Create response did not include a course ID.")
  courseId = created.body.id
  let current = created.body

  async function update(patch, label, expectedStatus = 200) {
    const result = await api("PUT", { id: courseId, course: { ...current, ...patch } })
    expectStatus(result, expectedStatus, label)
    if (expectedStatus === 200) current = result.body
    return result
  }

  await update({ image: "/api/course-images/qa-save-validation.jpg" }, "Thumbnail-only update")
  await update({ title: `${syntheticPrefix} edited`, description: "Synthetic description persisted." }, "Title and description update")
  await update({ price: 1500, discount: 20 }, "Price and discount update")
  await update({ enrollmentOpen: false }, "Enrollment toggle update")
  const content = structuredClone(current.content)
  content[0].title = "QA edited chapter"
  content[0].lessons[0].title = "QA edited lesson"
  content[0].quiz.title = "QA edited quiz"
  content[0].quiz.questions[0].prompt = "Updated synthetic MCQ?"
  await update({ content }, "Chapter, lesson, MCQ, and quiz update")

  const assignment = await assignmentApi("POST", {
    title: "QA synthetic assignment", description: "Synthetic assignment description.", courseId,
    dueDate: "2026-12-20 10:00 PM", maxMarks: 20, latePenaltyPercent: 10, maxFileSizeMb: 5,
  })
  expectStatus(assignment, 201, "Create synthetic assignment")
  assignmentId = assignment.body?.id
  if (!assignmentId) throw new Error("Assignment create response did not include an ID.")
  const assignmentUpdate = await assignmentApi("PUT", { ...assignment.body, title: "QA synthetic assignment edited", maxMarks: 25 })
  expectStatus(assignmentUpdate, 200, "Update synthetic assignment")

  // Simulate an existing legacy row with recurring days and a schedule the current parser cannot interpret.
  await client.query(`UPDATE courses
    SET data = jsonb_set(jsonb_set(data, '{schedule}', to_jsonb($2::text)), '{liveClassDays}', $3::jsonb), updated_at = now()
    WHERE id = $1`, [courseId, "Saturday evening", JSON.stringify([1])])
  const refreshed = await api("GET")
  expectStatus(refreshed, 200, "Reload synthetic course")
  current = refreshed.body.find((item) => item.id === courseId)
  if (!current || current.schedule !== "Saturday evening" || current.liveClassDays?.[0] !== 1) throw new Error("Could not verify the synthetic legacy schedule fixture.")

  await update({ image: "/api/course-images/qa-save-validation-replaced.jpg", enrollmentOpen: true }, "Unrelated update with unchanged legacy schedule")
  const rejected = await update({ schedule: "Saturday afternoon" }, "Changed invalid recurring schedule", 400)
  if (rejected.body?.code !== "INVALID_LIVE_CLASS_SCHEDULE") throw new Error("Invalid schedule did not return the actionable validation code.")
  const bengaliRejected = await api("PUT", { id: courseId, course: { ...current, schedule: "Saturday afternoon" } }, `${cookie}; economics-language=bn`)
  expectStatus(bengaliRejected, 400, "Invalid recurring schedule in Bengali")
  if (!bengaliRejected.body?.error?.startsWith("নিয়মিত লাইভ ক্লাসের দিন")) throw new Error("Schedule validation response was not localized to Bengali.")

  const browser = await chromium.launch({ headless: true })
  try {
    const context = await browser.newContext()
    await context.addCookies([
      { name: "economics_session", value: "local-qa-admin-session-only", url: origin },
      { name: "economics-language", value: "en", url: origin },
    ])
    const page = await context.newPage()
    await page.goto(new URL("/admin", origin).toString(), { waitUntil: "networkidle" })
    await page.getByText("Loading secure admin data...").waitFor({ state: "hidden", timeout: 30_000 })
    await page.getByText(current.title, { exact: true }).waitFor({ state: "visible", timeout: 10_000 }).catch(async () => {
      throw new Error(`Synthetic course title did not appear in the admin catalog. Page text: ${(await page.locator("body").innerText()).slice(0, 1200)}`)
    })
    const row = page.getByText(current.title, { exact: true }).locator("xpath=../..")
    await row.getByRole("button", { name: "Edit", exact: true }).click()
    await page.getByLabel("Course title · English").fill(`${syntheticPrefix} browser title`)
    await page.getByRole("button", { name: "Save course changes", exact: true }).click()
    await page.getByRole("status").filter({ hasText: "Course updated." }).waitFor()
    current = (await api("GET")).body.find((item) => item.id === courseId)

    const editedRow = page.getByText(current.title, { exact: true }).locator("xpath=../..")
    await editedRow.getByRole("button", { name: "Edit", exact: true }).click()
    const titleInput = page.getByLabel("Course title · English")
    const unsavedTitle = `${syntheticPrefix} unsaved title`
    await titleInput.fill(unsavedTitle)
    await page.getByLabel("Start time").fill("22:00")
    await page.getByRole("button", { name: "Save course changes", exact: true }).click()
    const failureDialog = page.getByRole("dialog")
    await failureDialog.waitFor({ state: "visible" })
    if (!(await failureDialog.getByText(/valid start and end time|time range/i).first().isVisible())) throw new Error("The failed course save did not show the server's actionable reason in the global error popup.")
    await failureDialog.getByRole("button", { name: "Go to field" }).click()
    await failureDialog.waitFor({ state: "hidden" })
    const scheduleError = page.locator("#course-live-time-error")
    await scheduleError.waitFor({ state: "visible" })
    if (!(await page.getByLabel("Start time").evaluate((element) => element === document.activeElement))) throw new Error("Invalid schedule did not focus the offending time field.")
    if (!(await titleInput.isVisible()) || await titleInput.inputValue() !== unsavedTitle) throw new Error("Unsaved title changes were lost after a rejected save.")
    if (!(await page.locator("button").filter({ hasText: "Save course changes" }).isVisible())) throw new Error("The course editor closed after a rejected save.")
    if (await page.getByRole("status").filter({ hasText: "Course updated." }).count()) throw new Error("A rejected save displayed a success notification.")

    await context.addCookies([{ name: "economics-language", value: "bn", url: origin }])
    await page.evaluate(() => localStorage.setItem("economics-studies-theme", "light"))
    await page.reload({ waitUntil: "networkidle" })
    if (await page.evaluate(() => document.documentElement.classList.contains("dark"))) throw new Error("The Bengali validation check did not load in light mode.")
    const bengaliRow = page.getByText(current.title, { exact: true }).locator("xpath=../..")
    await bengaliRow.getByRole("button", { name: "সম্পাদনা", exact: true }).click()
    const bengaliTitle = page.locator('input[name="title"]').first()
    await bengaliTitle.fill(`${syntheticPrefix} Bengali unsaved title`)
    await page.locator("#schedule").fill("22:00")
    const editorForm = page.locator("form").filter({ has: page.locator("#schedule") })
    await editorForm.locator('button[type="submit"]').click()
    const bengaliDialog = page.getByRole("dialog")
    await bengaliDialog.waitFor({ state: "visible" })
    await bengaliDialog.getByText(/নিয়মিত লাইভ ক্লাস|শুরুর|শেষের সময়/).first().waitFor({ state: "visible" })
    await bengaliDialog.getByRole("button", { name: /সমস্যার ঘরে যান/ }).click()
    await bengaliDialog.waitFor({ state: "hidden" })
    if (await bengaliTitle.inputValue() !== `${syntheticPrefix} Bengali unsaved title`) throw new Error("Bengali invalid-save feedback cleared the unsaved title.")
    if (!(await editorForm.locator('button[type="submit"]').isVisible())) throw new Error("The editor closed after a rejected Bengali save.")
    await context.close()
  } finally {
    await browser.close()
  }

  await update({ schedule: "22:00-23:30" }, "Valid 24-hour schedule normalization")
  if (current.schedule !== "10:00 PM–11:30 PM") throw new Error(`Valid range did not normalize consistently: ${current.schedule}`)
  await update({ schedule: "", liveClassDays: [] }, "Optional schedule when live classes are disabled")
  await update({ title: `${syntheticPrefix} persisted` }, "Repeated save")

  const persisted = await client.query(`SELECT data->>'title' AS title, data->>'image' AS image, data->>'schedule' AS schedule,
    (data->>'price')::numeric AS price, (data->>'discount')::numeric AS discount, (data->>'enrollmentOpen')::boolean AS enrollment_open
    FROM courses WHERE id=$1`, [courseId])
  const row = persisted.rows[0]
  if (!row || row.title !== current.title || row.image !== current.image || row.schedule !== "" || Number(row.price) !== 1500 || Number(row.discount) !== 20 || row.enrollment_open !== true) {
    throw new Error("Database persistence verification did not match the last successful synthetic update.")
  }
  const assignmentPersisted = await client.query("SELECT title,max_marks FROM assignments WHERE id=$1", [assignmentId])
  if (assignmentPersisted.rows[0]?.title !== "QA synthetic assignment edited" || Number(assignmentPersisted.rows[0]?.max_marks) !== 25) throw new Error("Assignment update did not persist in the isolated database.")
  console.log("Course-save integration: PASS — thumbnail-only, title/description, price/discount, enrollment, chapter/lesson/MCQ/quiz, assignment create/update, unchanged legacy schedule, invalid/valid schedule, optional live schedule, repeated save, DB persistence, and actual admin UI error/focus/preserved editor behavior.")
} finally {
  if (assignmentId) {
    const deleted = await fetch(new URL(`/api/assignments/${encodeURIComponent(assignmentId)}`, origin), { method: "DELETE", headers: { cookie } }).catch(() => null)
    if (!deleted?.ok && connected) await client.query("DELETE FROM assignments WHERE id=$1", [assignmentId]).catch(() => undefined)
  }
  if (courseId) {
    const deleted = await fetch(new URL(`/api/admin/courses?id=${encodeURIComponent(courseId)}`, origin), { method: "DELETE", headers: { cookie } }).catch(() => null)
    if (!deleted?.ok) {
      console.error("Synthetic QA course API cleanup failed; attempting cleanup in the isolated test database.")
      if (connected) await client.query("DELETE FROM courses WHERE id=$1", [courseId]).catch(() => undefined)
      if (connected) await client.query("DELETE FROM deleted_courses WHERE course_id=$1", [courseId]).catch(() => undefined)
    }
  }
  if (connected) await client.end()
}
