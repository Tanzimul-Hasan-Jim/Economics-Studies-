import Link from "next/link"
import { ArrowLeft, Medal, Sparkles, Trophy } from "lucide-react"

import { Card } from "@/components/ui/card"
import type { CourseLeaderboardRow } from "@/lib/leaderboard"

function formatMarks(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/0+$/, "").replace(/\.$/, "")
}

function getStudyComment(percentage: number, pendingGrades: number, assessmentCount: number) {
  if (assessmentCount === 0) return "প্রথম quiz বা assessment শুরু হলেই আপনার progress এখানে দেখা যাবে।"
  if (pendingGrades > 0) return `আপনার ${pendingGrades}টি submission grade-এর অপেক্ষায়—grade হলে rank আবার আপডেট হবে।`
  if (percentage >= 90) return "গ্রাফের trend-এর মতোই আপনার স্কোর ঊর্ধ্বমুখী—দারুণ করছেন!"
  if (percentage >= 75) return "ভালো ছন্দে আছেন—আরেকটু practice করলে podium একদম নাগালে।"
  if (percentage >= 50) return "ধীরে-সুস্থে এগোচ্ছেন—ছোট ছোট practice-ই rank বাড়ানোর secret sauce।"
  return "বইয়ের সাথে এখনো পরিচয় হয়নি? আজ ১৫ মিনিট সময় দিন—কালকের আপনি ধন্যবাদ দেবে!"
}

export function CourseLeaderboard({
  courseId,
  courseTitle,
  assessmentCount,
  currentUserId,
  rows,
}: {
  courseId: string
  courseTitle: string
  assessmentCount: number
  currentUserId: string
  rows: CourseLeaderboardRow[]
}) {
  const personalRow = rows.find((row) => row.userId === currentUserId)

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <Link href={`/learn/${courseId}`} className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-950">
        <ArrowLeft className="h-4 w-4" /> Back to course
      </Link>
      <header className="mt-5 overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-indigo-950 to-cyan-900 p-6 text-white shadow-xl sm:p-9">
        <p className="flex items-center gap-2 text-sm font-semibold text-cyan-200"><Trophy className="h-4 w-4" /> Course leaderboard</p>
        <h1 className="mt-2 text-3xl font-black">{courseTitle}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-200">
          Students are ranked by total adjusted marks from open practice quizzes and assessments whose deadlines have passed. Missing work and ungraded submissions currently count as zero.
        </p>
      </header>

      {personalRow ? (
        <Card className="mt-6 border-cyan-200 bg-gradient-to-r from-cyan-50 to-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-100 text-cyan-800"><Sparkles aria-hidden="true" className="h-5 w-5" /></span>
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-cyan-800">আপনার study vibe</p>
                <p className="mt-1 font-semibold text-slate-950">{getStudyComment(personalRow.percentage, personalRow.pendingGrades, assessmentCount)}</p>
              </div>
            </div>
            <div className="rounded-xl border border-cyan-100 bg-white px-4 py-2 text-right">
              <p className="text-xs font-semibold text-slate-500">আপনার rank</p>
              <p className="text-xl font-black text-cyan-900">#{personalRow.rank}<span className="ml-1 text-xs font-medium text-slate-500">/ {rows.length}</span></p>
            </div>
          </div>
          <div className="mt-4 flex items-center gap-3">
            <div
              role="progressbar"
              aria-label="Your assessment score"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={personalRow.percentage}
              className="h-2 flex-1 overflow-hidden rounded-full bg-cyan-100"
            >
              <div className="h-full rounded-full bg-cyan-700 transition-all" style={{ width: `${personalRow.percentage}%` }} />
            </div>
            <span className="text-sm font-bold tabular-nums text-cyan-900">{personalRow.percentage}%</span>
          </div>
        </Card>
      ) : null}

      <Card className="mt-6 overflow-hidden border-slate-200 p-0 shadow-sm">
        {assessmentCount === 0 ? (
          <div className="p-8 text-center">
            <Trophy className="mx-auto h-9 w-9 text-slate-300" />
            <h2 className="mt-3 font-bold text-slate-900">No assessments are open or due yet</h2>
            <p className="mt-1 text-sm text-slate-500">The leaderboard will update when a practice quiz opens or an assessment deadline passes.</p>
          </div>
        ) : rows.length ? (
          <>
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="font-bold text-slate-900">Rankings</h2>
              <p className="mt-1 text-xs text-slate-500">{assessmentCount} due assessments · late penalties already applied</p>
            </div>
            <div className="divide-y divide-slate-100">
              {rows.map((row) => (
                <article key={row.userId} className={`grid grid-cols-[48px_minmax(0,1fr)] items-center gap-3 px-4 py-4 sm:grid-cols-[64px_minmax(0,1fr)_180px_100px] sm:px-6 ${row.rank <= 3 ? "bg-amber-50/40" : "bg-white"}`}>
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 font-black text-slate-700">
                    {row.rank <= 3 ? <Medal className={`h-5 w-5 ${row.rank === 1 ? "text-amber-500" : row.rank === 2 ? "text-slate-400" : "text-orange-700"}`} /> : row.rank}
                  </div>
                  <div className="min-w-0">
                    <h3 className="truncate font-bold text-slate-950">{row.name}</h3>
                    <p className="mt-1 text-xs text-slate-500">{row.lateSubmissions} late · {row.pendingGrades} awaiting grade</p>
                  </div>
                  <div className="col-start-2 text-sm text-slate-600 sm:col-start-auto">
                    {formatMarks(row.marks)} / {formatMarks(row.possibleMarks)} marks
                  </div>
                  <div className="col-start-2 font-black text-cyan-900 sm:col-start-auto sm:text-right">{row.percentage}%</div>
                </article>
              ))}
            </div>
          </>
        ) : (
          <div className="p-8 text-center">
            <h2 className="font-bold text-slate-900">No enrolled students yet</h2>
            <p className="mt-1 text-sm text-slate-500">Enrolled students will appear here.</p>
          </div>
        )}
      </Card>
    </main>
  )
}
