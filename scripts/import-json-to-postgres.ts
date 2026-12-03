import { createHash } from "node:crypto"
import { readFile, readdir, stat } from "node:fs/promises"
import path from "node:path"
import { PrismaPg } from "@prisma/adapter-pg"
import { PrismaClient } from "@prisma/client"
import nextEnv from "@next/env"

nextEnv.loadEnvConfig(process.cwd())

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! })
const prisma = new PrismaClient({ adapter })
const dataDir = path.join(process.cwd(), "data")

async function json<T>(name: string, fallback: T): Promise<T> {
  try { return JSON.parse((await readFile(path.join(dataDir, name), "utf8")).replace(/^\uFEFF/, "")) as T }
  catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return fallback; throw error }
}

function date(value?: string | null) {
  if (!value) return null
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

async function main() {
  const [users, sessions, courses, deletedCourses, enrollments, assignmentsData, attempts, paymentData, landing, deliveries] = await Promise.all([
    json<any[]>("users.json", []), json<any[]>("sessions.json", []), json<any[]>("courses.json", []),
    json<string[]>("deleted-courses.json", []), json<any[]>("enrollments.json", []),
    json<any>("assignments.json", { assignments: [], submissions: [] }), json<any[]>("quiz-attempts.json", []),
    json<any>("payment-data.json", { settings: {}, requests: [] }), json<any>("landing-page.json", null),
    json<any>("notification-deliveries.json", { sent: [], read: {}, activatedAt: null }),
  ])
  const counts: Record<string, number> = {}
  const count = (name: string, value: number) => { counts[name] = value }

  await prisma.$transaction(async (tx) => {
    for (const user of users) {
      const normalizedEmail = String(user.email).toLowerCase()
      await tx.user.deleteMany({ where: { email: normalizedEmail, id: { not: user.id } } })
      await tx.user.upsert({ where: { id: user.id }, create: {
        id: user.id, name: user.name, email: normalizedEmail, passwordHash: user.passwordHash,
        role: user.role === "ADMIN" ? "ADMIN" : "STUDENT", accountStatus: user.accountStatus ?? (user.role === "ADMIN" ? "APPROVED" : "PENDING"),
        profileImage: user.profileImage ?? null, createdAt: date(user.createdAt) ?? new Date(),
      }, update: {
        name: user.name, email: normalizedEmail, passwordHash: user.passwordHash,
        role: user.role === "ADMIN" ? "ADMIN" : "STUDENT", accountStatus: user.accountStatus ?? (user.role === "ADMIN" ? "APPROVED" : "PENDING"),
        profileImage: user.profileImage ?? null,
      } })
    }
    count("users", users.length)

    for (const course of courses) await tx.course.upsert({ where: { id: course.id }, create: {
      id: course.id, title: course.title, category: course.category ?? "General", published: course.published !== false,
      publishAt: date(course.publishAt), featuredOrder: Number(course.featuredOrder ?? 0), data: course,
      createdAt: date(course.createdAt) ?? new Date(),
    }, update: {
      title: course.title, category: course.category ?? "General", published: course.published !== false,
      publishAt: date(course.publishAt), featuredOrder: Number(course.featuredOrder ?? 0), data: course,
    } })
    count("courses", courses.length)

    for (const session of sessions) {
      if (!users.some((user) => user.id === session.userId) || !session.token) continue
      await tx.session.upsert({ where: { id: session.id }, create: {
        id: session.id, userId: session.userId, tokenHash: createHash("sha256").update(session.token).digest("hex"),
        createdAt: date(session.createdAt) ?? new Date(), expiresAt: date(session.expiresAt) ?? new Date(0),
      }, update: { userId: session.userId, tokenHash: createHash("sha256").update(session.token).digest("hex"), expiresAt: date(session.expiresAt) ?? new Date(0) } })
    }
    count("sessions", sessions.length)

    for (const id of deletedCourses) await tx.deletedCourse.upsert({ where: { courseId: id }, create: { courseId: id }, update: {} })
    for (const row of enrollments) {
      if (!users.some((user) => user.id === row.userId) || !courses.some((course) => course.id === row.courseId)) continue
      await tx.enrollment.upsert({ where: { userId_courseId: { userId: row.userId, courseId: row.courseId } }, create: {
        userId: row.userId, courseId: row.courseId, completedLessonIds: row.completedLessonIds ?? [],
        createdAt: date(row.createdAt) ?? new Date(), completedAt: date(row.completedAt),
      }, update: { completedLessonIds: row.completedLessonIds ?? [], completedAt: date(row.completedAt) } })
    }
    count("enrollments", enrollments.length)

    for (const row of assignmentsData.assignments ?? []) {
      if (!courses.some((course) => course.id === row.courseId)) continue
      await tx.assignment.upsert({ where: { id: row.id }, create: {
        id: row.id, courseId: row.courseId, title: row.title, description: row.description ?? "", dueDate: date(row.dueDate) ?? new Date(),
        maxMarks: Number(row.maxMarks ?? 0), latePenaltyPercent: Number(row.latePenaltyPercent ?? 10), maxFileSizeMb: Number(row.maxFileSizeMb ?? 10),
        createdAt: date(row.createdAt) ?? new Date(), updatedAt: date(row.updatedAt) ?? date(row.createdAt) ?? new Date(),
      }, update: { title: row.title, description: row.description ?? "", dueDate: date(row.dueDate) ?? new Date(), maxMarks: Number(row.maxMarks ?? 0), latePenaltyPercent: Number(row.latePenaltyPercent ?? 10), maxFileSizeMb: Number(row.maxFileSizeMb ?? 10) } })
    }
    count("assignments", (assignmentsData.assignments ?? []).length)

    for (const row of assignmentsData.submissions ?? []) {
      if (!users.some((user) => user.id === row.studentId) || !(assignmentsData.assignments ?? []).some((item: any) => item.id === row.assignmentId)) continue
      await tx.assignmentSubmission.upsert({ where: { id: row.id }, create: {
        id: row.id, assignmentId: row.assignmentId, studentId: row.studentId, answer: row.answer ?? null,
        fileKey: row.fileKey ?? null, fileName: row.fileName ?? null, fileSize: row.fileSize ?? null,
        submittedAt: date(row.submittedAt) ?? new Date(), marks: row.marks ?? null, rawMarks: row.rawMarks ?? null,
        isLate: row.isLate ?? false, latePenaltyPercent: row.latePenaltyPercent ?? null,
        feedback: row.feedback ?? "", evaluatedAt: date(row.evaluatedAt),
      }, update: { answer: row.answer ?? null, marks: row.marks ?? null, rawMarks: row.rawMarks ?? null, feedback: row.feedback ?? "", evaluatedAt: date(row.evaluatedAt) } })
    }
    count("assignmentSubmissions", (assignmentsData.submissions ?? []).length)

    for (const row of attempts) {
      if (!users.some((user) => user.id === row.userId) || !courses.some((course) => course.id === row.courseId)) continue
      await tx.quizAttempt.upsert({ where: { userId_courseId_weekIndex: { userId: row.userId, courseId: row.courseId, weekIndex: row.weekIndex } }, create: {
        userId: row.userId, courseId: row.courseId, weekIndex: row.weekIndex, startedAt: date(row.startedAt) ?? new Date(), submittedAt: date(row.submittedAt),
        answers: row.answers ?? [], score: row.score ?? null, rawScore: row.rawScore ?? null, isLate: row.isLate ?? false,
        latePenaltyPercent: row.latePenaltyPercent ?? null, totalQuestions: row.totalQuestions ?? 0, quizSnapshot: row.quizSnapshot ?? undefined,
      }, update: { submittedAt: date(row.submittedAt), answers: row.answers ?? [], score: row.score ?? null, rawScore: row.rawScore ?? null, isLate: row.isLate ?? false, quizSnapshot: row.quizSnapshot ?? undefined } })
    }
    count("quizAttempts", attempts.length)

    for (const [provider, settings] of Object.entries(paymentData.settings ?? {})) {
      const value = settings as any
      await tx.paymentMethodSetting.upsert({ where: { provider }, create: { provider, number: value.number ?? "", qrKey: value.qrKey || null, qrMimeType: value.qrMimeType || null, updatedAt: new Date() }, update: { number: value.number ?? "", qrKey: value.qrKey || null, qrMimeType: value.qrMimeType || null, updatedAt: new Date() } })
    }
    for (const row of paymentData.requests ?? []) {
      if (!users.some((user) => user.id === row.studentId) || !courses.some((course) => course.id === row.courseId)) continue
      await tx.paymentRequest.upsert({ where: { id: row.id }, create: {
        id: row.id, studentId: row.studentId, courseId: row.courseId, provider: row.provider, transactionId: row.transactionId,
        reference: row.reference, amount: row.amount, submittedAt: date(row.submittedAt) ?? new Date(), status: row.status ?? "pending",
        reviewedAt: date(row.reviewedAt), reviewedBy: row.reviewedBy ?? null,
      }, update: { status: row.status ?? "pending", reviewedAt: date(row.reviewedAt), reviewedBy: row.reviewedBy ?? null } })
    }
    count("paymentRequests", (paymentData.requests ?? []).length)

    if (landing) await tx.landingPageConfiguration.upsert({ where: { id: 1 }, create: { id: 1, settings: landing, updatedAt: new Date() }, update: { settings: landing, updatedAt: new Date() } })
    for (const eventKey of deliveries.sent ?? []) await tx.emailDelivery.upsert({ where: { eventKey }, create: { eventKey }, update: {} })
    for (const eventKey of deliveries.sent ?? []) {
      const parts = String(eventKey).split(":")
      const recipientId = parts.at(-1)
      if (!recipientId || !users.some((user) => user.id === recipientId)) continue
      await tx.notificationDelivery.upsert({ where: { eventKey }, create: {
        eventKey, recipientId, eventType: parts[0] ?? "unknown", courseId: courses.some((course) => course.id === parts[1]) ? parts[1] : null,
        activatedAt: date(deliveries.activatedAt) ?? new Date(), readAt: (deliveries.read?.[recipientId] ?? []).some((key: string) => eventKey.includes(key)) ? new Date() : null,
      }, update: {} })
    }
    for (const [recipientId, readKeys] of Object.entries(deliveries.read ?? {})) {
      if (!users.some((user) => user.id === recipientId)) continue
      for (const key of readKeys as string[]) {
        const eventKey = `${key}:${recipientId}`
        await tx.notificationDelivery.upsert({ where: { eventKey }, create: {
          eventKey, recipientId, eventType: String(key).split(":", 1)[0].slice(0, 30),
          activatedAt: date(deliveries.activatedAt) ?? new Date(), readAt: new Date(),
        }, update: { readAt: new Date() } })
      }
    }
    count("notificationDeliveryKeys", (deliveries.sent ?? []).length)
  }, { timeout: 120_000 })

  const assetFolders = [
    ["uploads", "course-material"], ["site-images", "site-image"],
    ["payment-qr", "payment-qr"], ["assignment-submissions", "assignment-submission"],
  ] as const
  let assetCount = 0
  for (const [folder, purpose] of assetFolders) {
    const directory = path.join(dataDir, folder)
    let names: string[]
    try { names = await readdir(directory) } catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") continue; throw error }
    for (const name of names) {
      if (!/^[0-9a-f-]{36}\.[a-z0-9]+$/i.test(name)) continue
      const filePath = path.join(directory, name)
      const details = await stat(filePath)
      const extension = path.extname(name).toLowerCase()
      const mimeType = ({ ".pdf": "application/pdf", ".mp4": "video/mp4", ".webm": "video/webm", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".txt": "text/plain", ".doc": "application/msword", ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document" } as Record<string, string>)[extension] ?? "application/octet-stream"
      await prisma.storedAsset.upsert({ where: { storageKey: `${folder}/${name}` }, create: {
        id: name.slice(0, 36), storageKey: `${folder}/${name}`, originalName: name, mimeType, sizeBytes: details.size, purpose,
      }, update: { sizeBytes: details.size, mimeType, purpose } })
      assetCount += 1
    }
  }
  count("storedAssets", assetCount)

  console.log(JSON.stringify(counts, null, 2))
}

main().catch((error) => { console.error("JSON import failed:", error instanceof Error ? error.message : "unknown error"); process.exitCode = 1 }).finally(() => prisma.$disconnect())
