"use client"

import Link from "next/link"
import { ArrowRight, Award, BookOpen } from "lucide-react"
import { useLanguage } from "@/components/language-provider"
import { resolveLocalizedField } from "@/lib/i18n/types"
import type { ManagedCourse } from "@/lib/course-store"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { CourseArtwork } from "@/components/course-artwork"

type CourseItem = { course: ManagedCourse; lessonCount: number; completedCount: number }

export function MyCoursesView({ courses }: { courses: CourseItem[] }) {
  const { language, t } = useLanguage()
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-800">{t("student.learningSpace")}</p><h1 className="mt-1 text-3xl font-black tracking-tight text-slate-950">{t("student.myCourses")}</h1></div>
        <Button asChild className="rounded-full bg-slate-950 text-white hover:bg-cyan-800"><Link href="/courses">{t("student.exploreCourses")} <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
      </div>
      {courses.length ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{courses.map(({ course, lessonCount, completedCount }) => {
        const progress = lessonCount ? Math.round(completedCount / lessonCount * 100) : 0
        const title = resolveLocalizedField(course.localized?.title, language, course.title, "Course")
        const category = resolveLocalizedField(course.localized?.category, language, course.category, "General")
        return <Card key={course.id} className="group overflow-hidden rounded-3xl border-slate-200/80 bg-white shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-xl hover:shadow-slate-950/10">
          <CourseArtwork course={{ title, category, image: course.image, artworkVersion: course.artworkVersion }} className="w-full" />
          <div className="p-5"><p className="text-xs font-bold uppercase tracking-wide text-cyan-800">{category}</p><h2 className="mt-1 text-lg font-bold tracking-tight text-slate-950">{title}</h2>
            <p className="mt-2 text-sm text-slate-600">{t("student.completedOf", { completed: completedCount, total: lessonCount, progress })}</p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-indigo-500 transition-all" style={{ width: `${progress}%` }} /></div>
            <div className="mt-5 flex gap-2"><Button asChild className="flex-1 rounded-full bg-slate-950 text-white hover:bg-cyan-800"><Link href={`/learn/${course.id}`}><BookOpen className="mr-2 h-4 w-4" />{t("student.continueLearning")}</Link></Button>
              {progress === 100 ? <Button asChild variant="outline" className="border-cyan-200 text-cyan-900 hover:bg-cyan-50"><Link href={`/certificates/${course.id}`}><Award className="mr-2 h-4 w-4" />{t("student.certificate")}</Link></Button> : null}</div>
          </div>
        </Card>
      })}</div> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center"><BookOpen className="mx-auto h-10 w-10 text-slate-400"/><h2 className="mt-4 text-lg font-bold text-slate-900">{t("student.yetEnrolled")}</h2><p className="mt-2 text-sm text-slate-600">{t("student.enrollPrompt")}</p><Button asChild className="mt-5 bg-slate-900 text-white hover:bg-slate-700"><Link href="/courses">{t("student.browseCourses")} <ArrowRight className="ml-2 h-4 w-4" /></Link></Button></div>}
    </div>
  )
}
