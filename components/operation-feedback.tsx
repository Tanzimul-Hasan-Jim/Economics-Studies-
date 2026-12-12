"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"
import { AlertTriangle, ArrowRight } from "lucide-react"
import { useLanguage } from "@/components/language-provider"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

export type OperationIssue = { field?: string; fieldLabel?: string; message: string; target?: HTMLElement }
type FeedbackError = { message: string; issues: OperationIssue[] }
type FeedbackContextValue = {
  showError: (error: unknown, options?: { fallback?: string; issues?: OperationIssue[] }) => void
  showSuccess: (description?: string) => void
}

const FeedbackContext = createContext<FeedbackContextValue | null>(null)

const fieldTranslationKeys: Record<string, string> = {
  title: "admin.courseTitle", localizedTitle: "admin.courseTitle", studentLevel: "admin.studentGroup", category: "admin.courseCategory",
  description: "admin.fullDescription", shortDescription: "admin.shortDescription", instructor: "admin.instructor", schedule: "admin.liveSchedule",
  liveClassDays: "admin.liveDays", supportClassSchedule: "admin.supportSchedule", supportClassDays: "admin.supportDays", kickoffAt: "admin.batchStart",
  courseEndAt: "admin.courseEnd", price: "admin.price", discount: "admin.discount", image: "admin.thumbnailUrl", learningOutcomes: "admin.learningOutcomes",
  content: "admin.curriculumNotes", batch: "admin.batchName", language: "admin.books.language", level: "admin.books.academicLevel",
  author: "admin.books.author", pdfUrl: "admin.books.pdfLink", edition: "admin.books.edition", enrollmentOpen: "admin.acceptEnrollments",
  email: "auth.email", password: "auth.password", name: "auth.name", phoneNumber: "auth.phoneNumber",
  transactionId: "payment.transactionId", senderNumber: "payment.senderNumber", reference: "payment.referenceCode", provider: "payment.chooseProvider",
  link: "assignment.driveLinkLabel", answer: "admin.questions.answer", question: "lessonQuestions.label", comment: "reviews.comment", rating: "reviews.ratingLabel",
  titleEn: "admin.notice.titleEnglish", titleBn: "admin.notice.titleBengali", messageEn: "admin.notice.messageEnglish", messageBn: "admin.notice.messageBengali",
  courseId: "admin.notice.course", studentId: "admin.notice.student", dueDate: "admin.assignment.due", maxMarks: "admin.assignment.maxMarks",
}

function normalizeIssue(value: unknown): OperationIssue | null {
  if (!value || typeof value !== "object") return null
  const issue = value as { field?: unknown; path?: unknown; fieldLabel?: unknown; message?: unknown; target?: unknown }
  const field = typeof issue.field === "string" ? issue.field : Array.isArray(issue.path) ? issue.path.map(String).join(".") : undefined
  const message = typeof issue.message === "string" ? issue.message : ""
  if (!message) return null
  return { ...(field ? { field } : {}), ...(typeof issue.fieldLabel === "string" ? { fieldLabel: issue.fieldLabel } : {}), message, ...(issue.target instanceof HTMLElement ? { target: issue.target } : {}) }
}

function targetForField(field?: string) {
  if (!field || typeof document === "undefined") return null
  const direct = document.getElementById(field)
  if (direct instanceof HTMLElement) return direct
  const suffix = field.split(".").at(-1) ?? field
  const exactName = Array.from(document.querySelectorAll<HTMLElement>("[name]"))
    .find((element) => element.getAttribute("name") === field || element.getAttribute("name") === suffix)
  if (exactName) return exactName
  return Array.from(document.querySelectorAll<HTMLElement>("[data-field]"))
    .find((element) => element.dataset.field === field || element.dataset.field === suffix) ?? null
}

export function OperationFeedbackProvider({ children }: { children: React.ReactNode }) {
  const { t } = useLanguage()
  const [error, setError] = useState<FeedbackError | null>(null)
  const pendingNativeIssues = useRef<OperationIssue[]>([])
  const nativeIssueFrame = useRef<number | null>(null)

  const showError = useCallback((cause: unknown, options?: { fallback?: string; issues?: OperationIssue[] }) => {
    toast.dismiss()
    const candidate = cause && typeof cause === "object" ? cause as { message?: unknown; error?: unknown; issues?: unknown } : null
    const serverIssues = Array.isArray(candidate?.issues) ? candidate.issues.map(normalizeIssue).filter((issue): issue is OperationIssue => Boolean(issue)) : []
    const explicitIssues = options?.issues?.map(normalizeIssue).filter((issue): issue is OperationIssue => Boolean(issue)) ?? []
    const rawMessage = typeof candidate?.message === "string" ? candidate.message : typeof candidate?.error === "string" ? candidate.error : typeof cause === "string" ? cause : ""
    const message = rawMessage && !/^(?:TypeError: )?(?:failed to fetch|networkerror|load failed)$/i.test(rawMessage.trim())
      ? rawMessage
      : options?.fallback ?? t("feedback.networkError")
    setError({ message, issues: [...explicitIssues, ...serverIssues] })
  }, [t])

  const showSuccess = useCallback((description?: string) => {
    toast.success(t("feedback.successTitle"), { description: description || t("feedback.successDescription"), duration: 3500 })
  }, [t])

  useEffect(() => {
    function onInvalid(event: Event) {
      const element = event.target
      if (!(element instanceof HTMLElement)) return
      event.preventDefault()
      const labelElement = element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement ? element.labels?.[0] : null
      const label = labelElement?.innerText?.trim() || element.getAttribute("aria-label") || (element instanceof HTMLInputElement ? element.name : "") || t("feedback.unnamedField")
      const isRequired = element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement ? element.validity.valueMissing : false
      pendingNativeIssues.current.push({
        field: element.id || element.getAttribute("name") || undefined,
        fieldLabel: label,
        message: isRequired ? t("feedback.requiredField") : t("feedback.correctField"),
        target: element,
      })
      if (nativeIssueFrame.current !== null) return
      nativeIssueFrame.current = window.requestAnimationFrame(() => {
        nativeIssueFrame.current = null
        const issues = pendingNativeIssues.current
        pendingNativeIssues.current = []
        showError(t("feedback.correctHighlightedFields"), { issues })
      })
    }
    document.addEventListener("invalid", onInvalid, true)
    return () => {
      document.removeEventListener("invalid", onInvalid, true)
      if (nativeIssueFrame.current !== null) window.cancelAnimationFrame(nativeIssueFrame.current)
    }
  }, [showError, t])

  const value = useMemo(() => ({ showError, showSuccess }), [showError, showSuccess])

  function issueLabel(issue: OperationIssue) {
    if (issue.fieldLabel) return issue.fieldLabel
    const field = issue.field?.split(".").at(-1) ?? ""
    const key = fieldTranslationKeys[field]
    if (key) return t(key as Parameters<typeof t>[0])
    return field ? field.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (first) => first.toUpperCase()) : t("feedback.generalIssue")
  }

  function goToField(issue: OperationIssue) {
    const target = issue.target?.isConnected ? issue.target : targetForField(issue.field)
    if (!target) return
    setError(null)
    window.requestAnimationFrame(() => {
      target.scrollIntoView({ behavior: "smooth", block: "center" })
      target.focus({ preventScroll: true })
      const previousOutline = target.style.outline
      const previousOffset = target.style.outlineOffset
      target.style.outline = "3px solid #e11d48"
      target.style.outlineOffset = "2px"
      window.setTimeout(() => {
        target.style.outline = previousOutline
        target.style.outlineOffset = previousOffset
      }, 3500)
    })
  }

  return <FeedbackContext.Provider value={value}>
    {children}
    <Dialog open={Boolean(error)} onOpenChange={(open) => { if (!open) setError(null) }}>
      <DialogContent closeLabel={t("feedback.close")} className="max-h-[min(86vh,42rem)] max-w-xl overflow-y-auto border-rose-200 bg-white text-slate-950 dark:border-rose-900 dark:bg-slate-950 dark:text-slate-50">
        <DialogHeader className="pr-8 text-left">
          <DialogTitle className="flex items-center gap-2 text-rose-800 dark:text-rose-200"><AlertTriangle className="h-5 w-5 shrink-0" />{t("feedback.errorTitle")}</DialogTitle>
          <DialogDescription className="text-slate-600 dark:text-slate-300">{t("feedback.errorDescription")}</DialogDescription>
        </DialogHeader>
        {error ? <div role="alert" aria-live="assertive" className="space-y-3">
          <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm font-semibold text-rose-950 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-100">{error.message}</p>
          {error.issues.length ? <ul className="space-y-2">
            {error.issues.map((issue, index) => <li key={`${issue.field ?? "general"}-${index}`} className="flex flex-col gap-2 rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-700 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0"><p className="font-semibold">{issueLabel(issue)}</p><p className="mt-0.5 text-slate-600 dark:text-slate-300">{issue.message}</p></div>
              {(issue.target?.isConnected || targetForField(issue.field)) ? <Button type="button" size="sm" variant="outline" className="shrink-0" onClick={() => goToField(issue)}><ArrowRight className="mr-1 h-4 w-4" />{t("feedback.goToField")}</Button> : null}
            </li>)}
          </ul> : null}
        </div> : null}
        <DialogFooter><Button type="button" onClick={() => setError(null)}>{t("feedback.close")}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </FeedbackContext.Provider>
}

export function useOperationFeedback() {
  const value = useContext(FeedbackContext)
  if (!value) throw new Error("useOperationFeedback must be used within OperationFeedbackProvider")
  return value
}
