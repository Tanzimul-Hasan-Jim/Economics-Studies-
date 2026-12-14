import crypto from "crypto"
import { after, NextResponse } from "next/server"
import { z } from "zod"
import { isGoogleDriveImageShareLink } from "@/lib/google-drive"

import { getCurrentUser } from "@/lib/auth"
import { boundedJsonError, readBoundedJson } from "@/lib/request-guards"
import { courses as catalogCourses } from "@/lib/site-data"
import { deleteOwnedCourse, getCourses, isWhatsAppGroupInviteUrl, localizedCourseContentSchema, saveOwnedCourse, type ManagedCourse } from "@/lib/course-store"
import { dispatchCourseNotifications } from "@/lib/course-notifications"
import { getDeadlineTimestamp } from "@/lib/grading"
import { getCourseCalendarDayGap, getCourseDurationWeeksBetween } from "@/lib/course-schedule"
import { parseGoogleDriveFileId, verifyPublicDriveFile } from "@/lib/google-drive"
import { formatLiveClassConflict, normalizeRoutineTimeRange, routineScheduleChanged, shouldValidateRoutineTimeRange } from "@/lib/instructor-schedule"
import { synchronizeCourseText } from "@/lib/course-text"
import { submitIndexNowUrls } from "@/lib/indexnow"

export const dynamic = "force-dynamic"

const localizedTextSchema = z.object({ en: z.string().trim().max(5000).optional(), bn: z.string().trim().max(5000).optional() }).strict()
const lessonSchema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  title: z.string().trim().min(1).max(200),
  localizedTitle: localizedTextSchema.optional(),
  videoUrl: z.string().trim().refine((value) => !value || value.startsWith("/api/materials/") || /^https?:\/\//i.test(value), "Provide a valid video URL.").optional().default(""),
  releaseAt: z.string().trim().refine((value) => !value || !Number.isNaN(Date.parse(value)), "Enter a valid video release date and time.").optional().default(""),
  thumbnail: z.string().trim().refine((value) => !value || value.startsWith("/api/course-images/") || value.startsWith("/") && !value.startsWith("//") || /^https?:\/\//i.test(value), "Provide a valid lesson thumbnail.").refine((value) => !/drive\.google\.com/i.test(value) || Boolean(parseGoogleDriveFileId(value)), "Enter a valid Google Drive image sharing link for the thumbnail.").optional().default(""),
  isPreview: z.boolean().optional().default(false),
  materials: z.array(z.object({
    name: z.string().trim().min(1).max(200),
    localizedName: localizedTextSchema.optional(),
    url: z.string().trim().refine((value) => value.startsWith("/api/materials/") || /^https?:\/\//i.test(value), "Provide a valid material URL.").refine((value) => !/drive\.google\.com/i.test(value) || Boolean(parseGoogleDriveFileId(value)), "Enter a valid Google Drive PDF sharing link for notes."),
    type: z.string().trim().min(1).max(50),
  })).default([]),
  submodules: z.array(z.object({
    id: z.string().trim().min(1).max(100).optional(),
    title: z.string().trim().min(1).max(200),
    localizedTitle: localizedTextSchema.optional(),
    videoUrl: z.string().trim().refine((value) => !value || value.startsWith("/api/materials/") || /^https?:\/\//i.test(value), "Provide a valid video URL.").optional().default(""),
    releaseAt: z.string().trim().refine((value) => !value || !Number.isNaN(Date.parse(value)), "Enter a valid video release date and time.").optional().default(""),
    thumbnail: z.string().trim().refine((value) => !value || value.startsWith("/api/course-images/") || value.startsWith("/") && !value.startsWith("//") || /^https?:\/\//i.test(value), "Provide a valid lesson thumbnail.").refine((value) => !/drive\.google\.com/i.test(value) || Boolean(parseGoogleDriveFileId(value)), "Enter a valid Google Drive image sharing link for the thumbnail.").optional().default(""),
    materials: z.array(z.object({
      name: z.string().trim().min(1).max(200),
      localizedName: localizedTextSchema.optional(),
      url: z.string().trim().refine((value) => value.startsWith("/api/materials/") || /^https?:\/\//i.test(value), "Provide a valid material URL.").refine((value) => !/drive\.google\.com/i.test(value) || Boolean(parseGoogleDriveFileId(value)), "Enter a valid Google Drive PDF sharing link for notes."),
      type: z.string().trim().min(1).max(50),
    })).default([]),
  })).default([]),
})
const quizSchema = z.object({
  title: z.string().trim().min(1).max(160),
  localizedTitle: localizedTextSchema.optional(),
  availableOn: z.string().date().or(z.literal("")).default(""),
  deadlineAt: z.string().trim().refine((value) => !value || getDeadlineTimestamp(value) !== null, "Enter a valid quiz deadline in Dhaka time.").default(""),
  latePenaltyPercent: z.number().finite().min(0).max(100).default(10),
  durationMinutes: z.number().int().min(1).max(240),
  practice: z.boolean().default(false),
  questions: z.array(z.object({
    prompt: z.string().trim().min(1).max(1000),
    localizedPrompt: localizedTextSchema.optional(),
    options: z.array(z.string().trim().min(1).max(300)).min(2).max(6),
    localizedOptions: z.object({ en: z.array(z.string().max(300)).max(6).optional(), bn: z.array(z.string().max(300)).max(6).optional() }).strict().optional(),
    correctOption: z.number().int().min(0),
    explanation: z.string().trim().max(2000).optional().default(""),
    localizedExplanation: localizedTextSchema.optional(),
    stimulusImageUrl: z.string().trim().max(2000).optional().default("").refine((value) => !value || isGoogleDriveImageShareLink(value), "Use a supported HTTPS Google Drive image sharing link."),
  }).refine((question) => question.correctOption < question.options.length, "Choose a correct answer for every quiz question.")).min(1).max(100),
}).refine((quiz) => quiz.practice || Boolean(quiz.availableOn), {
  path: ["availableOn"],
  message: "Set an available date or enable practice mode.",
})
const liveClassSchema = z.object({
  title: z.string().trim().min(1).max(160),
  localizedTitle: localizedTextSchema.optional(),
  startAt: z.string().trim().refine((value) => !Number.isNaN(Date.parse(value)), "Enter a valid live class date and time."),
  durationMinutes: z.number().int().min(1).max(480).optional().default(60),
  url: z.string().trim().refine((value) => !value || /^https:\/\//i.test(value), "Live class links must use HTTPS.").optional().default(""),
})
const moduleSchema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  title: z.string().trim().min(1).max(120),
  localizedTitle: localizedTextSchema.optional(),
  duration: z.string().trim().max(80).optional().default(""),
  startAt: z.string().trim().refine((value) => !value || !Number.isNaN(Date.parse(value)), "Enter a valid week start date.").optional().default(""),
  lessons: z.array(lessonSchema).max(100),
  liveClasses: z.array(liveClassSchema).max(20).optional().default([]),
  quiz: quizSchema.optional(),
})

const courseSchema = z.object({
  localized: localizedCourseContentSchema.optional(),
  title: z.string().trim().max(120).optional().default(""),
  studentLevel: z.string().trim().min(2).max(80).default("Honours"),
  whatsappGroupUrl: z.string().trim().max(500).refine((value) => !value || isWhatsAppGroupInviteUrl(value), "Enter an HTTPS WhatsApp group invite link from chat.whatsapp.com.").default(""),
  category: z.string().trim().max(80).optional().default(""),
  level: z.enum(["Beginner", "Intermediate", "Advanced"]),
  type: z.enum(["Live", "Hybrid", "Recorded"]),
  language: z.string().trim().min(2).max(80),
  description: z.string().trim().max(5000).optional().default(""),
  shortDescription: z.string().trim().max(250).optional().default(""),
  instructor: z.string().trim().min(2).max(120),
  duration: z.string().trim().max(80).optional().default(""),
  batch: z.string().trim().max(120).optional().default(""),
  schedule: z.string().trim().max(240).optional(),
  supportClassSchedule: z.string().trim().max(240).optional().default(""),
  liveClassDays: z.array(z.number().int().min(0).max(6)).max(7).default([]).refine((days) => new Set(days).size === days.length, "Choose each live class day only once."),
  supportClassDays: z.array(z.number().int().min(0).max(6)).max(7).default([]).refine((days) => new Set(days).size === days.length, "Choose each support class day only once."),
  seatCapacity: z.number().int().min(0).max(10000).nullable().optional().default(null),
  enrollmentOpen: z.boolean().optional().default(true),
  reviewOpenAt: z.string().trim().refine((value) => !value || !Number.isNaN(Date.parse(value)), "Enter a valid review opening date and time.").optional().default(""),
  kickoffAt: z.string().trim().min(1, "Set the batch start date and time.").refine((value) => !Number.isNaN(Date.parse(value)), "Enter a valid course start date and time."),
  courseEndAt: z.string().date(),
  publishAt: z.string().trim().refine((value) => !value || !Number.isNaN(Date.parse(value)), "Enter a valid publication date and time."),
  price: z.number().finite().min(0).max(10000000),
  discount: z.number().finite().min(0).max(100),
  featuredOrder: z.number().int().min(0).max(99).default(0),
  image: z.string().trim()
    .refine((value) => value.startsWith("/") && !value.startsWith("//") || /^https?:\/\//i.test(value), "Provide a valid image URL.")
    .refine((value) => !/drive\.google\.com/i.test(value) || Boolean(parseGoogleDriveFileId(value)), "Enter a valid Google Drive image sharing link."),
  learningOutcomes: z.array(z.string().trim().min(1).max(250)).max(30),
  published: z.boolean(),
  content: z.array(moduleSchema).max(50),
}).superRefine((course, context) => {
  for (const field of ["title", "category", "description", "shortDescription", "batch"] as const) {
    const localized = course.localized?.[field === "batch" ? "batchName" : field]
    if (!(course[field]?.trim() || localized?.en?.trim() || localized?.bn?.trim())) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: [field], message: `Enter ${field} in English or Bengali.` })
    }
  }
  if (getCourseDurationWeeksBetween(course.kickoffAt, course.courseEndAt) === null) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["courseEndAt"], message: "Set a course end date on or after the batch start date, within 10 years." })
  }
})

async function validateDriveCourseFiles(course: z.infer<typeof courseSchema>) {
  const files = new Map<string, "pdf" | "image">()
  const collect = (lesson: { thumbnail?: string; materials?: Array<{ url: string }> }) => {
    const thumbnailId = lesson.thumbnail ? parseGoogleDriveFileId(lesson.thumbnail) : null
    if (thumbnailId) files.set(thumbnailId, "image")
    for (const material of lesson.materials ?? []) {
      const fileId = parseGoogleDriveFileId(material.url)
      if (fileId) files.set(fileId, "pdf")
    }
  }
  const coverId = parseGoogleDriveFileId(course.image)
  if (coverId) files.set(coverId, "image")
  for (const courseModule of course.content) for (const lesson of courseModule.lessons) {
    collect(lesson)
    for (const submodule of lesson.submodules ?? []) collect(submodule)
  }
  const checks = await Promise.all([...files].map(async ([fileId, kind]) => ({ fileId, ...(await verifyPublicDriveFile(fileId, kind)) })))
  const invalid = checks.find((check) => !check.ok)
  if (!invalid) return null
  return invalid.reason === "wrong_type"
    ? `Google Drive file ${invalid.fileId} is not a valid ${files.get(invalid.fileId) === "pdf" ? "PDF" : "JPG, PNG, or WEBP image"}.`
    : `Google Drive file ${invalid.fileId} is not publicly accessible. Set General access to Anyone with the link and role to Viewer.`
}

function slugify(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
}

async function requireAdmin() {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 })
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  return null
}

function invalidLiveScheduleResponse(request: Request) {
  const isBengali = /(?:^|;\s*)economics-language=bn(?:;|$)/.test(request.headers.get("cookie") ?? "")
  return NextResponse.json({
    code: "INVALID_LIVE_CLASS_SCHEDULE",
    error: isBengali
      ? "নিয়মিত লাইভ ক্লাসের দিন নির্বাচন করেছেন। রুটিন সংঘর্ষ যাচাই করতে শুরু ও শেষের সময় দিন, যেমন রাত ১০:০০–১১:৩০।"
      : "You selected recurring live-class days. Enter a valid start and end time, such as 10:00 PM–11:30 PM, so routine conflicts can be checked.",
  }, { status: 400 })
}

export async function GET() {
  const denied = await requireAdmin()
  if (denied) return denied
  const user = await getCurrentUser()
  const courses = await getCourses()
  return NextResponse.json(courses.filter((course) => course.ownerId === user?.id))
}

export async function POST(request: Request) {
  const denied = await requireAdmin()
  if (denied) return denied
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 })
  const body = await readBoundedJson(request, 4 * 1024 * 1024)
  if (!body.ok) {
    const error = boundedJsonError(body)
    return NextResponse.json({ error: error.message }, { status: error.status })
  }
  const parsed = courseSchema.safeParse(body.value)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid course data.", issues: parsed.error.issues.map((issue) => ({ path: issue.path, message: issue.message })) }, { status: 400 })
  const driveFileError = await validateDriveCourseFiles(parsed.data)
  if (driveFileError) return NextResponse.json({ error: driveFileError }, { status: 400 })
  const copySource = z.object({ copyAssignmentsFromId: z.string().min(1).optional() }).safeParse(body)
  if (!copySource.success) return NextResponse.json({ error: copySource.error.issues[0]?.message ?? "Invalid source course." }, { status: 400 })

  const input = { ...parsed.data, schedule: parsed.data.schedule ?? "" }
  const normalizedSchedule = normalizeRoutineTimeRange(input.schedule)
  if (shouldValidateRoutineTimeRange(input.liveClassDays, true) && !normalizedSchedule) return invalidLiveScheduleResponse(request)
  if (normalizedSchedule) input.schedule = normalizedSchedule
  const synchronized = synchronizeCourseText(input)
  const resolvedTitle = synchronized.canonical.title
  const durationWeeks = getCourseDurationWeeksBetween(input.kickoffAt, input.courseEndAt)
  if (durationWeeks === null) return NextResponse.json({ error: "Set a valid batch start and course end date." }, { status: 400 })
  const copyAssignmentsFromId = copySource.data.copyAssignmentsFromId
  const allCourses = await getCourses()
  const sourceCourse = copyAssignmentsFromId ? allCourses.find((course) => course.id === copyAssignmentsFromId && course.ownerId === user.id) : undefined
  if (copyAssignmentsFromId && !sourceCourse) return NextResponse.json({ error: "Source course not found." }, { status: 404 })
  const id = crypto.randomUUID()
  const slug = `${slugify(resolvedTitle)}-${id.slice(0, 8)}`
  const course: ManagedCourse = {
    ...(allCourses[0] ?? catalogCourses[0]),
    id,
    ownerId: user.id,
    slug,
    ...input,
    localized: synchronized.localized,
    title: resolvedTitle,
    category: synchronized.canonical.category,
    description: synchronized.canonical.description,
    shortDescription: synchronized.canonical.shortDescription,
    batch: synchronized.canonical.batch,
    duration: `${durationWeeks} weeks`,
    kickoffAt: input.kickoffAt ? new Date(input.kickoffAt).toISOString() : "",
    publishAt: input.publishAt ? new Date(input.publishAt).toISOString() : "",
    reviewOpenAt: input.reviewOpenAt ? new Date(input.reviewOpenAt).toISOString() : "",
    finalPrice: Math.round(input.price * (1 - input.discount / 100)),
    rating: 0,
    students: 0,
    curriculum: input.content.map((module) => ({
      title: module.title,
      duration: module.duration,
      items: module.lessons.map((lesson) => lesson.title),
    })),
  }
  const saved = await saveOwnedCourse(course, user.id, sourceCourse ? {
    sourceCourseId: sourceCourse.id,
    targetCourseId: course.id,
    dayGap: getCourseCalendarDayGap(sourceCourse.kickoffAt ?? "", course.kickoffAt ?? "") ?? 0,
  } : undefined)
  if (saved.notOwner) return NextResponse.json({ error: "Course could not be assigned to this instructor." }, { status: 409 })
  if (saved.conflict) return NextResponse.json({ error: formatLiveClassConflict(saved.conflict) }, { status: 409 })
  let notificationWarning = ""
  try {
    await dispatchCourseNotifications(course)
  } catch (error) {
    notificationWarning = error instanceof Error ? error.message : "Course saved, but email notifications failed."
  }
  if (course.published) after(() => submitIndexNowUrls(["/", `/courses/${encodeURIComponent(course.id)}`]))
  return NextResponse.json({ ...course, notificationWarning, copiedAssignmentCount: saved.copiedAssignmentCount }, { status: 201 })
}

export async function PUT(request: Request) {
  const denied = await requireAdmin()
  if (denied) return denied
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 })
  const body = await readBoundedJson(request, 4 * 1024 * 1024)
  if (!body.ok) {
    const error = boundedJsonError(body)
    return NextResponse.json({ error: error.message }, { status: error.status })
  }
  const envelope = z.object({ id: z.string().min(1), course: courseSchema }).safeParse(body.value)
  if (!envelope.success) return NextResponse.json({ error: envelope.error.issues[0]?.message ?? "Invalid course data.", issues: envelope.error.issues.map((issue) => ({ path: issue.path, message: issue.message })) }, { status: 400 })
  const driveFileError = await validateDriveCourseFiles(envelope.data.course)
  if (driveFileError) return NextResponse.json({ error: driveFileError }, { status: 400 })

  const allCourses = await getCourses()
  const index = allCourses.findIndex((course) => course.id === envelope.data.id && course.ownerId === user.id)
  if (index < 0) return NextResponse.json({ error: "Course not found." }, { status: 404 })

  const existing = allCourses[index]
  const submittedCourse = envelope.data.course
  const input = { ...submittedCourse, schedule: submittedCourse.schedule ?? existing.schedule ?? "" }
  const routineChanged = routineScheduleChanged(existing.schedule, submittedCourse.schedule, existing.liveClassDays, input.liveClassDays)
  const normalizedSchedule = normalizeRoutineTimeRange(input.schedule)
  if (shouldValidateRoutineTimeRange(input.liveClassDays, false, routineChanged) && !normalizedSchedule) return invalidLiveScheduleResponse(request)
  if (routineChanged && normalizedSchedule) input.schedule = normalizedSchedule
  const synchronized = synchronizeCourseText(input, existing)
  const resolvedTitle = synchronized.canonical.title
  const durationWeeks = getCourseDurationWeeksBetween(input.kickoffAt, input.courseEndAt)
  if (durationWeeks === null) return NextResponse.json({ error: "Set a valid batch start and course end date." }, { status: 400 })
  allCourses[index] = {
    ...existing,
    ownerId: user.id,
    ...input,
    localized: synchronized.localized,
    title: resolvedTitle,
    category: synchronized.canonical.category,
    description: synchronized.canonical.description,
    shortDescription: synchronized.canonical.shortDescription,
    batch: synchronized.canonical.batch,
    duration: `${durationWeeks} weeks`,
    kickoffAt: input.kickoffAt ? new Date(input.kickoffAt).toISOString() : "",
    publishAt: input.publishAt ? new Date(input.publishAt).toISOString() : "",
    reviewOpenAt: input.reviewOpenAt ? new Date(input.reviewOpenAt).toISOString() : "",
    finalPrice: Math.round(input.price * (1 - input.discount / 100)),
    curriculum: input.content.map((module) => ({
      title: module.title,
      duration: module.duration,
      items: module.lessons.map((lesson) => lesson.title),
    })),
  }
  const saved = await saveOwnedCourse(allCourses[index], user.id)
  if (saved.notOwner) return NextResponse.json({ error: "Course not found." }, { status: 404 })
  if (saved.quizAttemptConflict) {
    const isBengali = /(?:^|;\s*)economics-language=bn(?:;|$)/.test(request.headers.get("cookie") ?? "")
    return NextResponse.json({ error: isBengali
      ? "এই অধ্যায়ে শিক্ষার্থীর কুইজ প্রচেষ্টা রয়েছে। প্রচেষ্টা ও ফল অক্ষুণ্ণ রাখতে কুইজ-সংযুক্ত অধ্যায়ের ক্রম পরিবর্তন করা যাবে না।"
      : "Students have quiz attempts for this chapter. Its quiz order or content cannot change, so their attempts and results stay linked correctly.", code: "QUIZ_ATTEMPT_INTEGRITY" }, { status: 409 })
  }
  if (saved.conflict) return NextResponse.json({ error: formatLiveClassConflict(saved.conflict) }, { status: 409 })
  let notificationWarning = ""
  try {
    await dispatchCourseNotifications(allCourses[index])
  } catch (error) {
    notificationWarning = error instanceof Error ? error.message : "Course saved, but email notifications failed."
  }
  if (existing.published || allCourses[index].published) after(() => submitIndexNowUrls(["/", `/courses/${encodeURIComponent(existing.id)}`]))
  return NextResponse.json({ ...allCourses[index], notificationWarning })
}

export async function DELETE(request: Request) {
  const denied = await requireAdmin()
  if (denied) return denied
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 })
  const { searchParams } = new URL(request.url)
  const id = searchParams.get("id")
  if (!id) return NextResponse.json({ error: "Course id is required." }, { status: 400 })
  const existing = (await getCourses()).find((course) => course.id === id && course.ownerId === user.id)
  if (!existing) return NextResponse.json({ error: "Course not found." }, { status: 404 })
  const deleted = await deleteOwnedCourse(id, user.id)
  if (!deleted) return NextResponse.json({ error: "Course not found." }, { status: 404 })
  if (existing.published) after(() => submitIndexNowUrls(["/", `/courses/${encodeURIComponent(existing.id)}`]))
  return NextResponse.json({ success: true })
}
