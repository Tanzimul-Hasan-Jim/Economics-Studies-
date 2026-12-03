import Link from "next/link"
import { redirect } from "next/navigation"
import { ArrowRight, BookOpen, Award } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { CourseArtwork } from "@/components/course-artwork"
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
    return [{ course, enrollment, lessonCount: lessons.length, completedCount }]
  }))).flat()

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-800">Your learning</p>
          <h1 className="mt-1 text-3xl font-black tracking-tight text-slate-950">My courses</h1>
        </div>
        <Button asChild className="rounded-full bg-slate-950 text-white hover:bg-cyan-800">
          <Link href="/courses">Explore courses <ArrowRight className="ml-2 h-4 w-4" /></Link>
        </Button>
      </div>

      {enrolledCourses.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {enrolledCourses.map(({ course, lessonCount, completedCount }) => {
            const progress = lessonCount ? Math.round(completedCount / lessonCount * 100) : 0
            return (
              <Card key={course.id} className="group overflow-hidden rounded-3xl border-slate-200/80 bg-white shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-xl hover:shadow-slate-950/10">
                <CourseArtwork course={{ title: course.title, category: course.category, image: course.image }} className="w-full" />
                <div className="p-5">
                  <p className="text-xs font-bold uppercase tracking-wide text-cyan-800">{course.category}</p>
                  <h2 className="mt-1 text-lg font-bold tracking-tight text-slate-950">{course.title}</h2>
                  <p className="mt-2 text-sm text-slate-600">{completedCount} of {lessonCount} lessons · {progress}% complete</p>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-indigo-500 transition-all" style={{ width: `${progress}%` }} />
                  </div>
                  <div className="mt-5 flex gap-2">
                    <Button asChild className="flex-1 rounded-full bg-slate-950 text-white hover:bg-cyan-800">
                      <Link href={`/learn/${course.id}`}><BookOpen className="mr-2 h-4 w-4" /> Continue learning</Link>
                    </Button>
                    {progress === 100 ? <Button asChild variant="outline" className="border-cyan-200 text-cyan-900 hover:bg-cyan-50"><Link href={`/certificates/${course.id}`}><Award className="mr-2 h-4 w-4" /> Certificate</Link></Button> : null}
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <BookOpen className="mx-auto h-10 w-10 text-slate-400" />
          <h2 className="mt-4 text-lg font-bold text-slate-900">You haven&apos;t enrolled in a course yet</h2>
          <p className="mt-2 text-sm text-slate-600">Explore the catalog and enroll to start learning.</p>
          <Button asChild className="mt-5 bg-slate-900 text-white hover:bg-slate-700">
            <Link href="/courses">Browse courses <ArrowRight className="ml-2 h-4 w-4" /></Link>
          </Button>
        </div>
      )}
    </div>
  )
}
