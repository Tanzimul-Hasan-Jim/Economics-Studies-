"use client"

import { FormEvent, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { ArrowRight, Bot, BookOpen, CalendarDays, GraduationCap, LoaderCircle, MessageCircle, RotateCcw, Send, ShieldCheck, Sparkles, UserRound } from "lucide-react"

type ChatMessage = { role: "user" | "assistant"; content: string }

const suggestedPrompts = [
  { icon: BookOpen, label: "Find a course for me", prompt: "Help me choose a course that fits my interests and current level." },
  { icon: GraduationCap, label: "Explain a lesson", prompt: "Can you explain an economics concept in simple terms?" },
  { icon: CalendarDays, label: "Make a study plan", prompt: "Help me make a realistic weekly study plan." },
]

export function PersonalAssistant({ userName, isSignedIn }: { userName?: string; isSignedIn: boolean }) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [draft, setDraft] = useState("")
  const [busy, setBusy] = useState(false)
  const [availability, setAvailability] = useState<"checking" | "ready" | "unavailable">("checking")
  const [error, setError] = useState("")
  const conversationEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    conversationEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" })
  }, [messages, busy, error])

  useEffect(() => {
    let active = true
    fetch("/api/assistant", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Assistant availability could not be checked.")
        const result = await response.json()
        if (active) setAvailability(result.available ? "ready" : "unavailable")
      })
      .catch(() => { if (active) setAvailability("unavailable") })
    return () => { active = false }
  }, [])

  async function sendMessage(event?: FormEvent<HTMLFormElement>, suggestedMessage?: string) {
    event?.preventDefault()
    const content = (suggestedMessage ?? draft).trim()
    if (!content || busy || availability !== "ready") return

    const nextMessages = [...messages, { role: "user" as const, content }]
    setMessages(nextMessages)
    setDraft("")
    setError("")
    setBusy(true)

    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nextMessages.slice(-12) }),
      })
      const result: unknown = await response.json()
      if (!response.ok) {
        const message = result && typeof result === "object" && "error" in result && typeof result.error === "string"
          ? result.error
          : "The assistant could not reply. Please try again."
        throw new Error(message)
      }
      if (!result || typeof result !== "object" || !("answer" in result) || typeof result.answer !== "string") {
        throw new Error("The assistant returned an invalid reply. Please try again.")
      }
      setMessages([...nextMessages, { role: "assistant", content: result.answer }])
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The assistant could not reply. Please try again.")
    } finally {
      setBusy(false)
      inputRef.current?.focus()
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <header className="relative isolate overflow-hidden rounded-[2rem] bg-[#07111f] px-6 py-7 text-white shadow-xl shadow-slate-950/10 sm:px-9 sm:py-9">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_90%_10%,_rgba(34,211,238,0.22),_transparent_36%),radial-gradient(ellipse_at_72%_100%,_rgba(99,102,241,0.16),_transparent_40%)]" />
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-cyan-200"><Sparkles className="h-4 w-4" /> Your personal study assistant</p>
            <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">{userName ? `Hi ${userName.split(" ")[0]}, what are you learning today?` : "What would you like to learn today?"}</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300 sm:text-base">Ask about economics, courses, or how course payment works. Sign in for your own payment, enrollment, and learning progress details.</p>
          </div>
          <div aria-hidden="true" className="hidden h-16 w-16 shrink-0 items-center justify-center rounded-full text-white sm:flex">
            <span className="ai-orb flex h-12 w-12 items-center justify-center rounded-full">
              <Bot className="relative z-10 h-5 w-5 drop-shadow-md" />
            </span>
          </div>
        </div>
      </header>

      {availability === "unavailable" ? <div role="status" className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950">
        <strong>This feature is not enabled yet.</strong> The site administrator needs to add <code className="rounded bg-amber-100 px-1">GEMINI_API_KEY</code> to the server environment and restart the app before chat can reply.
      </div> : null}
      {availability === "checking" ? <p role="status" className="mt-4 text-center text-xs text-slate-500">Checking assistant availability…</p> : null}
      {!isSignedIn ? <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-cyan-200 bg-cyan-50 px-4 py-3 text-sm text-cyan-950 sm:flex-row sm:items-center sm:justify-between"><p>You can chat without an account. Sign in only when you need help with your personal payment or course status.</p><Link href="/login?next=%2Fassistant" className="shrink-0 rounded-full bg-cyan-800 px-4 py-2 text-center text-sm font-semibold text-white hover:bg-cyan-900">Sign in</Link></div> : null}

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
        <section aria-label="AI assistant conversation" className="flex min-h-[520px] flex-col overflow-hidden rounded-[1.75rem] border border-slate-200/80 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-100 text-cyan-800"><MessageCircle className="h-5 w-5" /></span>
              <div>
                <h2 className="font-bold text-slate-950">Study chat</h2>
                <p className="text-xs text-slate-500">Replies grounded in published course information</p>
              </div>
            </div>
            {messages.length ? (
              <button type="button" onClick={() => { setMessages([]); setError(""); setDraft("") }} className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-950">
                <RotateCcw className="h-3.5 w-3.5" /><span className="hidden sm:inline">New chat</span>
              </button>
            ) : null}
          </div>

          <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-5 sm:p-6">
            {!messages.length ? (
              <div className="flex flex-1 flex-col justify-center">
                <div className="mx-auto max-w-md text-center">
                  <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-100 to-indigo-100 text-cyan-900"><Sparkles className="h-6 w-6" /></span>
                  <h3 className="mt-4 text-lg font-bold text-slate-950">Your learning, with a little more clarity.</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">Ask a question in Bangla, Banglish, or English. Start with one of these ideas:</p>
                </div>
                <div className="mx-auto mt-6 grid w-full max-w-xl gap-2 sm:grid-cols-3">
                  {suggestedPrompts.map(({ icon: Icon, label, prompt }) => (
                    <button key={label} type="button" disabled={busy || availability !== "ready"} onClick={() => void sendMessage(undefined, prompt)} className="flex min-h-24 flex-col items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-left text-sm font-semibold text-slate-700 transition hover:border-cyan-200 hover:bg-cyan-50/60 hover:text-slate-950 disabled:cursor-not-allowed disabled:opacity-50">
                      <Icon className="h-4 w-4 text-cyan-800" />{label}
                    </button>
                  ))}
                </div>
              </div>
            ) : messages.map((message, index) => (
              <div key={`${index}-${message.role}`} className={`flex gap-3 ${message.role === "user" ? "justify-end" : "justify-start"}`}>
                {message.role === "assistant" ? <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-cyan-100 text-cyan-800"><Bot className="h-4 w-4" /></span> : null}
                <div className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-6 ${message.role === "user" ? "rounded-br-md bg-slate-950 text-white" : "rounded-bl-md bg-slate-100 text-slate-800"}`}>
                  <p className="whitespace-pre-wrap">{message.content}</p>
                </div>
                {message.role === "user" ? <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-200 text-slate-600"><UserRound className="h-4 w-4" /></span> : null}
              </div>
            ))}
            {busy ? (
              <div role="status" className="flex items-center gap-3 text-sm text-slate-500">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-cyan-100 text-cyan-800"><Bot className="h-4 w-4" /></span>
                <span className="inline-flex items-center gap-2"><LoaderCircle className="h-4 w-4 animate-spin" /> Thinking through your question…</span>
              </div>
            ) : null}
            {error ? <div role="alert" className="ml-11 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-6 text-rose-800">{error}</div> : null}
            <div ref={conversationEndRef} />
          </div>

          <form onSubmit={(event) => void sendMessage(event)} className="border-t border-slate-100 bg-white p-4 sm:p-5">
            <label htmlFor="assistant-message" className="sr-only">Message your study assistant</label>
            <div className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-2 transition focus-within:border-cyan-400 focus-within:ring-2 focus-within:ring-cyan-100">
              <textarea
                ref={inputRef}
                id="assistant-message"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault()
                    void sendMessage()
                  }
                }}
                maxLength={2000}
                rows={1}
                placeholder="Ask anything about your learning…"
                className="max-h-32 min-h-11 flex-1 resize-y bg-transparent px-3 py-3 text-sm text-slate-900 outline-none placeholder:text-slate-400"
                disabled={busy || availability !== "ready"}
              />
              <button type="submit" disabled={busy || availability !== "ready" || !draft.trim()} aria-label="Send message" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-950 text-white transition hover:bg-cyan-800 disabled:cursor-not-allowed disabled:bg-slate-300">
                {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </button>
            </div>
            <div className="mt-2 flex flex-col gap-1 px-1 text-[11px] leading-4 text-slate-500 sm:flex-row sm:items-center sm:justify-between">
              <span>Enter to send · Shift+Enter for a new line</span>
              <span>{draft.length}/2000</span>
            </div>
          </form>
        </section>

        <aside className="space-y-4">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <h2 className="font-bold text-slate-950">A helpful study partner</h2>
            <ul className="mt-4 space-y-3 text-sm leading-5 text-slate-600">
              <li className="flex gap-2.5"><BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-cyan-700" />Find a course and explore lesson topics.</li>
              <li className="flex gap-2.5"><GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-indigo-700" />Break down economics concepts step by step.</li>
              <li className="flex gap-2.5"><CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />Plan revision sessions and quiz preparation.</li>
            </ul>
          </div>
          <div className="rounded-3xl border border-cyan-200/70 bg-cyan-50/70 p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-cyan-950"><ShieldCheck className="h-4 w-4" />Privacy note</div>
            <p className="mt-2 text-xs leading-5 text-cyan-950/75">Your messages and relevant published course details are sent to Google Gemini. For students, enrolled-course lesson titles and completion progress may also be included. Google may use free-tier data to improve its products under its terms. Avoid sharing passwords, payment details, or other sensitive information. This app does not save the chat.</p>
          </div>
        </aside>
      </div>
    </div>
  )
}
