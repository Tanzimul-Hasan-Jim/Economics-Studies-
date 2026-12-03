import crypto from "crypto"
import { NextResponse } from "next/server"
import { z } from "zod"

import { getCurrentUser } from "@/lib/auth"
import { courses as catalogCourses } from "@/lib/site-data"
import { deleteCourse, getCourses, isWhatsAppGroupInviteUrl, saveCourses, type ManagedCourse } from "@/lib/course-store"
import { dispatchCourseNotifications } from "@/lib/course-notifications"
import { getDeadlineTimestamp } from "@/lib/grading"
import { getCourseCalendarDayGap, getCourseDurationWeeksBetween } from "@/lib/course-schedule"

export const dynamic = "force-dynamic"

const lessonSchema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  title: z.string().trim().min(1).max(200),
  videoUrl: z.string().trim().refine((value) => !value || value.startsWith("/api/materials/") || /^https?:\/\//i.test(value), "Provide a valid video URL.").optional().default(""),
  releaseAt: z.string().trim().refine((value) => !value || !Number.isNaN(Date.parse(value)), "Enter a valid video release date and time.").optional().default(""),
  thumbnail: z.string().trim().refine((value) => !value || value.startsWith("/api/course-images/") || value.startsWith("/") && !value.startsWith("//") || /^https?:\/\//i.test(value), "Provide a valid lesson thumbnail.").optional().default(""),
  isPreview: z.boolean().optional().default(false),
  materials: z.array(z.object({
    name: z.string().trim().min(1).max(200),
    url: z.string().trim().refine((value) => value.startsWith("/api/materials/") || /^https?:\/\//i.test(value), "Provide a valid material URL."),
    type: z.string().trim().min(1).max(50),
  })).default([]),
  submodules: z.array(z.object({
    id: z.string().trim().min(1).max(100).optional(),
    title: z.string().trim().min(1).max(200),
    videoUrl: z.string().trim().refine((value) => !value || value.startsWith("/api/materials/") || /^https?:\/\//i.test(value), "Provide a valid video URL.").optional().default(""),
    releaseAt: z.string().trim().refine((value) => !value || !Number.isNaN(Date.parse(value)), "Enter a valid video release date and time.").optional().default(""),
    thumbnail: z.string().trim().refine((value) => !value || value.startsWith("/api/course-images/") || value.startsWith("/") && !value.startsWith("//") || /^https?:\/\//i.test(value), "Provide a valid lesson thumbnail.").optional().default(""),
    materials: z.array(z.object({
      name: z.string().trim().min(1).max(200),
      url: z.string().trim().refine((value) => value.startsWith("/api/materials/") || /^https?:\/\//i.test(value), "Provide a valid material URL."),
      type: z.string().trim().min(1).max(50),
    })).default([]),
  })).default([]),
})
const quizSchema = z.object({
  title: z.string().trim().min(1).max(160),
  availableOn: z.string().date().or(z.literal("")).default(""),
  deadlineAt: z.string().trim().refine((value) => !value || getDeadlineTimestamp(value) !== null, "Enter a valid quiz deadline in Dhaka time.").default(""),
  latePenaltyPercent: z.number().finite().min(0).max(100).default(10),
  durationMinutes: z.number().int().min(1).max(240),
  practice: z.boolean().default(false),
  questions: z.array(z.object({
    prompt: z.string().trim().min(1).max(1000),
    options: z.array(z.string().trim().min(1).max(300)).min(2).max(6),
    correctOption: z.number().int().min(0),
    explanation: z.string().trim().max(2000).optional().default(""),
  }).refine((question) => question.correctOption < question.options.length, "Choose a correct answer for every quiz question.")).min(1).max(100),
}).refine((quiz) => quiz.practice || Boolean(quiz.availableOn), {
  path: ["availableOn"],
  message: "Set an available date or enable practice mode.",
})
const liveClassSchema = z.object({
  title: z.string().trim().min(1).max(160),
  startAt: z.string().trim().refine((value) => !Number.isNaN(Date.parse(value)), "Enter a valid live class date and time."),
  url: z.string().trim().refine((value) => !value || /^https:\/\//i.test(value), "Live class links must use HTTPS.").optional().default(""),
})
const moduleSchema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  title: z.string().trim().min(1).max(120),
  duration: z.string().trim().max(80).optional().default(""),
  startAt: z.string().trim().refine((value) => !value || !Number.isNaN(Date.parse(value)), "Enter a valid week start date.").optional().default(""),
  lessons: z.array(lessonSchema).max(100),
  liveClasses: z.array(liveClassSchema).max(20).optional().default([]),
  quiz: quizSchema.optional(),
})

const courseSchema = z.object({
  title: z.string().trim().min(2).max(120),
  studentLevel: z.string().trim().min(2).max(80).default("Honours"),
  whatsappGroupUrl: z.string().trim().max(500).refine((value) => !value || isWhatsAppGroupInviteUrl(value), "Enter an HTTPS WhatsApp group invite link from chat.whatsapp.com.").default(""),
  category: z.string().trim().min(2).max(80),
  level: z.enum(["Beginner", "Intermediate", "Advanced"]),
  type: z.enum(["Live", "Hybrid", "Recorded"]),
  language: z.string().trim().min(2).max(80),
  description: z.string().trim().min(10).max(5000),
  shortDescription: z.string().trim().min(5).max(250),
  instructor: z.string().trim().min(2).max(120),
  duration: z.string().trim().max(80).optional().default(""),
  batch: z.string().trim().min(1).max(120),
  schedule: z.string().trim().min(1).max(240),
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
    .refine((value) => {
      try {
        const hostname = new URL(value).hostname.toLowerCase()
        return hostname !== "drive.google.com" && !hostname.endsWith(".drive.google.com")
      } catch {
        return true
      }
    }, "Google Drive share links are web pages, not image files. Upload an image or use a direct image URL."),
  learningOutcomes: z.array(z.string().trim().min(1).max(250)).max(30),
  published: z.boolean(),
  content: z.array(moduleSchema).max(50),
}).superRefine((course, context) => {
  if (getCourseDurationWeeksBetween(course.kickoffAt, course.courseEndAt) === null) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["courseEndAt"], message: "Set a course end date on or after the batch start date, within 10 years." })
  }
})

function slugify(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
}

async function requireAdmin() {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 })
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  return null
}

export async function GET() {
  const denied = await requireAdmin()
  if (denied) return denied
  return NextResponse.json(await getCourses())
}

export async function POST(request: Request) {
  const denied = await requireAdmin()
  if (denied) return denied
  const body: unknown = await request.json()
  const parsed = courseSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid course data." }, { status: 400 })
  const copySource = z.object({ copyAssignmentsFromId: z.string().min(1).optional() }).safeParse(body)
  if (!copySource.success) return NextResponse.json({ error: copySource.error.issues[0]?.message ?? "Invalid source course." }, { status: 400 })

  const input = parsed.data
  const durationWeeks = getCourseDurationWeeksBetween(input.kickoffAt, input.courseEndAt)
  if (durationWeeks === null) return NextResponse.json({ error: "Set a valid batch start and course end date." }, { status: 400 })
  const copyAssignmentsFromId = copySource.data.copyAssignmentsFromId
  const allCourses = await getCourses()
  const sourceCourse = copyAssignmentsFromId ? allCourses.find((course) => course.id === copyAssignmentsFromId) : undefined
  if (copyAssignmentsFromId && !sourceCourse) return NextResponse.json({ error: "Source course not found." }, { status: 404 })
  const id = crypto.randomUUID()
  const slug = `${slugify(input.title)}-${id.slice(0, 8)}`
  const course: ManagedCourse = {
    ...(allCourses[0] ?? catalogCourses[0]),
    id,
    slug,
    ...input,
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
  allCourses.push(course)
  const copiedAssignmentCount = await saveCourses(allCourses, sourceCourse ? {
    sourceCourseId: sourceCourse.id,
    targetCourseId: course.id,
    dayGap: getCourseCalendarDayGap(sourceCourse.kickoffAt ?? "", course.kickoffAt ?? "") ?? 0,
  } : undefined)
  let notificationWarning = ""
  try {
    await dispatchCourseNotifications(course)
  } catch (error) {
    notificationWarning = error instanceof Error ? error.message : "Course saved, but email notifications failed."
  }
  return NextResponse.json({ ...course, notificationWarning, copiedAssignmentCount }, { status: 201 })
}

export async function PUT(request: Request) {
  const denied = await requireAdmin()
  if (denied) return denied
  const body = await request.json().catch(() => null) as unknown
  const envelope = z.object({ id: z.string().min(1), course: courseSchema }).safeParse(body)
  if (!envelope.success) return NextResponse.json({ error: envelope.error.issues[0]?.message ?? "Invalid course data." }, { status: 400 })

  const allCourses = await getCourses()
  const index = allCourses.findIndex((course) => course.id === envelope.data.id)
  if (index < 0) return NextResponse.json({ error: "Course not found." }, { status: 404 })

  const input = envelope.data.course
  const durationWeeks = getCourseDurationWeeksBetween(input.kickoffAt, input.courseEndAt)
  if (durationWeeks === null) return NextResponse.json({ error: "Set a valid batch start and course end date." }, { status: 400 })
  const existing = allCourses[index]
  allCourses[index] = {
    ...existing,
    ...input,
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
  await saveCourses(allCourses)
  let notificationWarning = ""
  try {
    await dispatchCourseNotifications(allCourses[index])
  } catch (error) {
    notificationWarning = error instanceof Error ? error.message : "Course saved, but email notifications failed."
  }
  return NextResponse.json({ ...allCourses[index], notificationWarning })
}

export async function DELETE(request: Request) {
  const denied = await requireAdmin()
  if (denied) return denied
  const { searchParams } = new URL(request.url)
  const id = searchParams.get("id")
  if (!id) return NextResponse.json({ error: "Course id is required." }, { status: 400 })
  if (!(await getCourses()).some((course) => course.id === id)) return NextResponse.json({ error: "Course not found." }, { status: 404 })
  await deleteCourse(id)
  return NextResponse.json({ success: true })
}
