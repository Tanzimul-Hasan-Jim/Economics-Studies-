"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { CheckCircle2, Clock3, Download, LoaderCircle, XCircle } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { formatDhakaDateTime } from "@/lib/grading"

type PublicQuiz = { title: string; durationMinutes: number; practice: boolean; deadlineAt: string; latePenaltyPercent: number; questions: Array<{ prompt: string; options: string[] }> }
type QuizReviewQuestion = {
  prompt: string
  options: string[]
  selectedOption: number
  correctOption: number
  explanation: string
  isCorrect: boolean
}
type Attempt = { startedAt: string; submittedAt?: string; score?: number; rawScore?: number; isLate?: boolean; latePenaltyPercent?: number; totalQuestions: number; answers?: number[] }

export function QuizAttemptForm({ courseId, courseTitle, moduleTitle, weekIndex }: { courseId: string; courseTitle: string; moduleTitle: string; weekIndex: number }) {
  const [quiz, setQuiz] = useState<PublicQuiz | null>(null)
  const [attempt, setAttempt] = useState<Attempt | null>(null)
  const [review, setReview] = useState<QuizReviewQuestion[] | null>(null)
  const [answers, setAnswers] = useState<number[]>([])
  const answersRef = useRef(answers)
  const [remainingMs, setRemainingMs] = useState(0)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const url = `/api/quizzes/${encodeURIComponent(courseId)}/${weekIndex}`

  const refresh = useCallback(async () => {
    const response = await fetch(url, { cache: "no-store" })
    const result = await response.json()
    if (!response.ok) throw new Error(result.error || "Unable to load this quiz.")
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
  }, [url])

  useEffect(() => {
    let active = true
    void refresh().catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : "Unable to load this quiz.")
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [refresh])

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
        throw new Error(result.error || "Unable to start the quiz.")
      }
      await refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to start the quiz.")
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
        throw new Error(result.error || "Unable to submit the quiz.")
      }
      const submittedAttempt = result.attempt as Attempt
      setAttempt(submittedAttempt)
      setReview(result.review as QuizReviewQuestion[])
      toast.success("অভিনন্দন! কুইজ সম্পন্ন হয়েছে।", {
        description: `আপনার ফলাফল ${submittedAttempt.score ?? 0} / ${submittedAttempt.totalQuestions}। নিচে উত্তর ও ব্যাখ্যা দেখুন।`,
      })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to submit the quiz.")
    } finally {
      setBusy(false)
    }
  }, [busy, url])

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
      return `<article class="question"><h2>Question ${index + 1}</h2><p class="prompt">${escapeHtml(item.prompt)}</p><p><strong>Your answer:</strong> ${escapeHtml(selectedAnswer)}</p><p><strong>Correct answer:</strong> ${escapeHtml(correctAnswer)}</p><p class="explanation"><strong>Why:</strong> ${escapeHtml(item.explanation || "The instructor has not added an explanation for this question yet.")}</p><p class="${item.isCorrect ? "correct" : "incorrect"}">${item.isCorrect ? "Correct" : "Incorrect"}</p></article>`
    }).join("\n")
    const score = attempt.score ?? 0
    const safeTitle = `${courseTitle} ${moduleTitle} ${quiz?.title ?? "quiz"}`
    const rawScore = attempt.rawScore ?? score
    const lateNotice = attempt.isLate ? `<p>Raw score: ${rawScore} / ${attempt.totalQuestions} · Late penalty: ${attempt.latePenaltyPercent ?? 0}%</p>` : ""
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(safeTitle)} - Exam result</title><style>body{font:16px/1.6 Arial,sans-serif;max-width:850px;margin:40px auto;padding:0 20px;color:#0f172a}h1{font-size:26px}header{border-bottom:2px solid #0e7490;padding-bottom:18px;margin-bottom:24px}.score{font-size:20px;font-weight:bold;color:#065f46}.question{border:1px solid #cbd5e1;border-radius:12px;padding:18px;margin:16px 0;break-inside:avoid}.prompt{font-weight:bold}.explanation{background:#f0fdfa;padding:12px;border-radius:8px}.correct{color:#047857;font-weight:bold}.incorrect{color:#b91c1c;font-weight:bold}@media print{body{margin:0 auto}}</style></head><body><header><h1>${escapeHtml(quiz?.title ?? "Quiz result")}</h1><p>${escapeHtml(courseTitle)} · ${escapeHtml(moduleTitle)}</p><p class="score">Final score: ${score} / ${attempt.totalQuestions}</p>${lateNotice}<p>Submitted: ${escapeHtml(new Date(attempt.submittedAt).toLocaleString())}</p></header>${questions}</body></html>`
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

  if (loading) return <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-12 text-slate-600"><LoaderCircle className="mr-2 h-5 w-5 animate-spin" />Loading quiz...</div>
  if (error && !quiz) return <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900">{error}</p>
  if (!quiz) return null
  if (attempt?.submittedAt) {
    const score = attempt.score ?? 0
    return <section className="space-y-5">
      <div className="rounded-2xl border border-emerald-200 bg-white p-6 text-center shadow-sm">
        <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-700" />
        <h2 className="mt-3 text-2xl font-black text-slate-950">Quiz submitted</h2>
        <p className="mt-2 text-lg font-semibold text-emerald-900">Score: {score} / {attempt.totalQuestions}</p>
        <p className="mt-1 text-sm text-slate-600">This result is final. Only one attempt is allowed for this quiz.</p>
        {attempt.isLate ? <p className="mt-2 text-sm font-medium text-amber-800">Raw score: {attempt.rawScore ?? score} / {attempt.totalQuestions} · {attempt.latePenaltyPercent ?? 0}% late deduction applied.</p> : null}
        <Button type="button" onClick={downloadExamCopy} disabled={!review} className="mt-4 bg-cyan-800 text-white hover:bg-cyan-700">
          <Download className="mr-2 h-4 w-4" /> Download my exam copy
        </Button>
        {!review ? <p className="mt-2 text-xs text-slate-500">Exam review is loading. Refresh this page if the download button is unavailable.</p> : null}
      </div>
      {review?.map((question, index) => (
        <article key={index} className={`rounded-2xl border bg-white p-5 shadow-sm ${question.isCorrect ? "border-emerald-200" : "border-rose-200"}`}>
          <div className="flex items-start gap-3">
            {question.isCorrect ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" /> : <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" />}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Question {index + 1} · {question.isCorrect ? "Correct" : "Incorrect"}</p>
              <h3 className="mt-1 font-bold leading-6 text-slate-950">{question.prompt}</h3>
              <p className="mt-3 text-sm text-slate-700"><strong>Your answer:</strong> {question.selectedOption >= 0 ? question.options[question.selectedOption] : "Not answered (time expired)"}</p>
              <p className="mt-1 text-sm text-emerald-900"><strong>Correct answer:</strong> {question.options[question.correctOption]}</p>
              <div className="mt-3 rounded-xl bg-cyan-50 p-3 text-sm leading-6 text-cyan-950">
                <strong>Why this is correct:</strong> {question.explanation || "The instructor has not added an explanation for this question yet."}
              </div>
            </div>
          </div>
        </article>
      ))}
    </section>
  }
  if (!attempt) return <section className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
    <Clock3 className="mx-auto h-9 w-9 text-cyan-800" />
    <p className="mt-3 text-slate-600">{quiz.practice ? "Practice mode: your timer starts when you begin, and you can start this quiz anytime." : "Your timer starts when you begin. You can start this quiz from its scheduled open date onward; late submissions receive the configured deduction."}</p>
    {quiz.deadlineAt ? <p className="mt-2 text-sm text-slate-600">Deadline: {formatDhakaDateTime(quiz.deadlineAt)} (Dhaka) · Late submissions lose {quiz.latePenaltyPercent}% of earned marks.</p> : null}
    <Button type="button" disabled={busy} onClick={start} className="mt-5 bg-slate-950 text-white">{busy ? "Starting..." : "Start quiz"}</Button>
  </section>

  const minutes = Math.floor(remainingMs / 60_000)
  const seconds = Math.floor(remainingMs % 60_000 / 1000)
  return <form onSubmit={(event) => { event.preventDefault(); if (answersRef.current.every((answer) => answer >= 0)) void submit(answersRef.current) }} className="quiz-attempt space-y-4">
    {error ? <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
    <div className="sticky top-20 z-10 flex items-center justify-between rounded-xl border border-cyan-200 bg-white/95 p-3 shadow-sm backdrop-blur">
      <span className="font-semibold text-slate-800">{quiz.questions.length} questions</span>
      <span role="timer" aria-live="off" className={`rounded-lg px-3 py-1 font-mono text-lg font-black ${remainingMs < 60_000 ? "bg-red-50 text-red-700" : "bg-cyan-50 text-cyan-950"}`}>{String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}</span>
    </div>
    {quiz.questions.map((question, questionIndex) => <fieldset key={questionIndex} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <legend className="px-1 text-sm font-bold text-cyan-900">Question {questionIndex + 1}</legend>
      <p className="mt-2 font-semibold leading-6 text-slate-950">{question.prompt}</p>
      <div className="mt-4 space-y-2">
        {question.options.map((option, optionIndex) => <label key={optionIndex} className={`quiz-option flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm ${answers[questionIndex] === optionIndex ? "is-selected border-cyan-500 bg-cyan-50" : "border-slate-200 hover:bg-slate-50"}`}>
          <input type="radio" name={`question-${questionIndex}`} value={optionIndex} checked={answers[questionIndex] === optionIndex} onChange={() => chooseAnswer(questionIndex, optionIndex)} className="quiz-radio mt-0.5 accent-cyan-800" aria-label={option} />
          <span>{option}</span>
        </label>)}
      </div>
    </fieldset>)}
    <div className="flex flex-wrap items-center justify-between gap-3">
      <span className="text-sm text-slate-600">{answers.filter((answer) => answer >= 0).length} / {quiz.questions.length} answered</span>
      <Button type="submit" disabled={busy || answers.some((answer) => answer < 0)} className="bg-cyan-800 text-white hover:bg-cyan-700">{busy ? "Submitting..." : "Submit quiz"}</Button>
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
