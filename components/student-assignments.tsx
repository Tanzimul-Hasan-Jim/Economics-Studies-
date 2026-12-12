"use client"

import { FormEvent, useEffect, useState } from "react"
import { CheckCircle2, ClipboardList, LoaderCircle } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { formatDhakaDateTime, getDeadlineTimestamp } from "@/lib/grading"
import { useLanguage } from "@/components/language-provider"
import { parseGoogleDriveFileId } from "@/lib/google-drive"
import { useOperationFeedback } from "@/components/operation-feedback"
import { apiOperationError } from "@/lib/api-error"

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
  const feedback = useOperationFeedback()
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [links, setLinks] = useState<Record<string, string>>({})
  const [sharingConfirmed, setSharingConfirmed] = useState<Record<string, boolean>>({})
  const [submissionErrors, setSubmissionErrors] = useState<Record<string, string>>({})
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
    setSubmissionErrors((current) => ({ ...current, [assignment.id]: "" }))
    const link = links[assignment.id]?.trim() ?? ""
    if (!parseGoogleDriveFileId(link)) {
      setSubmissionErrors((current) => ({ ...current, [assignment.id]: t("assignment.driveLinkInvalid") }))
      feedback.showError(t("assignment.driveLinkInvalid"), { issues: [{ field: `assignment-link-${assignment.id}`, fieldLabel: t("assignment.driveLinkLabel"), message: t("assignment.driveLinkInvalid") }] })
      return
    }
    if (!sharingConfirmed[assignment.id]) {
      setSubmissionErrors((current) => ({ ...current, [assignment.id]: t("assignment.driveConsentRequired") }))
      feedback.showError(t("assignment.driveConsentRequired"), { issues: [{ field: `assignment-consent-${assignment.id}`, fieldLabel: t("assignment.driveSharingConsent"), message: t("assignment.driveConsentRequired") }] })
      return
    }
    setBusyId(assignment.id)
    try {
      const response = await fetch("/api/assignments/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignmentId: assignment.id, link }),
      })
      const result = await response.json()
      if (!response.ok) throw apiOperationError(result.error || t("assignment.submitFailed"), { issues: result.issues })
      setAssignments(await fetchAssignments())
      setLinks((current) => ({ ...current, [assignment.id]: "" }))
      setSubmissionErrors((current) => ({ ...current, [assignment.id]: "" }))
      setNotice(t("assignment.submitSuccess"))
      feedback.showSuccess()
    } catch (cause) {
      setSubmissionErrors((current) => ({ ...current, [assignment.id]: cause instanceof Error ? cause.message : "Unable to submit your assignment." }))
      feedback.showError(cause, { fallback: t("assignment.submitFailed") })
    } finally {
      setBusyId("")
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-6"><p className="text-sm font-semibold text-amber-700 dark:text-amber-300">{t("assignment.workspace")}</p><h1 className="mt-1 text-3xl font-black text-slate-900">{t("assignment.title")}</h1><p className="mt-2 text-slate-600">{t("assignment.description")}</p></header>
      {error ? <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200">{error}</p> : null}
      {notice ? <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">{notice}</p> : null}
      {loading ? <div className="py-16 text-center text-slate-500"><LoaderCircle className="mx-auto mb-2 h-5 w-5 animate-spin" />{t("assignment.loading")}</div> : assignments.length ? <div className="space-y-4">
        {assignments.map((assignment) => <Card id={`assignment-${assignment.id}`} key={assignment.id} className="scroll-mt-24 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">{assignment.courseTitle}</p><h2 className="mt-1 text-xl font-bold">{assignment.title}</h2></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{t("assignment.due", { date: formatDhakaDateTime(assignment.dueDate), marks: assignment.maxMarks })}</span></div>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-600">{assignment.description}</p>
          {assignment.submission ? <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-800 dark:bg-emerald-950/40">
            <p className="flex flex-wrap items-center gap-2 font-semibold text-emerald-800 dark:text-emerald-200"><CheckCircle2 className="h-4 w-4" />{t("assignment.submitted", { date: new Date(assignment.submission.submittedAt).toLocaleString() })}{assignment.submission.isLate ? ` · ${t("assignment.late", { percent: assignment.submission.latePenaltyPercent ?? 0 })}` : ` · ${t("assignment.onTime")}`}</p>
            {assignment.submission.fileUrl ? <p className="mt-2 text-sm"><a className="font-semibold text-cyan-800 underline dark:text-cyan-300" href={assignment.submission.fileUrl} target="_blank" rel="noreferrer">{t("assignment.viewPdf", { file: assignment.submission.fileName ?? "PDF" })}</a>{assignment.submission.fileSize ? <span className="ml-2 text-slate-500">({(assignment.submission.fileSize / 1024 / 1024).toFixed(2)} MB)</span> : null}</p> : assignment.submission.answer ? <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{assignment.submission.answer}</p> : null}
            {assignment.submission.marks === null ? <p className="mt-3 text-sm font-medium text-amber-800 dark:text-amber-300">{t("assignment.awaiting")}</p> : <div className="mt-3 border-t border-emerald-200 pt-3 dark:border-emerald-800"><p className="font-bold text-emerald-900 dark:text-emerald-200">{t("assignment.finalMarks", { marks: assignment.submission.marks, total: assignment.maxMarks })}</p>{assignment.submission.isLate && assignment.submission.rawMarks != null ? <p className="mt-1 text-sm text-slate-600">{t("assignment.rawMarks", { marks: assignment.submission.rawMarks, percent: assignment.submission.latePenaltyPercent ?? 0 })}</p> : null}<p className="mt-1 text-sm text-slate-700">{assignment.submission.feedback || t("assignment.noFeedback")}</p></div>}
          </div> : <form className="mt-4" onSubmit={(event) => submit(event, assignment)}>
            {getDeadlineTimestamp(assignment.dueDate) !== null && Date.now() > (getDeadlineTimestamp(assignment.dueDate) ?? 0) ? <p className="mb-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">{t("assignment.deadlinePassed", { percent: assignment.latePenaltyPercent ?? 0 })}</p> : <p className="mb-3 text-xs text-slate-500">{t("assignment.lateAccepted", { percent: assignment.latePenaltyPercent ?? 0 })}</p>}
            <div className="mb-4 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-950 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100">
              <p className="font-bold">{t("assignment.driveInstructionsTitle")}</p>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs leading-5">
                {(["assignment.driveStep1", "assignment.driveStep2", "assignment.driveStep3", "assignment.driveStep4", "assignment.driveStep5", "assignment.driveStep6", "assignment.driveStep7"] as const).map((key) => <li key={key}>{t(key)}</li>)}
              </ol>
              <p className="mt-2 text-xs">{t("assignment.driveExample")}</p>
            </div>
            <label className="block text-sm font-semibold text-slate-700">{t("assignment.driveLinkLabel")}<input id={`assignment-link-${assignment.id}`} type="url" required inputMode="url" autoComplete="url" value={links[assignment.id] ?? ""} onChange={(event) => setLinks((current) => ({ ...current, [assignment.id]: event.target.value }))} placeholder="https://drive.google.com/file/d/FILE_ID/view?usp=sharing" className="mt-2 block w-full rounded-xl border border-slate-200 bg-white p-3 text-sm dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-400" /></label>
            <label className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-950 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200"><input id={`assignment-consent-${assignment.id}`} type="checkbox" checked={sharingConfirmed[assignment.id] ?? false} onChange={(event) => setSharingConfirmed((current) => ({ ...current, [assignment.id]: event.target.checked }))} className="mt-1 h-4 w-4 shrink-0 accent-amber-700" /><span>{t("assignment.driveSharingConsent")}</span></label>
            {submissionErrors[assignment.id] ? <p role="alert" aria-live="polite" className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-800 dark:border-red-800 dark:bg-red-950/50 dark:text-red-200">{submissionErrors[assignment.id]}</p> : null}
            <Button type="submit" disabled={busyId === assignment.id} className="mt-3 bg-slate-900 text-white">{busyId === assignment.id ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : <ClipboardList className="mr-2 h-4 w-4" />}{busyId === assignment.id ? t("assignment.submitting") : t("assignment.submit")}</Button>
          </form>}
        </Card>)}
      </div> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center"><ClipboardList className="mx-auto h-9 w-9 text-slate-400" /><h2 className="mt-3 font-bold text-slate-900">{t("assignment.none")}</h2><p className="mt-1 text-sm text-slate-500">{t("assignment.noneDescription")}</p></div>}
    </div>
  )
}
