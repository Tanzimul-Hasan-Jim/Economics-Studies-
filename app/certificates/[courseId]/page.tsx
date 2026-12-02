import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { ArrowLeft } from "lucide-react"

import { PrintCertificate } from "@/components/print-certificate"
import { getCurrentUser } from "@/lib/auth"
import { getCourses } from "@/lib/course-store"
import { getCourseLessons, getUserEnrollments } from "@/lib/learning"

export default async function CertificatePage({
  params,
}: {
  params: Promise<{ courseId: string }>
}) {
  const { courseId } = await params
  const user = await getCurrentUser()
  if (!user) redirect(`/login?next=${encodeURIComponent(`/certificates/${courseId}`)}`)
  if (user.role !== "STUDENT") redirect("/admin")

  const course = (await getCourses()).find((item) => item.id === courseId)
  if (!course) notFound()

  const enrollment = (await getUserEnrollments(user.id)).find((item) => item.courseId === courseId)
  if (!enrollment) redirect(`/courses/${courseId}`)
  const lessons = await getCourseLessons(courseId, true)
  const completed = lessons.length > 0 && lessons.every((lesson) => enrollment.completedLessonIds.includes(lesson.id))
  if (!completed) redirect(`/learn/${courseId}`)

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <Link href="/dashboard" className="no-print inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-950">
        <ArrowLeft className="h-4 w-4" /> Back to dashboard
      </Link>
      <PrintCertificate
        studentName={user.name}
        courseTitle={course.title}
        issuedDate={`Issued ${new Intl.DateTimeFormat("en-BD", { dateStyle: "long", timeZone: "Asia/Dhaka" }).format(new Date())}`}
      />
    </div>
  )
}
