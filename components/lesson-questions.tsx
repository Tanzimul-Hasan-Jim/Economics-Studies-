"use client"

import { FormEvent, useCallback, useEffect, useState } from "react"
import { Clock3, LoaderCircle, MessageCircle, Send } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useLanguage } from "@/components/language-provider"
import { useOperationFeedback } from "@/components/operation-feedback"
import { apiOperationError } from "@/lib/api-error"
import { POLLING_INTERVAL_MS } from "@/lib/polling-policy"

type LessonQuestion = {
  id: string
  question: string
  answer: string | null
  createdAt: string
  answeredAt: string | null
  expiresAt: string
}

function formatDhakaDate(value: string, language: "en" | "bn") {
  return new Date(value).toLocaleString(language === "bn" ? "bn-BD" : "en-BD", {
    timeZone: "Asia/Dhaka",
    dateStyle: "medium",
    timeStyle: "short",
  })
}

export function LessonQuestions({ courseId, lessonId }: { courseId: string; lessonId: string }) {
  const { language, t } = useLanguage()
  const feedback = useOperationFeedback()
  const [questions, setQuestions] = useState<LessonQuestion[]>([])
  const [draft, setDraft] = useState("")
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")

  const loadQuestions = useCallback(async () => {
    const response = await fetch(`/api/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/questions`, { cache: "no-store" })
    const result = await response.json() as { error?: string; questions: LessonQuestion[] }
    if (!response.ok) throw new Error(t("lessonQuestions.errorLoad"))
    setQuestions(result.questions)
    setError("")
  }, [courseId, lessonId, t])

  useEffect(() => {
    let active = true
    let checking = false
    setLoading(true)
    setError("")
    const update = () => {
      if (!active || checking || document.visibilityState !== "visible" || !navigator.onLine) return
      checking = true
      void loadQuestions()
        .catch(() => {
          if (active) setError(t("lessonQuestions.errorLoad"))
        })
        .finally(() => {
          checking = false
          if (active) setLoading(false)
        })
    }
    update()
    const refreshWhenAvailable = () => { if (document.visibilityState === "visible" && navigator.onLine) update() }
    const interval = window.setInterval(refreshWhenAvailable, POLLING_INTERVAL_MS.lessonQuestions)
    document.addEventListener("visibilitychange", refreshWhenAvailable)
    window.addEventListener("online", refreshWhenAvailable)
    return () => {
      active = false
      window.clearInterval(interval)
      document.removeEventListener("visibilitychange", refreshWhenAvailable)
      window.removeEventListener("online", refreshWhenAvailable)
    }
  }, [loadQuestions, t])

  async function submitQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (draft.trim().length < 5) return
    setBusy(true)
    setError("")
    setNotice("")
    try {
      const response = await fetch(`/api/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/questions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: draft }),
      })
      const result = await response.json() as { error?: string; question: LessonQuestion; issues?: unknown }
      if (!response.ok) throw apiOperationError(result.error || t("lessonQuestions.errorSend"), { issues: result.issues })
      setQuestions((current) => [result.question, ...current])
      setDraft("")
      setNotice(t("lessonQuestions.sent"))
      feedback.showSuccess()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("lessonQuestions.errorSend"))
      feedback.showError(cause, { fallback: t("lessonQuestions.errorSend") })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-labelledby="lesson-questions-title" className="mt-5 rounded-2xl border border-cyan-100 bg-cyan-50/40 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-100 text-cyan-800"><MessageCircle aria-hidden="true" className="h-5 w-5" /></span>
        <div>
          <h3 id="lesson-questions-title" className="font-bold text-slate-950">{t("lessonQuestions.title")}</h3>
          <p className="mt-1 text-xs leading-5 text-slate-600">{t("lessonQuestions.description")}</p>
        </div>
        <Button type="button" size="sm" variant="outline" disabled={loading} onClick={() => { setLoading(true); setError(""); void loadQuestions().catch(() => setError(t("lessonQuestions.errorLoad"))).finally(() => setLoading(false)) }} className="ml-auto shrink-0">{t("lessonQuestions.refresh")}</Button>
      </div>

      <form onSubmit={submitQuestion} className="mt-4">
        <label htmlFor="lesson-question-draft" className="sr-only">{t("lessonQuestions.label")}</label>
        <textarea
          id="lesson-question-draft"
          value={draft}
          onChange={(event) => { setDraft(event.target.value); setError(""); setNotice("") }}
          maxLength={2000}
          minLength={5}
          required
          rows={3}
          placeholder={t("lessonQuestions.placeholder")}
          className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm leading-6 text-slate-800 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
        />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-slate-500">{draft.length}/2000</span>
          <Button type="submit" disabled={busy || draft.trim().length < 5} size="sm" className="bg-cyan-800 text-white hover:bg-cyan-700">
            {busy ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
            {busy ? t("lessonQuestions.sending") : t("lessonQuestions.send")}
          </Button>
        </div>
      </form>

      {error ? <p role="alert" className="mt-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p> : null}
      {notice ? <p role="status" className="mt-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p> : null}

      <div className="mt-4 space-y-3">
        {loading ? <p className="text-sm text-slate-500">{t("lessonQuestions.loading")}</p> : questions.length ? questions.map((item) => (
          <article key={item.id} className="rounded-xl border border-slate-200 bg-white p-3.5">
            <p className="whitespace-pre-wrap text-sm leading-6 text-slate-800">{item.question}</p>
            <p className="mt-2 text-[11px] text-slate-500">{t("lessonQuestions.askedAt")} {"\u00b7"} {formatDhakaDate(item.createdAt, language)}</p>
            {item.answer ? (
              <div className="mt-3 rounded-lg border-l-4 border-cyan-600 bg-cyan-50 p-3">
                <p className="text-xs font-bold text-cyan-900">{t("lessonQuestions.staffAnswer")}</p>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-800">{item.answer}</p>
                <p className="mt-2 flex items-center gap-1 text-[11px] text-slate-500"><Clock3 className="h-3 w-3" />{t("lessonQuestions.expiresAt")} {formatDhakaDate(item.expiresAt, language)}</p>
              </div>
            ) : (
              <p className="mt-2 text-xs font-medium text-amber-800">{t("lessonQuestions.waiting")} {"\u00b7"} {t("lessonQuestions.expiresAt")} {formatDhakaDate(item.expiresAt, language)}</p>
            )}
          </article>
        )) : !loading ? <p className="rounded-lg border border-dashed border-slate-300 bg-white/70 p-3 text-sm text-slate-500">{t("lessonQuestions.empty")}</p> : null}
      </div>
    </section>
  )
}
