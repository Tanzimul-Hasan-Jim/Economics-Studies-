import { prisma } from "@/lib/prisma"

import { orderCoursesByFeaturedPosition } from "@/lib/course-order"
import { demoCourses } from "@/lib/demo-courses"
import { courses as catalogCourses } from "@/lib/site-data"

export type CourseMaterial = { name: string; url: string; type: string }
export type QuizQuestion = { prompt: string; options: string[]; correctOption: number; explanation?: string }
export type CourseQuiz = {
  title: string
  availableOn: string
  deadlineAt?: string
  latePenaltyPercent?: number
  durationMinutes: number
  practice?: boolean
  questions: QuizQuestion[]
}
export type CourseLiveClass = { title: string; startAt: string; url?: string }
export type ManagedLesson = {
  id?: string
  title: string
  videoUrl?: string
  releaseAt?: string
  thumbnail?: string
  isPreview?: boolean
  materials?: CourseMaterial[]
  submodules?: ManagedLesson[]
}
export type ManagedModule = {
  id?: string
  title: string
  duration?: string
  startAt?: string
  lessons: ManagedLesson[]
  liveClasses?: CourseLiveClass[]
  quiz?: CourseQuiz
}
export type ManagedCourse = (typeof catalogCourses)[number] & {
  studentLevel: string
  whatsappGroupUrl?: string
  published?: boolean
  publishAt?: string
  kickoffAt?: string
  courseEndAt?: string
  supportClassSchedule?: string
  seatCapacity?: number | null
  liveClassDays?: number[]
  supportClassDays?: number[]
  enrollmentOpen?: boolean
  reviewOpenAt?: string
  featuredOrder?: number
  reviewCount?: number
  latestReviewComment?: string
  content?: ManagedModule[]
}

export function isWhatsAppGroupInviteUrl(value: string) {
  try {
    const url = new URL(value)
    return url.protocol === "https:" &&
      url.hostname === "chat.whatsapp.com" &&
      !url.username &&
      !url.password &&
      url.pathname.length > 1
  } catch {
    return false
  }
}

export async function getCourses(): Promise<ManagedCourse[]> {
  const [rows, deletedRows] = await Promise.all([
    prisma.course.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.deletedCourse.findMany({ select: { courseId: true } }),
  ])
  const deletedIds = new Set(deletedRows.map((row) => row.courseId))
  const savedCourses: ManagedCourse[] = rows.length
    ? rows.map((row) => row.data as unknown as ManagedCourse)
    : catalogCourses.map((course) => ({ ...course, studentLevel: "Honours" }))
  const normalizedCourses = savedCourses.map((course) => {
    const isTemporaryScheduleDemo = course.id === "demo-hsc-second-paper"
    return {
      ...course,
      studentLevel: course.studentLevel?.trim() || "Honours",
      liveClassDays: Array.isArray(course.liveClassDays) ? course.liveClassDays.filter((day) => Number.isInteger(day) && day >= 0 && day <= 6) : [],
      supportClassDays: Array.isArray(course.supportClassDays) ? course.supportClassDays.filter((day) => Number.isInteger(day) && day >= 0 && day <= 6) : [],
      ...(isTemporaryScheduleDemo ? {
        batch: course.kickoffAt ? course.batch : "সোমবার ৩০ নভেম্বর",
        schedule: course.schedule.includes("ডেমো") ? "রাত ১০:০০ - ১১:৩০ (সোম, বুধ)" : course.schedule,
        kickoffAt: course.kickoffAt || "2026-11-30T00:00:00.000Z",
        supportClassSchedule: course.supportClassSchedule === undefined ? "রাত ১০:০০ - ১১:০০ (শনি, মঙ্গল, বুধ)" : course.supportClassSchedule,
        seatCapacity: course.seatCapacity === undefined ? 5 : course.seatCapacity,
      } : {}),
    }
  })
  const savedIds = new Set(normalizedCourses.map((course) => course.id))
  const all = [...normalizedCourses, ...demoCourses.filter((course) => !savedIds.has(course.id))]
  return all.filter((course) => !deletedIds.has(course.id))
}

export async function getPublicCourses() {
  const now = Date.now()
  const publicCourses = (await getCourses()).filter((course) =>
    course.published !== false && (!course.publishAt || new Date(course.publishAt).getTime() <= now),
  )
  if (!publicCourses.length) return []

  const reviewSummaries = await prisma.courseReview.groupBy({
    by: ["courseId"],
    where: { courseId: { in: publicCourses.map((course) => course.id) } },
    _avg: { rating: true },
    _count: { _all: true },
  })
  const summaryByCourseId = new Map(reviewSummaries.map((summary) => [
    summary.courseId,
    { rating: summary._avg.rating ?? 0, reviewCount: summary._count._all },
  ]))
  const latestReviewComments = await Promise.all(publicCourses
    .filter((course) => (summaryByCourseId.get(course.id)?.reviewCount ?? 0) > 0)
    .map(async (course) => {
      const review = await prisma.courseReview.findFirst({
        where: { courseId: course.id },
        orderBy: { createdAt: "desc" },
        select: { comment: true },
      })
      return [course.id, review?.comment] as const
    }))
  const latestCommentByCourseId = new Map(latestReviewComments)
  const ratedCourses = publicCourses.map((course) => ({
    ...course,
    ...(summaryByCourseId.get(course.id) ?? { rating: 0, reviewCount: 0 }),
    ...(latestCommentByCourseId.has(course.id) ? { latestReviewComment: latestCommentByCourseId.get(course.id) } : {}),
  }))
  return orderCoursesByFeaturedPosition(ratedCourses)
}

export async function getCourseEnrollmentCount(courseId: string) {
  return prisma.enrollment.count({ where: { courseId } })
}

export async function saveCourses(courses: ManagedCourse[], assignmentCopy?: { sourceCourseId: string; targetCourseId: string; dayGap: number }) {
  return prisma.$transaction(async (tx) => {
    let copiedAssignmentCount = 0
    for (const course of courses) await tx.course.upsert({
      where: { id: course.id },
      create: { id: course.id, title: course.title, category: course.category || "General", published: course.published !== false, publishAt: course.publishAt ? new Date(course.publishAt) : null, featuredOrder: course.featuredOrder ?? 0, data: course as never },
      update: { title: course.title, category: course.category || "General", published: course.published !== false, publishAt: course.publishAt ? new Date(course.publishAt) : null, featuredOrder: course.featuredOrder ?? 0, data: course as never },
    })
    if (assignmentCopy) {
      const sourceAssignments = await tx.assignment.findMany({ where: { courseId: assignmentCopy.sourceCourseId } })
      if (sourceAssignments.length) {
        await tx.assignment.createMany({
          data: sourceAssignments.map((assignment) => ({
            courseId: assignmentCopy.targetCourseId,
            title: assignment.title,
            description: assignment.description,
            dueDate: new Date(assignment.dueDate.getTime() + assignmentCopy.dayGap * 86_400_000),
            maxMarks: assignment.maxMarks,
            latePenaltyPercent: assignment.latePenaltyPercent,
            maxFileSizeMb: assignment.maxFileSizeMb,
          })),
        })
        copiedAssignmentCount = sourceAssignments.length
      }
    }
    await tx.course.deleteMany({ where: { id: { notIn: courses.map((course) => course.id) } } })
    return copiedAssignmentCount
  })
}

export async function deleteCourse(courseId: string) {
  const courses = await getCourses()
  await saveCourses(courses.filter((course) => course.id !== courseId))
  await prisma.deletedCourse.upsert({ where: { courseId }, create: { courseId }, update: {} })
}
