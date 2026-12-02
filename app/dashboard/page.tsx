import { redirect } from "next/navigation"

import { StudentDashboardView } from "@/components/student-dashboard-view"
import { getCurrentUser } from "@/lib/auth"
import { getCourseLessons, getUserEnrollments } from "@/lib/learning"
import { getCourses } from "@/lib/course-store"

export default async function DashboardPage() {
  const user = await getCurrentUser()
  if (!user) redirect("/login")
  if (user.role === "ADMIN") redirect("/admin")

  const enrollments = await getUserEnrollments(user.id)
  const courses = await getCourses()
  const activeCourses = (await Promise.all(enrollments.map(async (enrollment) => {
    const course = courses.find((item) => item.id === enrollment.courseId)
    if (!course) return []
    const lessons = await getCourseLessons(course.id, true)
    const lessonCount = lessons.length
    const completedCount = lessons.filter((lesson) => enrollment.completedLessonIds.includes(lesson.id)).length
    return [{ course, enrollment, lessonCount, completedCount, progress: lessonCount ? Math.round(completedCount / lessonCount * 100) : 0 }]
  }))).flat()

  return <StudentDashboardView userName={user.name} activeCourses={activeCourses} />
}
