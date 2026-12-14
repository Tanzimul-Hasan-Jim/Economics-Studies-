import { notFound, redirect } from "next/navigation"

import { CoursePlayer } from "@/components/course-player"
import { CourseReviews } from "@/components/course-reviews"
import { getCurrentUser } from "@/lib/auth"

export const metadata = { robots: { index: false, follow: false, noarchive: true } }
import { getCourseLearningPlan, getCourseLessons, getUserEnrollments } from "@/lib/learning"
import { getCourses, isWhatsAppGroupInviteUrl } from "@/lib/course-store"
import { getCourseAssignments } from "@/lib/assignment-store"
import type { WeeklyCourseSchedule } from "@/lib/course-schedule"

export default async function LearnCoursePage({
  params,
}: {
  params: Promise<{ courseId: string }>
}) {
  const { courseId } = await params
  const course = (await getCourses()).find((item) => item.id === courseId)
  if (!course) notFound()

  const user = await getCurrentUser()
  if (!user) redirect(`/login?next=${encodeURIComponent(`/learn/${courseId}`)}`)
  if (user.role !== "STUDENT") redirect("/admin")

  const enrollment = (await getUserEnrollments(user.id)).find((item) => item.courseId === courseId)
  if (!enrollment) redirect(`/courses/${courseId}`)
  const showReviews = course.published !== false && (!course.publishAt || new Date(course.publishAt).getTime() <= Date.now())

  const [lessons, allLessons, weeks, assignments] = await Promise.all([
    getCourseLessons(courseId),
    getCourseLessons(courseId, true),
    getCourseLearningPlan(courseId),
    getCourseAssignments(courseId),
  ])

  return <>
    <CoursePlayer
      courseId={courseId}
      courseTitle={course.title}
      courseLocalizedTitle={course.localized?.title}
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
      completedLessonIds={enrollment.completedLessonIds}
      showReviews={showReviews}
      studentWatermark={`${user.name} · ${user.email}`}
      studentPhoneNumber={user.phoneNumber}
    />
    {showReviews ? <div className="mx-auto max-w-7xl px-4 pb-8 sm:px-6 lg:px-8">
      <CourseReviews courseId={courseId} />
    </div> : null}
  </>
}
