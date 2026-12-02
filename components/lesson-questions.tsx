"use client"

import { FormEvent, useCallback, useEffect, useState } from "react"
import { Clock3, LoaderCircle, MessageCircle, Send } from "lucide-react"

import { Button } from "@/components/ui/button"

type LessonQuestion = {
  id: string
  question: string
  answer: string | null
  createdAt: string
  answeredAt: string | null
  expiresAt: string
}

function formatDhakaDate(value: string) {
  return new Date(value).toLocaleString("bn-BD", {
    timeZone: "Asia/Dhaka",
    dateStyle: "medium",
    timeStyle: "short",
  })
}

export function LessonQuestions({ courseId, lessonId }: { courseId: string; lessonId: string }) {
  const [questions, setQuestions] = useState<LessonQuestion[]>([])
  const [draft, setDraft] = useState("")
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")

  const loadQuestions = useCallback(async () => {
    const response = await fetch(`/api/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/questions`, { cache: "no-store" })
    const result = await response.json() as { error?: string; questions: LessonQuestion[] }
    if (!response.ok) throw new Error(result.error || "প্রশ্নগুলো লোড করা যায়নি।")
    setQuestions(result.questions)
    setError("")
  }, [courseId, lessonId])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError("")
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
      const result = await response.json() as { error?: string; question: LessonQuestion }
      if (!response.ok) throw new Error(result.error || "প্রশ্ন পাঠানো যায়নি।")
      setQuestions((current) => [result.question, ...current])
      setDraft("")
      setNotice("প্রশ্ন পাঠানো হয়েছে। স্যার উত্তর দিলে এখানে দেখতে পাবেন।")
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "প্রশ্ন পাঠানো যায়নি।")
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-labelledby="lesson-questions-title" className="mt-5 rounded-2xl border border-cyan-100 bg-cyan-50/40 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-100 text-cyan-800"><MessageCircle aria-hidden="true" className="h-5 w-5" /></span>
        <div>
          <h3 id="lesson-questions-title" className="font-bold text-slate-950">এই lesson নিয়ে প্রশ্ন করুন</h3>
          <p className="mt-1 text-xs leading-5 text-slate-600">প্রশ্নটি শুধু আপনি ও course staff দেখতে পাবেন। স্যার উত্তর দিলে ২৪ ঘণ্টা পর, আর উত্তর না এলে ৪৮ ঘণ্টা পর এটি মুছে যাবে।</p>
        </div>
        <Button type="button" size="sm" variant="outline" disabled={loading} onClick={() => { setLoading(true); setError(""); void loadQuestions().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "প্রশ্নগুলো লোড করা যায়নি।")).finally(() => setLoading(false)) }} className="ml-auto shrink-0">
          Refresh
        </Button>
      </div>

      <form onSubmit={submitQuestion} className="mt-4">
        <label htmlFor="lesson-question-draft" className="sr-only">আপনার প্রশ্ন</label>
        <textarea
          id="lesson-question-draft"
          value={draft}
          onChange={(event) => { setDraft(event.target.value); setError(""); setNotice("") }}
          maxLength={2000}
          minLength={5}
          required
          rows={3}
          placeholder="কোন অংশটি বুঝতে সমস্যা হচ্ছে লিখুন..."
          className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm leading-6 text-slate-800 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
        />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-slate-500">{draft.length}/2000</span>
          <Button type="submit" disabled={busy || draft.trim().length < 5} size="sm" className="bg-cyan-800 text-white hover:bg-cyan-700">
            {busy ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
            {busy ? "পাঠানো হচ্ছে..." : "প্রশ্ন পাঠান"}
          </Button>
        </div>
      </form>

      {error ? <p role="alert" className="mt-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p> : null}
      {notice ? <p role="status" className="mt-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p> : null}

      <div className="mt-4 space-y-3">
        {loading ? <p className="text-sm text-slate-500">প্রশ্ন লোড হচ্ছে...</p> : questions.length ? questions.map((item) => (
          <article key={item.id} className="rounded-xl border border-slate-200 bg-white p-3.5">
            <p className="whitespace-pre-wrap text-sm leading-6 text-slate-800">{item.question}</p>
            <p className="mt-2 text-[11px] text-slate-500">আপনি জিজ্ঞেস করেছেন · {formatDhakaDate(item.createdAt)}</p>
            {item.answer ? (
              <div className="mt-3 rounded-lg border-l-4 border-cyan-600 bg-cyan-50 p-3">
                <p className="text-xs font-bold text-cyan-900">স্যারের উত্তর</p>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-800">{item.answer}</p>
                <p className="mt-2 flex items-center gap-1 text-[11px] text-slate-500"><Clock3 className="h-3 w-3" />{formatDhakaDate(item.expiresAt)}-এ মুছে যাবে</p>
              </div>
            ) : (
              <p className="mt-2 text-xs font-medium text-amber-800">স্যারের উত্তরের অপেক্ষায় · উত্তর না এলে {formatDhakaDate(item.expiresAt)}-এ মুছে যাবে</p>
            )}
          </article>
        )) : !loading ? <p className="rounded-lg border border-dashed border-slate-300 bg-white/70 p-3 text-sm text-slate-500">এখনো কোনো প্রশ্ন করেননি।</p> : null}
      </div>
    </section>
  )
}
