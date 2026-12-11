import { expect, test } from "@playwright/test"
import { deflateSync } from "node:zlib"
import { prisma } from "../lib/prisma"

const adminEmail = process.env.ADMIN_EMAIL
const adminPassword = process.env.ADMIN_PASSWORD
const databaseUrl = process.env.DATABASE_URL
if (!adminEmail || !adminPassword || !databaseUrl) throw new Error("Course thumbnail QA requires local QA admin credentials and DATABASE_URL.")
const database = new URL(databaseUrl)
if (!(database.hostname === "127.0.0.1" || database.hostname === "localhost" || database.hostname === "::1") || !/(^|[-_])test($|[-_])/i.test(database.pathname)) {
  throw new Error("Refusing thumbnail QA against a remote database or a database without 'test' in its name.")
}

function png(r: number, g: number, b: number) {
  const chunk = (type: string, data: Buffer) => {
    const name = Buffer.from(type)
    const payload = Buffer.concat([name, data])
    let crc = 0xffffffff
    for (const value of payload) {
      crc ^= value
      for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
    }
    const result = Buffer.alloc(8 + data.length + 4)
    result.writeUInt32BE(data.length, 0)
    name.copy(result, 4)
    data.copy(result, 8)
    result.writeUInt32BE((crc ^ 0xffffffff) >>> 0, 8 + data.length)
    return result
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(2, 0)
  header.writeUInt32BE(2, 4)
  header[8] = 8
  header[9] = 6
  const row = Buffer.from([0, r, g, b, 255, r, g, b, 255])
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(Buffer.concat([row, row]))),
    chunk("IEND", Buffer.alloc(0)),
  ])
}

test("admin can upload, replace, persist, preview and refresh a course thumbnail", async ({ page, browser, baseURL }) => {
  test.setTimeout(60_000)
  const login = await page.request.post("/api/auth/login", { data: { email: adminEmail, password: adminPassword, role: "ADMIN" } })
  expect(login.status()).toBe(200)
  await page.context().addCookies([{ name: "economics-language", value: "en", url: baseURL! }])

  const title = `QA thumbnail replacement ${Date.now()}`
  const initial = {
    title,
    studentLevel: "HSC",
    whatsappGroupUrl: "",
    category: "Economics",
    level: "Beginner",
    type: "Recorded",
    language: "English",
    description: "Synthetic thumbnail QA course.",
    shortDescription: "Synthetic thumbnail QA.",
    instructor: "QA Instructor",
    duration: "1 weeks",
    batch: "QA batch",
    schedule: "On-demand",
    supportClassSchedule: "",
    liveClassDays: [],
    supportClassDays: [],
    seatCapacity: null,
    enrollmentOpen: true,
    reviewOpenAt: "",
    kickoffAt: "2026-12-12T00:00:00.000Z",
    courseEndAt: "2026-12-19",
    publishAt: "",
    price: 123,
    discount: 0,
    featuredOrder: 0,
    image: "/showcase/library-study.jpg",
    learningOutcomes: [],
    published: true,
    localized: {
      version: 1,
      title: { en: title, bn: title },
      category: { en: "Economics", bn: "Economics" },
      shortDescription: { en: "Synthetic thumbnail QA.", bn: "Synthetic thumbnail QA." },
      description: { en: "Synthetic thumbnail QA course.", bn: "Synthetic thumbnail QA course." },
      batchName: { en: "QA batch", bn: "QA batch" },
    },
    content: [{ title: "Week 1", duration: "", startAt: "", lessons: [{ title: "QA lesson", videoUrl: "", releaseAt: "", thumbnail: "", isPreview: false, materials: [], submodules: [] }], liveClasses: [] }],
  }
  const created = await page.request.post("/api/admin/courses", { data: initial })
  expect(created.status()).toBe(201)
  const createdCourse = await created.json() as { id: string }
  let savedCourseId: string | null = createdCourse.id
  let studentUserId: string | null = null
  let studentContext: Awaited<ReturnType<typeof browser.newContext>> | null = null

  try {
    await page.goto("/admin", { waitUntil: "networkidle" })
    const row = page.getByText(title, { exact: true }).locator("xpath=../..")
    await row.getByRole("button", { name: "Edit", exact: true }).click()
    const imageField = page.getByLabel("Course thumbnail URL")
    await expect(imageField).toHaveValue(initial.image)

    const upload = page.getByLabel("Upload or replace thumbnail")
    await upload.setInputFiles({ name: "thumbnail-first.png", mimeType: "image/png", buffer: png(190, 80, 35) })
    await expect(page.getByText(/Thumbnail uploaded\. Save the course/)).toBeVisible()
    const firstUrl = await imageField.inputValue()
    expect(firstUrl).toMatch(/^\/api\/site-images\/[0-9a-f-]{36}\.png$/i)
    const preview = page.getByAltText("Course thumbnail preview")
    await expect(preview).toHaveAttribute("src", firstUrl)
    await expect.poll(() => preview.evaluate((image) => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)

    await upload.setInputFiles({ name: "invalid-thumbnail.png", mimeType: "image/png", buffer: Buffer.from("not an image") })
    await expect(page.getByText(/selected file does not contain a valid image/i)).toBeVisible()
    await expect(imageField).toHaveValue(firstUrl)

    await upload.setInputFiles({ name: "thumbnail-second.png", mimeType: "image/png", buffer: png(25, 125, 210) })
    await expect(page.getByText(/Thumbnail uploaded\. Save the course/)).toBeVisible()
    const secondUrl = await imageField.inputValue()
    expect(secondUrl).not.toBe(firstUrl)
    await expect(preview).toHaveAttribute("src", secondUrl)
    await expect.poll(() => preview.evaluate((image) => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)

    await page.locator("label").filter({ hasText: "Accept new enrollments." }).getByRole("checkbox").uncheck()
    await page.getByRole("button", { name: "Save course changes", exact: true }).click()
    await expect(page.getByText("Course updated.", { exact: true })).toBeVisible()

    const adminCourses = await page.request.get("/api/admin/courses")
    const persisted = (await adminCourses.json() as Array<Record<string, unknown>>).find((course) => course.id === createdCourse.id)
    expect(persisted?.image).toBe(secondUrl)
    expect(persisted?.title).toBe(title)
    expect(persisted?.price).toBe(123)
    expect(persisted?.instructor).toBe("QA Instructor")
    expect(persisted?.enrollmentOpen).toBe(false)

    let publicImage = ""
    for (let attempt = 0; attempt < 4; attempt++) {
      const response = await page.request.get("/api/courses")
      const courses = await response.json() as Array<{ id: string; image: string }>
      publicImage = courses.find((course) => course.id === createdCourse.id)?.image ?? ""
      if (publicImage === secondUrl) break
      await page.waitForTimeout(300)
    }
    expect(publicImage).toBe(secondUrl)

    await page.goto("/", { waitUntil: "domcontentloaded" })
    await expect(page).toHaveURL(/\/courses$/)
    await expect(page.locator(`img[src="${secondUrl}"]`).last()).toBeVisible()

    await page.goto("/admin", { waitUntil: "networkidle" })
    await page.reload({ waitUntil: "networkidle" })
    const reopenedRow = page.getByText(title, { exact: true }).locator("xpath=../..")
    await reopenedRow.getByRole("button", { name: "Edit", exact: true }).click()
    await expect(imageField).toHaveValue(secondUrl)
    await expect(preview).toHaveAttribute("src", secondUrl)

    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(`/courses/${createdCourse.id}`, { waitUntil: "networkidle" })
    await expect(page.locator(`img[src="${secondUrl}"]`).last()).toBeVisible()
    await page.setViewportSize({ width: 1366, height: 900 })
    await page.reload({ waitUntil: "networkidle" })
    await expect(page.locator(`img[src="${secondUrl}"]`).last()).toBeVisible()

    const nonce = `${Date.now()}-${Math.random().toString(16).slice(2)}`
    const registration = await page.request.post("/api/auth/register", { data: { name: "QA Thumbnail Student", email: `qa-thumbnail-${nonce}@example.test`, phoneNumber: `+8801${nonce.replace(/\D/g, "").slice(-9)}`, password: "QA-thumbnail-password-2026" } })
    expect(registration.status()).toBe(200)
    studentUserId = ((await registration.json()) as { user: { id: string } }).user.id
    await prisma.enrollment.create({ data: { userId: studentUserId, courseId: createdCourse.id } })

    studentContext = await browser.newContext({ baseURL })
    const studentLogin = await studentContext.request.post("/api/auth/login", { data: { email: `qa-thumbnail-${nonce}@example.test`, password: "QA-thumbnail-password-2026", role: "STUDENT" } })
    expect(studentLogin.status()).toBe(200)
    const studentPage = await studentContext.newPage()
    await studentPage.setViewportSize({ width: 390, height: 844 })
    await studentPage.goto("/dashboard/my-courses", { waitUntil: "domcontentloaded" })
    await expect(studentPage.locator(`img[src="${secondUrl}"]`).last()).toBeVisible()
    await expect.poll(() => studentPage.locator(`img[src="${secondUrl}"]`).last().evaluate((image) => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
    await studentPage.close()

    // Existing /api/course-images URLs are mutable and cached. Confirm the database update
    // timestamp creates a new public image URL after reusing the same storage key.
    await page.goto("/admin", { waitUntil: "networkidle" })
    const cacheRow = page.getByText(title, { exact: true }).locator("xpath=../..")
    await cacheRow.getByRole("button", { name: "Edit", exact: true }).click()
    const reusedImageUrl = "/api/course-images/00000000-0000-4000-8000-000000000001.jpg"
    await imageField.fill(reusedImageUrl)
    await page.getByRole("button", { name: "Save course changes", exact: true }).click()
    await expect(page.getByText("Course updated.", { exact: true })).toBeVisible()
    await page.goto(`/courses/${createdCourse.id}`, { waitUntil: "networkidle" })
    await expect.poll(async () => {
      const images = await page.locator("img").evaluateAll((nodes) => nodes.map((node) => (node as HTMLImageElement).getAttribute("src") ?? ""))
      return images.some((src) => src.startsWith(`${reusedImageUrl}?v=`))
    }).toBe(true)
  } finally {
    await studentContext?.close()
    if (studentUserId) {
      await prisma.enrollment.deleteMany({ where: { userId: studentUserId } })
      await prisma.user.deleteMany({ where: { id: studentUserId } })
      studentUserId = null
    }
    if (savedCourseId) {
      const deleted = await page.request.delete(`/api/admin/courses?id=${encodeURIComponent(savedCourseId)}`)
      expect(deleted.status()).toBe(200)
      savedCourseId = null
    }
  }
})
