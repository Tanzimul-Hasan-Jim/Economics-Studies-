"use client"

import Link from "next/link"
import { ArrowLeft, Medal, Sparkles, Trophy } from "lucide-react"
import { useLanguage } from "@/components/language-provider"
import { Card } from "@/components/ui/card"
import type { CourseLeaderboardRow } from "@/lib/leaderboard"

function formatMarks(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/0+$/, "").replace(/\.$/, "")
}

export function CourseLeaderboard({ courseId, courseTitle, assessmentCount, currentUserId, rows }: {
  courseId: string
  courseTitle: string
  assessmentCount: number
  currentUserId: string
  rows: CourseLeaderboardRow[]
}) {
  const { t } = useLanguage()
  const personalRow = rows.find((row) => row.userId === currentUserId)
  const studyComment = !personalRow || assessmentCount === 0
    ? t("leaderboard.commentNoAssessments")
    : personalRow.pendingGrades > 0
      ? t("leaderboard.commentPending", { count: personalRow.pendingGrades })
      : personalRow.percentage >= 90
        ? t("leaderboard.commentExcellent")
        : personalRow.percentage >= 75
          ? t("leaderboard.commentGood")
          : personalRow.percentage >= 50
            ? t("leaderboard.commentGrowing")
            : t("leaderboard.commentStart")

  return <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
    <Link href={`/learn/${courseId}`} className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-950"><ArrowLeft className="h-4 w-4" />{t("leaderboard.back")}</Link>
    <header className="mt-5 overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-indigo-950 to-cyan-900 p-6 text-white shadow-xl sm:p-9">
      <p className="flex items-center gap-2 text-sm font-semibold text-cyan-200"><Trophy className="h-4 w-4" />{t("leaderboard.title")}</p>
      <h1 className="mt-2 text-3xl font-black">{courseTitle}</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-200">{t("leaderboard.description")}</p>
    </header>

    {personalRow ? <Card className="mt-6 border-cyan-200 bg-gradient-to-r from-cyan-50 to-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-100 text-cyan-800"><Sparkles aria-hidden="true" className="h-5 w-5" /></span><div><p className="text-xs font-bold uppercase tracking-[0.12em] text-cyan-800">{t("leaderboard.studyVibe")}</p><p className="mt-1 font-semibold text-slate-950">{studyComment}</p></div></div>
        <div className="rounded-xl border border-cyan-100 bg-white px-4 py-2 text-right"><p className="text-xs font-semibold text-slate-500">{t("leaderboard.rank")}</p><p className="text-xl font-black text-cyan-900">#{personalRow.rank}<span className="ml-1 text-xs font-medium text-slate-500">/ {rows.length}</span></p></div>
      </div>
      <div className="mt-4 flex items-center gap-3"><div role="progressbar" aria-label={t("leaderboard.scoreLabel")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={personalRow.percentage} className="h-2 flex-1 overflow-hidden rounded-full bg-cyan-100"><div className="h-full rounded-full bg-cyan-700 transition-all" style={{ width: `${personalRow.percentage}%` }} /></div><span className="text-sm font-bold tabular-nums text-cyan-900">{personalRow.percentage}%</span></div>
    </Card> : null}

    <Card className="mt-6 overflow-hidden border-slate-200 p-0 shadow-sm">
      {assessmentCount === 0 ? <div className="p-8 text-center"><Trophy className="mx-auto h-9 w-9 text-slate-300" /><h2 className="mt-3 font-bold text-slate-900">{t("leaderboard.noAssessments")}</h2><p className="mt-1 text-sm text-slate-500">{t("leaderboard.noAssessmentsInfo")}</p></div>
        : rows.length ? <><div className="border-b border-slate-200 px-5 py-4"><h2 className="font-bold text-slate-900">{t("leaderboard.rankings")}</h2><p className="mt-1 text-xs text-slate-500">{t("leaderboard.dueAssessments", { count: assessmentCount })}</p></div>
          <div className="divide-y divide-slate-100">{rows.map((row) => <article key={row.userId} className={`grid grid-cols-[48px_minmax(0,1fr)] items-center gap-3 px-4 py-4 sm:grid-cols-[64px_minmax(0,1fr)_180px_100px] sm:px-6 ${row.rank <= 3 ? "bg-amber-50/40" : "bg-white"}`}>
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 font-black text-slate-700">{row.rank <= 3 ? <Medal className={`h-5 w-5 ${row.rank === 1 ? "text-amber-500" : row.rank === 2 ? "text-slate-400" : "text-orange-700"}`} /> : row.rank}</div>
            <div className="min-w-0"><h3 className="truncate font-bold text-slate-950">{row.name}</h3><p className="mt-1 text-xs text-slate-500">{row.lateSubmissions} {t("leaderboard.late")} · {row.pendingGrades} {t("leaderboard.awaitingGrade")}</p></div>
            <div className="col-start-2 text-sm text-slate-600 sm:col-start-auto">{formatMarks(row.marks)} / {formatMarks(row.possibleMarks)} {t("leaderboard.marks")}</div><div className="col-start-2 font-black text-cyan-900 sm:col-start-auto sm:text-right">{row.percentage}%</div>
          </article>)}</div></>
          : <div className="p-8 text-center"><h2 className="font-bold text-slate-900">{t("leaderboard.noStudents")}</h2><p className="mt-1 text-sm text-slate-500">{t("leaderboard.noStudentsInfo")}</p></div>}
    </Card>
  </main>
}
