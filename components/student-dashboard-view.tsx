"use client"

import Link from "next/link"
import { ArrowRight, BookOpen, CheckCircle2, GraduationCap, Sparkles } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { CourseArtwork } from "@/components/course-artwork"
import { RevealSection } from "@/components/reveal-section"
import type { ManagedCourse } from "@/lib/course-store"
import type { EnrollmentRecord } from "@/lib/learning"
import { useLanguage } from "@/components/language-provider"
import { resolveLocalizedField } from "@/lib/i18n/types"

type ActiveCourse = {
  course: ManagedCourse
  enrollment: EnrollmentRecord
  lessonCount: number
  completedCount: number
  progress: number
}

export function StudentDashboardView({ userName, activeCourses, preview = false }: {
  userName: string
  activeCourses: ActiveCourse[]
  preview?: boolean
}) {
  const { language, t } = useLanguage()
  const totalLessons = activeCourses.reduce((total, item) => total + item.lessonCount, 0)
  const completedLessons = activeCourses.reduce((total, item) => total + item.completedCount, 0)
  const completedCourses = activeCourses.filter((item) => item.lessonCount > 0 && item.completedCount >= item.lessonCount).length
  const stats = [
    { label: t("student.enrolledCourses"), value: activeCourses.length, icon: BookOpen },
    { label: t("student.lessonsCompleted"), value: completedLessons, icon: CheckCircle2 },
    { label: t("student.coursesCompleted"), value: completedCourses, icon: GraduationCap },
    { label: t("student.learningProgress"), value: totalLessons ? `${Math.round(completedLessons / totalLessons * 100)}%` : "0%", icon: CheckCircle2 },
  ]

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {preview ? <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 sm:flex-row sm:items-center sm:justify-between">
        <div><p className="font-bold">{t("student.readOnlyPreview")}</p><p className="mt-1 text-sm">{t("student.viewingDashboard", { name: userName })}</p></div>
        <Button asChild variant="outline" className="border-amber-400 bg-white text-amber-950 hover:bg-amber-100"><Link href="/admin/preview/students">{t("student.chooseStudent")}</Link></Button>
      </div> : null}

      <header className="relative mb-7 overflow-hidden rounded-[2rem] bg-[radial-gradient(ellipse_at_top_right,_rgba(34,211,238,0.22),_transparent_38%),linear-gradient(120deg,#071226,#111b3b_65%,#152545)] px-6 py-8 text-white shadow-xl shadow-slate-950/10 ring-1 ring-slate-900/5 sm:px-9 sm:py-10">
        <div aria-hidden="true" className="particle-field" />
        <div className="pointer-events-none absolute -bottom-20 right-1/3 h-48 w-48 rounded-full bg-violet-500/20 blur-3xl" />
        <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-cyan-200"><Sparkles className="h-4 w-4" /> {t("student.learningSpace")}</p>
            <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">{t("student.welcomeBack", { name: userName.split(" ")[0] })}</h1>
            <p className="mt-2 text-slate-300">{t("student.dashboardDescription")}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {preview
              ? <Button disabled variant="outline" className="border-white/20 bg-white/5 text-white opacity-60">{t("student.assignmentsGrades")}</Button>
              : <Button asChild variant="outline" className="border-white/20 bg-white/5 text-white hover:bg-white/10"><Link data-ripple href="/dashboard/assignments">{t("student.assignmentsGrades")}</Link></Button>}
            <Button asChild className="bg-cyan-300 text-slate-950 hover:bg-cyan-200"><Link data-ripple href="/courses">{t("student.exploreCourses")} <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
          </div>
        </div>
      </header>

      <RevealSection className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ label, value, icon: Icon }, index) => (
          <Card key={label} className="course-card flex items-center gap-4 rounded-2xl border-slate-200/80 bg-white p-4 shadow-sm">
            <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${index % 2 ? "bg-violet-50 text-violet-700" : "bg-cyan-50 text-cyan-800"}`}><Icon className="h-5 w-5" /></span>
            <div><p className="text-sm text-slate-500">{label}</p><p className="text-2xl font-black text-slate-900">{value}</p></div>
          </Card>
        ))}
      </RevealSection>

      <RevealSection className="mt-8">
        <div className="mb-4 flex items-center justify-between">
          <div><h2 className="text-xl font-bold text-slate-900">{t("student.continueLearning")}</h2><p className="mt-1 text-sm text-slate-600">{t("student.pickUp")}</p></div>
          {preview
            ? <span className="text-sm font-semibold text-slate-400">{t("student.myCourses")}</span>
            : <Link href="/dashboard/my-courses" className="text-sm font-semibold text-slate-700 hover:text-slate-950">{t("student.myCourses")}</Link>}
        </div>
        {activeCourses.length ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {activeCourses.map(({ course, completedCount, lessonCount, progress }) => {
              const title = resolveLocalizedField(course.localized?.title, language, course.title, "Course")
              const category = resolveLocalizedField(course.localized?.category, language, course.category, "General")
              return (
              <Card key={course.id} className="course-card group overflow-hidden rounded-3xl border-slate-200/80 bg-white shadow-sm">
                <CourseArtwork course={{ title, category, image: course.image, artworkVersion: course.artworkVersion }} className="w-full" />
                <div className="p-5">
                  <p className="text-xs font-bold uppercase tracking-wide text-cyan-800">{category}</p>
                  <h3 className="mt-1 font-bold tracking-tight text-slate-950">{title}</h3>
                  <div className="mt-4 flex justify-between text-sm text-slate-600"><span>{t("student.progress")}</span><span>{t("student.completedOf", { completed: completedCount, total: lessonCount, progress })}</span></div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-indigo-500" style={{ width: `${progress}%` }} /></div>
                  <div className="mt-5 flex gap-2">
                    {preview
                      ? <Button disabled className="flex-1 rounded-full bg-slate-950 text-white opacity-60">{progress ? t("student.continueLearning") : t("student.startLearning")}</Button>
                      : <Button asChild className="flex-1 rounded-full bg-slate-950 text-white hover:bg-cyan-800"><Link data-ripple href={`/learn/${course.id}`}>{progress ? t("student.continueLearning") : t("student.startLearning")} <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>}
                    {progress === 100 ? <Button disabled={preview} asChild={!preview} variant="outline" className="border-cyan-200 text-cyan-900 hover:bg-cyan-50">{preview ? t("student.certificate") : <Link href={`/certificates/${course.id}`}>{t("student.certificate")}</Link>}</Button> : null}
                  </div>
                </div>
              </Card>
            )})}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
            <BookOpen className="mx-auto h-9 w-9 text-slate-400" />
            <h3 className="mt-3 font-bold text-slate-900">{t("student.journeyStarts")}</h3>
            <p className="mt-1 text-sm text-slate-600">{t("student.exploreCatalog")}</p>
            <Button asChild className="mt-4 bg-slate-900 text-white hover:bg-slate-700"><Link href="/courses">{t("student.browseCourses")} <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
          </div>
        )}
      </RevealSection>
    </div>
  )
}
