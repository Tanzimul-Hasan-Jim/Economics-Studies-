"use client"

import { FormEvent, useEffect, useState } from "react"
import { CheckCircle2, ClipboardList, LoaderCircle } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { formatDhakaDateTime, getDeadlineTimestamp } from "@/lib/grading"
import { useLanguage } from "@/components/language-provider"

type Submission = { id: string; answer?: string; fileName?: string; fileSize?: number; fileUrl?: string; submittedAt: string; marks: number | null; rawMarks?: number | null; isLate?: boolean; latePenaltyPercent?: number; feedback: string }
type Assignment = {
  id: string; title: string; description: string; courseTitle: string; dueDate: string; maxMarks: number; latePenaltyPercent: number; maxFileSizeMb: number
  submission: Submission | null
}

async function fetchAssignments(): Promise<Assignment[]> {
  const response = await fetch("/api/assignments")
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || "Unable to load assignments.")
  return result.assignments as Assignment[]
}

export function StudentAssignments() {
  const { t } = useLanguage()
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [files, setFiles] = useState<Record<string, File | undefined>>({})
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState("")
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")

  useEffect(() => {
    fetchAssignments().then(setAssignments)
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Unable to load assignments."))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (loading || !window.location.hash) return
    const frame = window.requestAnimationFrame(() => document.getElementById(decodeURIComponent(window.location.hash.slice(1)))?.scrollIntoView({ behavior: "smooth", block: "center" }))
    return () => window.cancelAnimationFrame(frame)
  }, [loading, assignments])

  async function submit(event: FormEvent<HTMLFormElement>, assignment: Assignment) {
    event.preventDefault()
    setError("")
    setNotice("")
    const file = files[assignment.id]
    if (!file) {
      setError(t("assignment.choosePdf"))
      return
    }
    if (!file.name.toLowerCase().endsWith(".pdf") || !["", "application/pdf", "application/octet-stream"].includes(file.type)) {
      setError(t("assignment.pdfOnly"))
      return
    }
    if (file.size === 0 || file.size > assignment.maxFileSizeMb * 1024 * 1024) {
      setError(t("assignment.pdfMax", { size: assignment.maxFileSizeMb }))
      return
    }
    setBusyId(assignment.id)
    try {
      const body = new FormData()
      body.append("assignmentId", assignment.id)
      body.append("file", file)
      const response = await fetch("/api/assignments/submissions", {
        method: "POST",
        body,
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "Unable to submit your assignment.")
      setAssignments(await fetchAssignments())
      setFiles((current) => ({ ...current, [assignment.id]: undefined }))
      setNotice(t("assignment.submitSuccess"))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to submit your assignment.")
    } finally {
      setBusyId("")
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-6"><p className="text-sm font-semibold text-amber-700">{t("assignment.workspace")}</p><h1 className="mt-1 text-3xl font-black text-slate-900">{t("assignment.title")}</h1><p className="mt-2 text-slate-600">{t("assignment.description")}</p></header>
      {error ? <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
      {notice ? <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</p> : null}
      {loading ? <div className="py-16 text-center text-slate-500"><LoaderCircle className="mx-auto mb-2 h-5 w-5 animate-spin" />{t("assignment.loading")}</div> : assignments.length ? <div className="space-y-4">
        {assignments.map((assignment) => <Card id={`assignment-${assignment.id}`} key={assignment.id} className="scroll-mt-24 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-amber-700">{assignment.courseTitle}</p><h2 className="mt-1 text-xl font-bold">{assignment.title}</h2></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{t("assignment.due", { date: formatDhakaDateTime(assignment.dueDate), marks: assignment.maxMarks })}</span></div>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-600">{assignment.description}</p>
          {assignment.submission ? <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
            <p className="flex flex-wrap items-center gap-2 font-semibold text-emerald-800"><CheckCircle2 className="h-4 w-4" />{t("assignment.submitted", { date: new Date(assignment.submission.submittedAt).toLocaleString() })}{assignment.submission.isLate ? ` · ${t("assignment.late", { percent: assignment.submission.latePenaltyPercent ?? 0 })}` : ` · ${t("assignment.onTime")}`}</p>
            {assignment.submission.fileUrl ? <p className="mt-2 text-sm"><a className="font-semibold text-cyan-800 underline" href={assignment.submission.fileUrl} target="_blank" rel="noreferrer">{t("assignment.viewPdf", { file: assignment.submission.fileName ?? "PDF" })}</a>{assignment.submission.fileSize ? <span className="ml-2 text-slate-500">({(assignment.submission.fileSize / 1024 / 1024).toFixed(2)} MB)</span> : null}</p> : assignment.submission.answer ? <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{assignment.submission.answer}</p> : null}
            {assignment.submission.marks === null ? <p className="mt-3 text-sm font-medium text-amber-800">{t("assignment.awaiting")}</p> : <div className="mt-3 border-t border-emerald-200 pt-3"><p className="font-bold text-emerald-900">{t("assignment.finalMarks", { marks: assignment.submission.marks, total: assignment.maxMarks })}</p>{assignment.submission.isLate && assignment.submission.rawMarks != null ? <p className="mt-1 text-sm text-slate-600">{t("assignment.rawMarks", { marks: assignment.submission.rawMarks, percent: assignment.submission.latePenaltyPercent ?? 0 })}</p> : null}<p className="mt-1 text-sm text-slate-700">{assignment.submission.feedback || t("assignment.noFeedback")}</p></div>}
          </div> : <form className="mt-4" onSubmit={(event) => submit(event, assignment)}>
            {getDeadlineTimestamp(assignment.dueDate) !== null && Date.now() > (getDeadlineTimestamp(assignment.dueDate) ?? 0) ? <p className="mb-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{t("assignment.deadlinePassed", { percent: assignment.latePenaltyPercent ?? 0 })}</p> : <p className="mb-3 text-xs text-slate-500">{t("assignment.lateAccepted", { percent: assignment.latePenaltyPercent ?? 0 })}</p>}
            <label className="block text-sm font-semibold text-slate-700">{t("assignment.uploadPdf")}<input type="file" required accept="application/pdf,.pdf" onChange={(event) => setFiles((current) => ({ ...current, [assignment.id]: event.target.files?.[0] }))} className="mt-2 block w-full rounded-xl border border-slate-200 bg-white p-3 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-amber-50 file:px-3 file:py-2 file:font-semibold file:text-amber-900" /><span className="mt-1 block text-xs font-normal text-slate-500">{t("assignment.pdfLimit", { size: assignment.maxFileSizeMb })}</span></label>
            <Button type="submit" disabled={busyId === assignment.id} className="mt-3 bg-slate-900 text-white">{busyId === assignment.id ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : <ClipboardList className="mr-2 h-4 w-4" />}{busyId === assignment.id ? t("assignment.submitting") : t("assignment.submit")}</Button>
          </form>}
        </Card>)}
      </div> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center"><ClipboardList className="mx-auto h-9 w-9 text-slate-400" /><h2 className="mt-3 font-bold text-slate-900">{t("assignment.none")}</h2><p className="mt-1 text-sm text-slate-500">{t("assignment.noneDescription")}</p></div>}
    </div>
  )
}
