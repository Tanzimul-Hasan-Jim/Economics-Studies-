import { notFound, redirect } from "next/navigation"

import { CoursePlayer } from "@/components/course-player"
import { getCurrentUser } from "@/lib/auth"
import { getCourses, isWhatsAppGroupInviteUrl } from "@/lib/course-store"
import { getCourseAssignments } from "@/lib/assignment-store"
import { getCourseLearningPlan, getCourseLessons } from "@/lib/learning"
import type { WeeklyCourseSchedule } from "@/lib/course-schedule"

export const dynamic = "force-dynamic"

export default async function CourseStudentPreviewPage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params
  const admin = await getCurrentUser()
  if (!admin) redirect(`/login?next=${encodeURIComponent(`/admin/preview/courses/${courseId}`)}`)
  if (admin.role !== "ADMIN") redirect("/dashboard")

  const course = (await getCourses()).find((item) => item.id === courseId && (!item.ownerId || item.ownerId === admin.id))
  if (!course) notFound()

  const [lessons, allLessons, weeks, assignments] = await Promise.all([
    getCourseLessons(courseId),
    getCourseLessons(courseId, true),
    getCourseLearningPlan(courseId),
    getCourseAssignments(courseId),
  ])

  return <CoursePlayer
    courseId={courseId}
    courseTitle={course.title}
    whatsappGroupUrl={course.whatsappGroupUrl && isWhatsAppGroupInviteUrl(course.whatsappGroupUrl) ? course.whatsappGroupUrl : undefined}
    lessons={lessons}
    scheduledLessons={allLessons}
    assignments={assignments}
    kickoffAt={course.kickoffAt ?? ""}
    courseEndAt={course.courseEndAt ?? ""}
    courseDuration={course.duration}
    weeklySchedules={[
      { kind: "live", days: course.liveClassDays ?? [], details: course.schedule },
      { kind: "support", days: course.supportClassDays ?? [], details: course.supportClassSchedule ?? "" },
    ] satisfies WeeklyCourseSchedule[]}
    allLessonIds={allLessons.map((lesson) => lesson.id)}
    weeks={weeks}
    completedLessonIds={[]}
    previewMode
  />
}
