"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { CheckCircle2, Clock3, Download, LoaderCircle, XCircle } from "lucide-react"
import Image from "next/image"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { formatDhakaDateTime } from "@/lib/grading"
import { useLanguage } from "@/components/language-provider"
import { resolveLocalizedField, type LocalizedText } from "@/lib/i18n/types"
import { googleDriveImageUrlFromShareLink } from "@/lib/google-drive"
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { useOperationFeedback } from "@/components/operation-feedback"

type PublicQuiz = { title: string; localizedTitle?: LocalizedText; durationMinutes: number; practice: boolean; deadlineAt: string; latePenaltyPercent: number; questions: Array<{ prompt: string; localizedPrompt?: LocalizedText; options: string[]; localizedOptions?: { en?: string[]; bn?: string[] }; stimulusImageUrl?: string }> }
type QuizReviewQuestion = {
  prompt: string
  localizedPrompt?: LocalizedText
  options: string[]
  localizedOptions?: { en?: string[]; bn?: string[] }
  selectedOption: number
  correctOption: number
  explanation: string
  localizedExplanation?: LocalizedText
  stimulusImageUrl?: string
  isCorrect: boolean
}
type Attempt = { startedAt: string; submittedAt?: string; score?: number; rawScore?: number; isLate?: boolean; latePenaltyPercent?: number; totalQuestions: number; answers?: number[] }

function translatedQuestion(question: QuizReviewQuestion | PublicQuiz["questions"][number], language: "en" | "bn") {
  return {
    prompt: resolveLocalizedField(question.localizedPrompt, language, question.prompt, "Question"),
    options: question.options.map((option, index) => resolveLocalizedField({ en: question.localizedOptions?.en?.[index], bn: question.localizedOptions?.bn?.[index] }, language, option, option)),
  }
}

export function QuizAttemptForm({ courseId, courseTitle, moduleTitle, weekIndex }: { courseId: string; courseTitle: string; moduleTitle: string; weekIndex: number }) {
  const { language, t } = useLanguage()
  const feedback = useOperationFeedback()
  const [quiz, setQuiz] = useState<PublicQuiz | null>(null)
  const [attempt, setAttempt] = useState<Attempt | null>(null)
  const [review, setReview] = useState<QuizReviewQuestion[] | null>(null)
  const [answers, setAnswers] = useState<number[]>([])
  const answersRef = useRef(answers)
  const [remainingMs, setRemainingMs] = useState(0)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({})
  const url = `/api/quizzes/${encodeURIComponent(courseId)}/${weekIndex}`

  const refresh = useCallback(async () => {
    const response = await fetch(url, { cache: "no-store" })
    const result = await response.json()
    if (!response.ok) throw new Error(result.error || t("quiz.loadFailed"))
    const loadedQuiz = result.quiz as PublicQuiz
    const loadedAttempt = result.attempt as Attempt | null
    setQuiz(loadedQuiz)
    setAttempt(loadedAttempt)
    setReview(Array.isArray(result.review) ? result.review as QuizReviewQuestion[] : null)
    setRemainingMs(result.remainingMs as number)
    const savedAnswers = Array.isArray(loadedAttempt?.answers) ? loadedAttempt.answers : []
    const nextAnswers = loadedQuiz.questions.map((question, index) => {
      const answer = savedAnswers[index]
      return Number.isInteger(answer) && answer >= -1 && answer < question.options.length ? answer : -1
    })
    setAnswers(nextAnswers)
    answersRef.current = nextAnswers
  }, [t, url])

  useEffect(() => {
    let active = true
    void refresh().catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : t("quiz.loadFailed"))
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [refresh, t])

  async function start() {
    setBusy(true)
    setError("")
    try {
      const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "start" }) })
      const result = await response.json()
      if (!response.ok) {
        if (response.status === 409 && result.attempt?.submittedAt) {
          setAttempt(result.attempt as Attempt)
          setReview(Array.isArray(result.review) ? result.review as QuizReviewQuestion[] : null)
          return
        }
        throw new Error(result.error || t("quiz.startFailed"))
      }
      await refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to start the quiz.")
      feedback.showError(cause, { fallback: t("quiz.startFailed") })
    } finally {
      setBusy(false)
    }
  }

  const submit = useCallback(async (submittedAnswers: number[]) => {
    if (busy) return
    setBusy(true)
    setError("")
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "submit", answers: submittedAnswers }),
      })
      const result = await response.json()
      if (!response.ok) {
        if (response.status === 409 && result.attempt?.submittedAt) {
          setAttempt(result.attempt as Attempt)
          setReview(Array.isArray(result.review) ? result.review as QuizReviewQuestion[] : null)
          return
        }
        throw new Error(result.error || t("quiz.submitFailed"))
      }
      const submittedAttempt = result.attempt as Attempt
      setAttempt(submittedAttempt)
      setReview(result.review as QuizReviewQuestion[])
      toast.success(t("quiz.toastTitle"), {
        description: t("quiz.toastDescription", { score: submittedAttempt.score ?? 0, total: submittedAttempt.totalQuestions }),
      })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to submit the quiz.")
      feedback.showError(cause, { fallback: t("quiz.submitFailed") })
    } finally {
      setBusy(false)
    }
  }, [busy, feedback, t, url])

  useEffect(() => {
    if (!attempt || attempt.submittedAt || remainingMs <= 0) return
    const interval = window.setInterval(() => setRemainingMs((time) => Math.max(0, time - 1000)), 1000)
    return () => window.clearInterval(interval)
  }, [attempt, remainingMs])

  useEffect(() => {
    if (attempt && !attempt.submittedAt && remainingMs === 0 && quiz) void submit(answersRef.current)
  }, [attempt, quiz, remainingMs, submit])

  function chooseAnswer(questionIndex: number, answerIndex: number) {
    const next = answersRef.current.map((answer, index) => index === questionIndex ? answerIndex : answer)
    answersRef.current = next
    setAnswers(next)
  }

  function downloadExamCopy() {
    if (!attempt?.submittedAt || !review) return
    const questions = review.map((item, index) => {
      const selectedAnswer = item.selectedOption >= 0 ? item.options[item.selectedOption] : "No answer"
      const correctAnswer = item.options[item.correctOption]
      return `<article class="question"><h2>${escapeHtml(t("quiz.question", { number: index + 1 }))}</h2><p class="prompt">${escapeHtml(item.prompt)}</p><p><strong>${escapeHtml(t("quiz.yourAnswer"))}</strong> ${escapeHtml(selectedAnswer)}</p><p><strong>${escapeHtml(t("quiz.correctAnswer"))}</strong> ${escapeHtml(correctAnswer)}</p><p class="explanation"><strong>${escapeHtml(t("quiz.whyCorrect"))}</strong> ${escapeHtml(item.explanation || t("quiz.noExplanation"))}</p><p class="${item.isCorrect ? "correct" : "incorrect"}">${escapeHtml(t(item.isCorrect ? "quiz.correct" : "quiz.incorrect"))}</p></article>`
    }).join("\n")
    const score = attempt.score ?? 0
    const safeTitle = `${courseTitle} ${moduleTitle} ${quiz?.title ?? "quiz"}`
    const rawScore = attempt.rawScore ?? score
    const lateNotice = attempt.isLate ? `<p>Raw score: ${rawScore} / ${attempt.totalQuestions} · Late penalty: ${attempt.latePenaltyPercent ?? 0}%</p>` : ""
    const html = `<!doctype html><html lang="${language}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(safeTitle)} - ${escapeHtml(t("quiz.resultTitle"))}</title><style>body{font:16px/1.6 Arial,sans-serif;max-width:850px;margin:40px auto;padding:0 20px;color:#0f172a}h1{font-size:26px}header{border-bottom:2px solid #0e7490;padding-bottom:18px;margin-bottom:24px}.score{font-size:20px;font-weight:bold;color:#065f46}.question{border:1px solid #cbd5e1;border-radius:12px;padding:18px;margin:16px 0;break-inside:avoid}.prompt{font-weight:bold}.explanation{background:#f0fdfa;padding:12px;border-radius:8px}.correct{color:#047857;font-weight:bold}.incorrect{color:#b91c1c;font-weight:bold}@media print{body{margin:0 auto}}</style></head><body><header><h1>${escapeHtml(quiz?.title ?? "Quiz result")}</h1><p>${escapeHtml(courseTitle)} · ${escapeHtml(moduleTitle)}</p><p class="score">${escapeHtml(t("quiz.score", { score, total: attempt.totalQuestions }))}</p>${lateNotice}<p>${escapeHtml(t("quiz.submittedAt", { date: new Date(attempt.submittedAt).toLocaleString(language === "bn" ? "bn-BD" : "en-BD") }))}</p></header>${questions}</body></html>`
    const blob = new Blob([html], { type: "text/html;charset=utf-8" })
    const downloadUrl = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = downloadUrl
    link.download = `${safeTitle.replace(/[^\w-]+/g, "-").replace(/^-|-$/g, "").slice(0, 100) || "quiz-result"}.html`
    document.body.append(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000)
  }

  if (loading) return <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-12 text-slate-600"><LoaderCircle className="mr-2 h-5 w-5 animate-spin" />{t("quiz.loading")}</div>
  if (error && !quiz) return <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900">{error}</p>
  if (!quiz) return null
  if (attempt?.submittedAt) {
    const score = attempt.score ?? 0
    return <section className="space-y-5">
      <div className="rounded-2xl border border-emerald-200 bg-white p-6 text-center shadow-sm">
        <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-700" />
        <h2 className="mt-3 text-2xl font-black text-slate-950">{t("quiz.submitted")}</h2>
        <p className="mt-2 text-lg font-semibold text-emerald-900">{t("quiz.score", { score, total: attempt.totalQuestions })}</p>
        <p className="mt-1 text-sm text-slate-600">{t("quiz.final")}</p>
        {attempt.isLate ? <p className="mt-2 text-sm font-medium text-amber-800">{t("quiz.rawScore", { score: attempt.rawScore ?? score, total: attempt.totalQuestions, percent: attempt.latePenaltyPercent ?? 0 })}</p> : null}
        <Button type="button" onClick={downloadExamCopy} disabled={!review} className="mt-4 bg-cyan-800 text-white hover:bg-cyan-700">
          <Download className="mr-2 h-4 w-4" /> Download my exam copy
        </Button>
        {!review ? <p className="mt-2 text-xs text-slate-500">{t("quiz.reviewLoading")}</p> : null}
      </div>
      {review?.map((question, index) => (
        <article key={index} className={`rounded-2xl border bg-white p-5 shadow-sm ${question.isCorrect ? "border-emerald-200" : "border-rose-200"}`}>
          <div className="flex items-start gap-3">
            {question.isCorrect ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" /> : <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" />}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{t("quiz.question", { number: index + 1 })} | {t(question.isCorrect ? "quiz.correct" : "quiz.incorrect")}</p>
              <h3 className="mt-1 font-bold leading-6 text-slate-950">{translatedQuestion(question, language).prompt}</h3>
              {question.stimulusImageUrl && googleDriveImageUrlFromShareLink(question.stimulusImageUrl) && !brokenImages[`review-${index}`] ? <Dialog>
                <DialogTrigger asChild><button type="button" className="mt-3 block w-full rounded-xl border border-slate-200 bg-slate-50 p-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500" aria-label={language === "bn" ? "উদ্দীপক ছবিটি বড় করে দেখুন" : "Enlarge stimulus image"}><Image src={googleDriveImageUrlFromShareLink(question.stimulusImageUrl)!} alt={language === "bn" ? "প্রশ্নের চিত্রভিত্তিক উদ্দীপক" : "Question image stimulus"} width={1200} height={800} unoptimized onError={() => setBrokenImages((current) => ({ ...current, [`review-${index}`]: true }))} className="mx-auto max-h-80 w-full object-contain" /></button></DialogTrigger>
                <DialogContent className="max-h-[95dvh] max-w-[95vw] overflow-auto border-slate-700 bg-slate-950 p-3"><DialogTitle className="sr-only">{language === "bn" ? "উদ্দীপক ছবি" : "Stimulus image"}</DialogTitle><DialogDescription className="sr-only">{language === "bn" ? "বড় করে দেখানো প্রশ্নের ছবি" : "Enlarged question image"}</DialogDescription><Image src={googleDriveImageUrlFromShareLink(question.stimulusImageUrl)!} alt={language === "bn" ? "বড় করে দেখানো উদ্দীপক" : "Enlarged stimulus"} width={1800} height={1200} unoptimized className="mx-auto max-h-[85dvh] w-auto max-w-full object-contain" /></DialogContent>
              </Dialog> : question.stimulusImageUrl ? <p role="status" className="mt-3 text-sm text-slate-600">{language === "bn" ? "ছবিটি এখন দেখা যাচ্ছে না।" : "This image is unavailable."}</p> : null}
              <p className="mt-3 text-sm text-slate-700"><strong>{t("quiz.yourAnswer")}</strong> {question.selectedOption >= 0 ? translatedQuestion(question, language).options[question.selectedOption] : t("quiz.notAnswered")}</p>
              <p className="mt-1 text-sm text-emerald-900"><strong>{t("quiz.correctAnswer")}</strong> {translatedQuestion(question, language).options[question.correctOption]}</p>
              <div className="mt-3 rounded-xl bg-cyan-50 p-3 text-sm leading-6 text-cyan-950">
                <strong>{t("quiz.whyCorrect")}</strong> {resolveLocalizedField(question.localizedExplanation, language, question.explanation, t("quiz.noExplanation"))}
              </div>
            </div>
          </div>
        </article>
      ))}
    </section>
  }
  if (!attempt) return <section className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
    <Clock3 className="mx-auto h-9 w-9 text-cyan-800" />
    <p className="mt-3 text-slate-600">{quiz.practice ? t("quiz.practiceIntro") : t("quiz.examIntro")}</p>
    {quiz.deadlineAt ? <p className="mt-2 text-sm text-slate-600">Deadline: {formatDhakaDateTime(quiz.deadlineAt)} (Dhaka) · Late submissions lose {quiz.latePenaltyPercent}% of earned marks.</p> : null}
    <Button type="button" disabled={busy} onClick={start} className="mt-5 bg-slate-950 text-white">{busy ? t("quiz.starting") : t("quiz.start")}</Button>
  </section>

  const minutes = Math.floor(remainingMs / 60_000)
  const seconds = Math.floor(remainingMs % 60_000 / 1000)
  return <form onSubmit={(event) => { event.preventDefault(); if (answersRef.current.every((answer) => answer >= 0)) void submit(answersRef.current) }} className="quiz-attempt space-y-4">
    {error ? <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
    <div className="sticky top-20 z-10 flex items-center justify-between rounded-xl border border-cyan-200 bg-white/95 p-3 shadow-sm backdrop-blur">
      <span className="font-semibold text-slate-800">{t("quiz.questions", { count: quiz.questions.length })}</span>
      <span role="timer" aria-live="off" className={`rounded-lg px-3 py-1 font-mono text-lg font-black ${remainingMs < 60_000 ? "bg-red-50 text-red-700" : "bg-cyan-50 text-cyan-950"}`}>{String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}</span>
    </div>
    {quiz.questions.map((question, questionIndex) => <fieldset key={questionIndex} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <legend className="px-1 text-sm font-bold text-cyan-900">Question {questionIndex + 1}</legend>
      <p className="mt-2 font-semibold leading-6 text-slate-950">{translatedQuestion(question, language).prompt}</p>
      {question.stimulusImageUrl && googleDriveImageUrlFromShareLink(question.stimulusImageUrl) && !brokenImages[`attempt-${questionIndex}`] ? <Dialog>
        <DialogTrigger asChild><button type="button" className="mt-3 block w-full rounded-xl border border-slate-200 bg-slate-50 p-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500" aria-label={language === "bn" ? "উদ্দীপক ছবিটি বড় করে দেখুন" : "Enlarge stimulus image"}><Image src={googleDriveImageUrlFromShareLink(question.stimulusImageUrl)!} alt={language === "bn" ? "প্রশ্নের চিত্রভিত্তিক উদ্দীপক" : "Question image stimulus"} width={1200} height={800} unoptimized onError={() => setBrokenImages((current) => ({ ...current, [`attempt-${questionIndex}`]: true }))} className="mx-auto max-h-80 w-full object-contain" /></button></DialogTrigger>
        <DialogContent className="max-h-[95dvh] max-w-[95vw] overflow-auto border-slate-700 bg-slate-950 p-3"><DialogTitle className="sr-only">{language === "bn" ? "উদ্দীপক ছবি" : "Stimulus image"}</DialogTitle><DialogDescription className="sr-only">{language === "bn" ? "বড় করে দেখানো প্রশ্নের ছবি" : "Enlarged question image"}</DialogDescription><Image src={googleDriveImageUrlFromShareLink(question.stimulusImageUrl)!} alt={language === "bn" ? "বড় করে দেখানো উদ্দীপক" : "Enlarged stimulus"} width={1800} height={1200} unoptimized className="mx-auto max-h-[85dvh] w-auto max-w-full object-contain" /></DialogContent>
      </Dialog> : question.stimulusImageUrl ? <p role="status" className="mt-3 text-sm text-slate-600">{language === "bn" ? "ছবিটি এখন দেখা যাচ্ছে না।" : "This image is unavailable."}</p> : null}
      <div className="mt-4 space-y-2">
        {translatedQuestion(question, language).options.map((option, optionIndex) => <label key={optionIndex} className={`quiz-option flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm ${answers[questionIndex] === optionIndex ? "is-selected border-cyan-500 bg-cyan-50" : "border-slate-200 hover:bg-slate-50"}`}>
          <input type="radio" name={`question-${questionIndex}`} value={optionIndex} checked={answers[questionIndex] === optionIndex} onChange={() => chooseAnswer(questionIndex, optionIndex)} className="quiz-radio mt-0.5 accent-cyan-800" aria-label={option} />
          <span>{option}</span>
        </label>)}
      </div>
    </fieldset>)}
    <div className="flex flex-wrap items-center justify-between gap-3">
      <span className="text-sm text-slate-600">{t("quiz.answered", { answered: answers.filter((answer) => answer >= 0).length, total: quiz.questions.length })}</span>
      <Button type="submit" disabled={busy || answers.some((answer) => answer < 0)} className="bg-cyan-800 text-white hover:bg-cyan-700">{busy ? t("quiz.submitting") : t("quiz.submit")}</Button>
    </div>
  </form>
}

function escapeHtml(value: string) {
  const entities: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;",
  }
  return value.replace(/[&<>"']/g, (character) => entities[character] ?? character)
}
