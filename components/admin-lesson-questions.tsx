"use client"

import { FormEvent, useCallback, useEffect, useState } from "react"
import { Clock3, LoaderCircle, MessageCircle, Send } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"

type PendingLessonQuestion = {
  id: string
  courseId: string
  courseTitle: string
  lessonId: string
  lessonTitle: string
  studentName: string
  question: string
  createdAt: string
  expiresAt: string
}

function formatDhakaDate(value: string) {
  return new Date(value).toLocaleString("bn-BD", {
    timeZone: "Asia/Dhaka",
    dateStyle: "medium",
    timeStyle: "short",
  })
}

export function AdminLessonQuestions() {
  const [questions, setQuestions] = useState<PendingLessonQuestion[]>([])
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState("")
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")

  const loadQuestions = useCallback(async () => {
    const response = await fetch("/api/admin/lesson-questions", { cache: "no-store" })
    const result = await response.json() as { error?: string; questions: PendingLessonQuestion[] }
    if (!response.ok) throw new Error(result.error || "প্রশ্নগুলো লোড করা যায়নি।")
    setQuestions(result.questions)
    setError("")
  }, [])

  async function refreshQuestions() {
    setLoading(true)
    setError("")
    try {
      await loadQuestions()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "প্রশ্নগুলো লোড করা যায়নি।")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    const update = () => {
      void loadQuestions()
        .catch((cause: unknown) => {
          if (active) setError(cause instanceof Error ? cause.message : "প্রশ্নগুলো লোড করা যায়নি।")
        })
        .finally(() => {
          if (active) setLoading(false)
        })
    }
    update()
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") update()
    }, 15_000)
    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [loadQuestions])

  async function sendAnswer(event: FormEvent<HTMLFormElement>, questionId: string) {
    event.preventDefault()
    const answer = answers[questionId]?.trim() ?? ""
    if (!answer) return
    setBusyId(questionId)
    setError("")
    setNotice("")
    try {
      const response = await fetch(`/api/admin/lesson-questions/${encodeURIComponent(questionId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answer }),
      })
      const result = await response.json() as { error?: string }
      if (!response.ok) throw new Error(result.error || "উত্তর পাঠানো যায়নি।")
      setQuestions((current) => current.filter((question) => question.id !== questionId))
      setNotice("উত্তর পাঠানো হয়েছে। প্রশ্ন ও উত্তর ২৪ ঘণ্টা পর স্বয়ংক্রিয়ভাবে মুছে যাবে।")
      setAnswers((current) => {
        const next = { ...current }
        delete next[questionId]
        return next
      })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "উত্তর পাঠানো যায়নি।")
    } finally {
      setBusyId("")
    }
  }

  return (
    <section className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-cyan-800"><MessageCircle className="h-4 w-4" /> Lesson support</p>
          <h2 className="mt-1 text-2xl font-black text-slate-950">Student questions</h2>
          <p className="mt-1 text-sm text-slate-600">উত্তর না পাওয়া প্রশ্ন ৪৮ ঘণ্টায় expire হবে। উত্তর দিলে Q&amp;A ২৪ ঘণ্টা থাকবে।</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-amber-50 px-3 py-1.5 text-sm font-bold text-amber-900">{questions.length} awaiting answer</span>
          <Button type="button" variant="outline" size="sm" disabled={loading} onClick={() => void refreshQuestions()}>Refresh</Button>
        </div>
      </header>

      {error ? <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p> : null}
      {notice ? <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p> : null}

      {loading ? (
        <div className="flex items-center justify-center py-16 text-slate-500"><LoaderCircle className="mr-2 h-5 w-5 animate-spin" />Loading student questions...</div>
      ) : questions.length ? (
        <div className="space-y-3">
          {questions.map((item) => (
            <Card key={item.id} className="p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-bold text-slate-950">{item.courseTitle} <span className="font-normal text-slate-400">/</span> {item.lessonTitle}</p>
                  <p className="mt-1 text-xs text-slate-500">প্রশ্ন করেছেন {item.studentName} · {formatDhakaDate(item.createdAt)}</p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900"><Clock3 className="h-3.5 w-3.5" />{formatDhakaDate(item.expiresAt)}-এ expire</span>
              </div>
              <p className="mt-4 whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-sm leading-6 text-slate-800">{item.question}</p>
              <form onSubmit={(event) => void sendAnswer(event, item.id)} className="mt-3 space-y-2">
                <label htmlFor={`answer-${item.id}`} className="text-sm font-semibold text-slate-700">আপনার উত্তর</label>
                <textarea
                  id={`answer-${item.id}`}
                  value={answers[item.id] ?? ""}
                  onChange={(event) => setAnswers((current) => ({ ...current, [item.id]: event.target.value }))}
                  maxLength={4000}
                  required
                  rows={3}
                  placeholder="সহজভাবে উত্তরটি লিখুন..."
                  className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm leading-6 text-slate-800 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
                />
                <div className="flex justify-end">
                  <Button type="submit" size="sm" disabled={busyId === item.id || !(answers[item.id] ?? "").trim()} className="bg-cyan-800 text-white hover:bg-cyan-700">
                    {busyId === item.id ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                    {busyId === item.id ? "পাঠানো হচ্ছে..." : "উত্তর পাঠান"}
                  </Button>
                </div>
              </form>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="p-10 text-center">
          <MessageCircle className="mx-auto h-9 w-9 text-slate-300" />
          <h3 className="mt-3 font-bold text-slate-900">এখন কোনো unanswered প্রশ্ন নেই</h3>
          <p className="mt-1 text-sm text-slate-500">শিক্ষার্থীরা lesson থেকে প্রশ্ন করলে এখানে দেখা যাবে।</p>
        </Card>
      )}
    </section>
  )
}
