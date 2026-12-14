import { prisma } from "@/lib/prisma"
import { revalidateTag, unstable_cache } from "next/cache"
import { z } from "zod"

import { orderCoursesByFeaturedPosition } from "@/lib/course-order"
import { demoCourses } from "@/lib/demo-courses"
import { courses as catalogCourses } from "@/lib/site-data"
import type { LocalizedText } from "@/lib/i18n/types"
import { findLiveClassConflict } from "@/lib/instructor-schedule"
import { hasChangedAttemptedQuiz } from "@/lib/course-curriculum-integrity"
import { allowDemoContentFallback } from "@/lib/runtime-safety"
import { revalidateYoutubeCommunityStatistics } from "@/lib/youtube-community-cache"
import { selectIndexableCourses } from "@/lib/sitemap-policy"

export type LocalizedCourseContent = {
  version: 1
  title?: LocalizedText
  category?: LocalizedText
  shortDescription?: LocalizedText
  description?: LocalizedText
  batchName?: LocalizedText
  instructor?: LocalizedText
  features?: Array<{ id: string; title: LocalizedText; description?: LocalizedText }>
  modules?: Array<{ id: string; title: LocalizedText; lessons?: Array<{ id: string; title: LocalizedText }> }>
}
const localizedTextSchema = z.object({ en: z.string().max(5000).optional(), bn: z.string().max(5000).optional() }).strict()
const localizedOptionsSchema = z.object({ en: z.array(z.string().max(300)).max(6).optional(), bn: z.array(z.string().max(300)).max(6).optional() }).strict()
function safeLocalizedText(value: unknown): LocalizedText | undefined {
  const parsed = localizedTextSchema.safeParse(value)
  return parsed.success ? parsed.data : undefined
}

function sanitizeLessonTranslations(lesson: ManagedLesson): ManagedLesson {
  const localizedTitle = safeLocalizedText(lesson.localizedTitle)
  return {
    ...lesson,
    ...(localizedTitle ? { localizedTitle } : { localizedTitle: undefined }),
    ...(lesson.materials ? { materials: lesson.materials.map((material) => {
      const localizedName = safeLocalizedText(material.localizedName)
      return { ...material, ...(localizedName ? { localizedName } : { localizedName: undefined }) }
    }) } : {}),
    ...(lesson.submodules ? { submodules: lesson.submodules.map(sanitizeLessonTranslations) } : {}),
  }
}

function sanitizeModuleTranslations(module: ManagedModule): ManagedModule {
  const localizedTitle = safeLocalizedText(module.localizedTitle)
  return {
    ...module,
    ...(localizedTitle ? { localizedTitle } : { localizedTitle: undefined }),
    lessons: module.lessons.map(sanitizeLessonTranslations),
    ...(module.liveClasses ? { liveClasses: module.liveClasses.map((liveClass) => {
      const localizedLiveTitle = safeLocalizedText(liveClass.localizedTitle)
      return { ...liveClass, ...(localizedLiveTitle ? { localizedTitle: localizedLiveTitle } : { localizedTitle: undefined }) }
    }) } : {}),
    ...(module.quiz ? (() => {
      const localizedQuizTitle = safeLocalizedText(module.quiz?.localizedTitle)
      return { quiz: {
        ...module.quiz,
        ...(localizedQuizTitle ? { localizedTitle: localizedQuizTitle } : { localizedTitle: undefined }),
        questions: module.quiz.questions.map((question) => {
          const localizedPrompt = safeLocalizedText(question.localizedPrompt)
          const localizedExplanation = safeLocalizedText(question.localizedExplanation)
          const localizedOptions = localizedOptionsSchema.safeParse(question.localizedOptions)
          return {
            ...question,
            ...(localizedPrompt ? { localizedPrompt } : { localizedPrompt: undefined }),
            ...(localizedExplanation ? { localizedExplanation } : { localizedExplanation: undefined }),
            ...(localizedOptions.success ? { localizedOptions: localizedOptions.data } : { localizedOptions: undefined }),
          }
        }),
      } }
    })() : {}),
  }
}
export const localizedCourseContentSchema = z.object({
  version: z.literal(1),
  title: localizedTextSchema.optional(),
  category: localizedTextSchema.optional(),
  shortDescription: localizedTextSchema.optional(),
  description: localizedTextSchema.optional(),
  batchName: localizedTextSchema.optional(),
  instructor: localizedTextSchema.optional(),
  features: z.array(z.object({ id: z.string().max(100), title: localizedTextSchema, description: localizedTextSchema.optional() })).max(100).optional(),
  modules: z.array(z.object({ id: z.string().max(100), title: localizedTextSchema, lessons: z.array(z.object({ id: z.string().max(100), title: localizedTextSchema })).max(100).optional() })).max(100).optional(),
}).strict()

export function mergeLocalizedCourseContent(existing: LocalizedCourseContent | undefined, incoming: LocalizedCourseContent | undefined): LocalizedCourseContent | undefined {
  if (!incoming) return existing
  const result: LocalizedCourseContent = { ...existing, ...incoming, version: 1 }
  for (const key of ["title", "category", "shortDescription", "description", "batchName", "instructor"] as const) {
    const next = incoming[key]
    if (next) result[key] = { ...existing?.[key], ...next }
    else if (existing?.[key]) result[key] = existing[key]
  }
  return result
}

export type CourseMaterial = { name: string; url: string; type: string; localizedName?: LocalizedText }
export type QuizQuestion = { prompt: string; localizedPrompt?: LocalizedText; options: string[]; localizedOptions?: { en?: string[]; bn?: string[] }; correctOption: number; explanation?: string; localizedExplanation?: LocalizedText; stimulusImageUrl?: string }
export type CourseQuiz = {
  title: string
  localizedTitle?: LocalizedText
  availableOn: string
  deadlineAt?: string
  latePenaltyPercent?: number
  durationMinutes: number
  practice?: boolean
  questions: QuizQuestion[]
}
export type CourseLiveClass = { title: string; localizedTitle?: LocalizedText; startAt: string; durationMinutes?: number; url?: string }
export type ManagedLesson = {
  id?: string
  title: string
  localizedTitle?: LocalizedText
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
  localizedTitle?: LocalizedText
  duration?: string
  startAt?: string
  lessons: ManagedLesson[]
  liveClasses?: CourseLiveClass[]
  quiz?: CourseQuiz
}
export type ManagedCourse = (typeof catalogCourses)[number] & {
  ownerId?: string | null
  localized?: LocalizedCourseContent
  studentLevel: string
  whatsappGroupUrl?: string
  published?: boolean
  artworkVersion?: string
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
  const allowDemoFallback = allowDemoContentFallback()
  const [rows, deletedRows] = await Promise.all([
    prisma.course.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.deletedCourse.findMany({ select: { courseId: true } }),
  ])
  const deletedIds = new Set(deletedRows.map((row) => row.courseId))
  const savedCourses: ManagedCourse[] = rows.length
    ? rows.map((row) => {
      const data = row.data as unknown as ManagedCourse
      const localized = localizedCourseContentSchema.safeParse(data.localized)
      return {
        ...data,
        ownerId: row.ownerId,
        artworkVersion: row.updatedAt.toISOString(),
        ...(localized.success ? { localized: localized.data } : { localized: undefined }),
        ...(Array.isArray(data.content) ? { content: data.content.map(sanitizeModuleTranslations) } : {}),
      }
    })
    : allowDemoFallback ? catalogCourses.map((course) => ({ ...course, studentLevel: "Honours" })) : []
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
  const all = allowDemoFallback
    ? [...normalizedCourses, ...demoCourses.filter((course) => !savedIds.has(course.id))]
    : normalizedCourses
  return all.filter((course) => !deletedIds.has(course.id))
}

async function loadPublicCourses() {
  // Cache the published catalog independent of the current clock. Release-time
  // visibility is applied after the cache read so future-published courses do
  // not remain hidden until the long-lived catalog cache expires.
  // Apply the same verified content-quality rule used by the sitemap so
  // unpublished editor instructions and confirmed fixture copies never reach
  // public catalogs, detail pages, assistant context, or structured metadata.
  // Admin APIs continue to use getCourses() and retain the source records for
  // correction and republishing; this does not alter database content.
  const publicCourses = selectIndexableCourses(await getCourses(), demoCourses)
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
  const ratedCourseIds = publicCourses
    .filter((course) => (summaryByCourseId.get(course.id)?.reviewCount ?? 0) > 0)
    .map((course) => course.id)
  const latestReviewComments = ratedCourseIds.length
    ? await prisma.$queryRaw<Array<{ courseId: string; comment: string }>>`
        SELECT wanted.course_id AS "courseId", latest.comment
        FROM unnest(${ratedCourseIds}::varchar[]) AS wanted(course_id)
        CROSS JOIN LATERAL (
          SELECT comment
          FROM course_reviews
          WHERE course_id = wanted.course_id
          ORDER BY created_at DESC
          LIMIT 1
        ) AS latest
      `
    : []
  const latestCommentByCourseId = new Map(latestReviewComments.map(({ courseId, comment }) => [courseId, comment]))
  const ratedCourses = publicCourses.map((course) => ({
    ...course,
    ...(summaryByCourseId.get(course.id) ?? { rating: 0, reviewCount: 0 }),
    ...(latestCommentByCourseId.has(course.id) ? { latestReviewComment: latestCommentByCourseId.get(course.id) } : {}),
  }))
  return orderCoursesByFeaturedPosition(ratedCourses)
}

const getCachedPublicCourses = unstable_cache(loadPublicCourses, ["public-course-catalog-v3"], {
  revalidate: 30 * 24 * 60 * 60,
  tags: ["public-courses"],
})

export async function getPublicCourses() {
  const now = Date.now()
  return (await getCachedPublicCourses()).filter((course) =>
    !course.publishAt || new Date(course.publishAt).getTime() <= now,
  )
}

export async function getCourseEnrollmentCount(courseId: string) {
  return prisma.enrollment.count({ where: { courseId } })
}

export async function saveCourses(courses: ManagedCourse[], assignmentCopy?: { sourceCourseId: string; targetCourseId: string; dayGap: number }) {
  const copiedAssignmentCount = await prisma.$transaction(async (tx) => {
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
  revalidateTag("public-courses")
  revalidateYoutubeCommunityStatistics()
  return copiedAssignmentCount
}

export async function saveOwnedCourse(
  course: ManagedCourse,
  ownerId: string,
  assignmentCopy?: { sourceCourseId: string; targetCourseId: string; dayGap: number },
) {
  const result = await prisma.$transaction(async (tx) => {
    // Serialize writes per instructor so simultaneous requests cannot both pass the same conflict check.
    await tx.$queryRaw<Array<{ locked: boolean }>>`SELECT pg_advisory_xact_lock(824356, hashtext(${ownerId})) IS NULL AS locked`
    await tx.$queryRaw<Array<{ locked: boolean }>>`SELECT pg_advisory_xact_lock(824357, hashtext(${course.id})) IS NULL AS locked`
    const currentCourse = await tx.course.findUnique({ where: { id: course.id }, select: { ownerId: true, data: true } })
    if (currentCourse && currentCourse.ownerId !== ownerId) return { notOwner: true as const, copiedAssignmentCount: 0, conflict: null }
    if (currentCourse) {
      const previousData = currentCourse.data && typeof currentCourse.data === "object" ? currentCourse.data as Record<string, unknown> : {}
      const previousContent = Array.isArray(previousData.content) ? previousData.content as ManagedModule[] : []
      const attempts = await tx.quizAttempt.findMany({ where: { courseId: course.id }, select: { weekIndex: true } })
      const changedAttemptedQuiz = hasChangedAttemptedQuiz(previousContent, course.content ?? [], attempts.map(({ weekIndex }) => weekIndex))
      if (changedAttemptedQuiz) return { quizAttemptConflict: true as const, copiedAssignmentCount: 0, conflict: null }
    }
    const ownedRows = await tx.course.findMany({ where: { ownerId }, select: { id: true, title: true, data: true } })
    const existingCourses = ownedRows.map((row) => ({
      id: row.id,
      title: row.title,
      ...((row.data && typeof row.data === "object") ? row.data as Record<string, unknown> : {}),
    }))
    const conflict = findLiveClassConflict(course, existingCourses as Parameters<typeof findLiveClassConflict>[1])
    if (conflict) return { notOwner: false as const, conflict }

    await tx.course.upsert({
      where: { id: course.id },
      create: {
        id: course.id,
        title: course.title,
        category: course.category || "General",
        published: course.published !== false,
        publishAt: course.publishAt ? new Date(course.publishAt) : null,
        featuredOrder: course.featuredOrder ?? 0,
        data: course as never,
        ownerId,
      },
      update: {
        title: course.title,
        category: course.category || "General",
        published: course.published !== false,
        publishAt: course.publishAt ? new Date(course.publishAt) : null,
        featuredOrder: course.featuredOrder ?? 0,
        data: course as never,
        ownerId,
      },
    })

    let copiedAssignmentCount = 0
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
    return { notOwner: false as const, copiedAssignmentCount, conflict: null }
  })
  if (!result.notOwner && !result.conflict && !result.quizAttemptConflict) {
    revalidateTag("public-courses")
    revalidateYoutubeCommunityStatistics()
  }
  return result
}

export async function deleteCourse(courseId: string) {
  const courses = await getCourses()
  await saveCourses(courses.filter((course) => course.id !== courseId))
  await prisma.deletedCourse.upsert({ where: { courseId }, create: { courseId }, update: {} })
}

export async function deleteOwnedCourse(courseId: string, ownerId: string) {
  const deleted = await prisma.$transaction(async (tx) => {
    const existing = await tx.course.findUnique({ where: { id: courseId }, select: { ownerId: true } })
    if (existing && existing.ownerId !== ownerId) return false
    if (existing) await tx.course.delete({ where: { id: courseId } })
    await tx.deletedCourse.upsert({ where: { courseId }, create: { courseId }, update: {} })
    return true
  })
  if (deleted) {
    revalidateTag("public-courses")
    revalidateYoutubeCommunityStatistics()
  }
  return deleted
}
