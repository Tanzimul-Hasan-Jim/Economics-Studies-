import { redirect } from "next/navigation"
import { MyCoursesView } from "@/components/my-courses-view"
import { getCurrentUser } from "@/lib/auth"
import { getCourseLessons, getUserEnrollments } from "@/lib/learning"
import { getCourses } from "@/lib/course-store"

export default async function MyCoursesPage() {
  const user = await getCurrentUser()
  if (!user) redirect("/login?next=%2Fdashboard%2Fmy-courses")
  if (user.role !== "STUDENT") redirect("/admin")

  const enrollments = await getUserEnrollments(user.id)
  const courses = await getCourses()
  const enrolledCourses = (await Promise.all(enrollments.map(async (enrollment) => {
    const course = courses.find((item) => item.id === enrollment.courseId)
    if (!course) return []
    const lessons = await getCourseLessons(course.id, true)
    const completedCount = lessons.filter((lesson) => enrollment.completedLessonIds.includes(lesson.id)).length
    return [{ course, lessonCount: lessons.length, completedCount }]
  }))).flat()

  return <MyCoursesView courses={enrolledCourses} />
}
