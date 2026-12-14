import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { ArrowLeft } from "lucide-react"

import { QuizAttemptForm } from "@/components/quiz-attempt-form"
import { getCurrentUser } from "@/lib/auth"

export const metadata = { robots: { index: false, follow: false, noarchive: true } }
import { getCourses } from "@/lib/course-store"
import { getUserEnrollments } from "@/lib/learning"

export default async function QuizPage({
  params,
}: {
  params: Promise<{ courseId: string; weekIndex: string }>
}) {
  const { courseId, weekIndex: weekIndexText } = await params
  const user = await getCurrentUser()
  if (!user) redirect(`/login?next=${encodeURIComponent(`/quizzes/${courseId}/${weekIndexText}`)}`)
  if (user.role !== "STUDENT") redirect("/admin")
  if (!(await getUserEnrollments(user.id)).some((item) => item.courseId === courseId)) redirect(`/courses/${courseId}`)

  const weekIndex = Number(weekIndexText)
  const course = (await getCourses()).find((item) => item.id === courseId)
  const courseModule = course?.content?.[weekIndex]
  if (!course || !courseModule?.quiz) notFound()

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
      <Link href={`/learn/${courseId}`} className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-950"><ArrowLeft className="h-4 w-4" /> Back to course</Link>
      <header className="my-6 rounded-2xl bg-slate-950 p-6 text-white sm:p-8">
        <p className="text-sm font-semibold text-cyan-200">{courseModule.title} · {course.title}</p>
        <h1 className="mt-2 text-3xl font-black">{courseModule.quiz.title}</h1>
        <p className="mt-2 text-sm text-slate-300">{courseModule.quiz.questions.length} questions · {courseModule.quiz.durationMinutes} minutes · {courseModule.quiz.practice ? "Available anytime" : `Available ${courseModule.quiz.availableOn} (Dhaka time)`}</p>
      </header>
      <QuizAttemptForm courseId={courseId} courseTitle={course.title} moduleTitle={courseModule.title} weekIndex={weekIndex} />
    </div>
  )
}
