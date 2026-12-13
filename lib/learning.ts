import { prisma } from "@/lib/prisma"
import { revalidateTag, unstable_cache } from "next/cache"
import { revalidateYoutubeCommunityStatistics } from "@/lib/youtube-community-cache"

import { getCourses } from "@/lib/course-store"
import type { CourseMaterial } from "@/lib/course-store"
import type { LocalizedText } from "@/lib/i18n/types"

export type EnrollmentRecord = {
  userId: string
  courseId: string
  createdAt: string
  completedLessonIds: string[]
  completedAt?: string
}

export { calculateCourseProgress } from "@/lib/course-progress"

export type CourseLesson = {
  id: string
  weekIndex: number
  moduleTitle: string
  localizedModuleTitle?: LocalizedText
  title: string
  localizedTitle?: LocalizedText
  order: number
  videoUrl?: string
  releaseAt?: string
  thumbnail?: string
  materials?: CourseMaterial[]
}
export type CourseLearningWeek = {
  index: number
  title: string
  localizedTitle?: LocalizedText
  startAt: string
  liveClasses: Array<{ title: string; localizedTitle?: LocalizedText; startAt: string; hasLink: boolean }>
  quiz: {
    title: string
    localizedTitle?: LocalizedText
    availableOn: string
    deadlineAt?: string
    latePenaltyPercent?: number
    durationMinutes: number
    questionCount: number
    practice: boolean
  } | null
}

export async function getCourseLessons(courseId: string, includeScheduled = false): Promise<CourseLesson[]> {
  const course = (await getCourses()).find((item) => item.id === courseId)
  if (!course) return []

  if (course.content?.length) {
    const lessons = course.content.flatMap((module, moduleIndex) =>
      module.lessons.flatMap((lesson, lessonIndex) => [
        {
          id: lesson.id || `${moduleIndex + 1}-${lessonIndex + 1}`,
          weekIndex: moduleIndex,
          moduleTitle: module.title,
          localizedModuleTitle: module.localizedTitle,
          title: lesson.title,
          localizedTitle: lesson.localizedTitle,
          order: moduleIndex * 100 + lessonIndex,
          videoUrl: lesson.videoUrl,
          releaseAt: lesson.releaseAt || module.startAt || getWeekStart(course.kickoffAt, moduleIndex),
          thumbnail: lesson.thumbnail,
          materials: lesson.materials ?? [],
        },
        ...(lesson.submodules ?? []).map((submodule, submoduleIndex) => ({
          id: submodule.id || `${moduleIndex + 1}-${lessonIndex + 1}-${submoduleIndex + 1}`,
          weekIndex: moduleIndex,
          moduleTitle: `${module.title} · ${lesson.title}`,
          localizedModuleTitle: module.localizedTitle,
          title: submodule.title,
          localizedTitle: submodule.localizedTitle,
          order: moduleIndex * 100 + lessonIndex * 10 + submoduleIndex,
          videoUrl: submodule.videoUrl,
          releaseAt: submodule.releaseAt || lesson.releaseAt || module.startAt || getWeekStart(course.kickoffAt, moduleIndex),
          thumbnail: submodule.thumbnail,
          materials: submodule.materials ?? [],
        })),
      ]),
    )
    return lessons.filter((lesson) => includeScheduled || !isFuture(lesson.releaseAt))
  }

  const lessons = course.curriculum.flatMap((module, moduleIndex) =>
    module.items.map((title, lessonIndex) => ({
      id: `${moduleIndex + 1}-${lessonIndex + 1}`,
      weekIndex: moduleIndex,
      moduleTitle: module.title,
      title,
      order: moduleIndex * 100 + lessonIndex,
      releaseAt: getWeekStart(course.kickoffAt, moduleIndex),
    })),
  )
  return lessons.filter((lesson) => includeScheduled || !isFuture(lesson.releaseAt))
}

export async function getCourseLearningPlan(courseId: string) {
  const course = (await getCourses()).find((item) => item.id === courseId)
  if (!course) return []
  return (course.content ?? course.curriculum.map((module) => ({
    title: module.title,
    localizedTitle: undefined,
    duration: module.duration,
    startAt: "",
    lessons: module.items.map((title) => ({ title })),
    liveClasses: [],
    quiz: undefined,
  }))).map((module, weekIndex): CourseLearningWeek => ({
    index: weekIndex,
    title: module.title,
    localizedTitle: module.localizedTitle,
    startAt: module.startAt || getWeekStart(course.kickoffAt, weekIndex),
    liveClasses: (module.liveClasses ?? []).map((liveClass) => ({
      title: liveClass.title,
      localizedTitle: liveClass.localizedTitle,
      startAt: liveClass.startAt,
      hasLink: Boolean(liveClass.url),
    })),
    quiz: module.quiz ? {
      title: module.quiz.title,
      localizedTitle: module.quiz.localizedTitle,
      availableOn: module.quiz.availableOn,
      deadlineAt: module.quiz.deadlineAt,
      latePenaltyPercent: module.quiz.latePenaltyPercent ?? 10,
      durationMinutes: module.quiz.durationMinutes,
      questionCount: module.quiz.questions.length,
      practice: module.quiz.practice ?? false,
    } : null,
  }))
}

function getWeekStart(kickoffAt: string | undefined, weekIndex: number) {
  if (!kickoffAt) return ""
  const date = new Date(kickoffAt)
  if (Number.isNaN(date.getTime())) return ""
  date.setUTCDate(date.getUTCDate() + weekIndex * 7)
  return date.toISOString()
}

function isFuture(value?: string) {
  if (!value) return false
  const timestamp = new Date(value).getTime()
  return Number.isFinite(timestamp) && timestamp > Date.now()
}

export async function removeUserEnrollment(userId: string, courseId: string) {
  const result = await prisma.enrollment.deleteMany({ where: { userId, courseId } })
  if (result.count) {
    revalidateTag("course-enrollment-counts")
    revalidateYoutubeCommunityStatistics()
  }
}

async function loadCourseEnrollmentCounts(courseIds?: string[]): Promise<Array<[string, number]>> {
  if (courseIds && !courseIds.length) return []
  const rows = await prisma.enrollment.groupBy({
    by: ["courseId"],
    ...(courseIds ? { where: { courseId: { in: courseIds } } } : {}),
    _count: { _all: true },
  })
  return rows.map((row) => [row.courseId, row._count._all])
}

const getCachedCourseEnrollmentCounts = unstable_cache(loadCourseEnrollmentCounts, ["course-enrollment-counts-v2"], {
  revalidate: 60,
  tags: ["course-enrollment-counts"],
})

export async function getCourseEnrollmentCounts(courseIds?: string[]): Promise<Map<string, number>> {
  return new Map(await getCachedCourseEnrollmentCounts(courseIds))
}

export async function getUserEnrollments(userId: string) {
  return (await prisma.enrollment.findMany({ where: { userId }, orderBy: { createdAt: "desc" } })).map((item) => ({ ...item, createdAt: item.createdAt.toISOString(), completedAt: item.completedAt?.toISOString() }))
}

export async function getAllEnrollments() {
  return (await prisma.enrollment.findMany()).map((item) => ({ ...item, createdAt: item.createdAt.toISOString(), completedAt: item.completedAt?.toISOString() }))
}

export async function getCourseEnrollments(courseId: string) {
  return (await prisma.enrollment.findMany({ where: { courseId } })).map((item) => ({ ...item, createdAt: item.createdAt.toISOString(), completedAt: item.completedAt?.toISOString() }))
}

export async function enrollUser(userId: string, courseId: string) {
  const enrollment = await prisma.enrollment.upsert({ where: { userId_courseId: { userId, courseId } }, create: { userId, courseId }, update: {} })
  revalidateTag("course-enrollment-counts")
  revalidateYoutubeCommunityStatistics()
  return { ...enrollment, createdAt: enrollment.createdAt.toISOString(), completedAt: enrollment.completedAt?.toISOString() }
}

export async function completeCourseLesson(userId: string, courseId: string, lessonId: string) {
  const allLessonIds = (await getCourseLessons(courseId, true)).map((lesson) => lesson.id)
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM enrollments WHERE user_id = ${userId}::uuid AND course_id = ${courseId} FOR UPDATE`
    const enrollment = await tx.enrollment.findUnique({ where: { userId_courseId: { userId, courseId } } })
    if (!enrollment) return null

    const completedLessonIds = enrollment.completedLessonIds.includes(lessonId) ? enrollment.completedLessonIds : [...enrollment.completedLessonIds, lessonId]
    const completedAt = allLessonIds.length > 0 && allLessonIds.every((id) => completedLessonIds.includes(id))
      ? enrollment.completedAt ?? new Date()
      : null
    const updated = await tx.enrollment.update({ where: { id: enrollment.id }, data: { completedLessonIds, completedAt } })
    return { ...updated, createdAt: updated.createdAt.toISOString(), completedAt: updated.completedAt?.toISOString() }
  })
}
