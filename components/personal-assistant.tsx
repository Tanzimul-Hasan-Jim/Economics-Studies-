"use client"

import { FormEvent, useEffect, useRef, useState } from "react"
import { Bot, BookOpen, CalendarDays, GraduationCap, LoaderCircle, MessageCircle, RotateCcw, Send, ShieldCheck, Sparkles, UserRound } from "lucide-react"
import { useLanguage } from "@/components/language-provider"

type ChatMessage = { role: "user" | "assistant"; content: string }

const suggestedPrompts = [
  { icon: BookOpen, label: "Find a course for me", prompt: "Help me choose a course that fits my interests and current level.", color: "text-blue-700 dark:text-blue-300", surface: "bg-blue-50 dark:bg-blue-950/35", hover: "hover:border-blue-300 dark:hover:border-blue-800" },
  { icon: GraduationCap, label: "Explain a lesson", prompt: "Can you explain an economics concept in simple terms?", color: "text-violet-700 dark:text-violet-300", surface: "bg-violet-50 dark:bg-violet-950/35", hover: "hover:border-violet-300 dark:hover:border-violet-800" },
  { icon: CalendarDays, label: "Make a study plan", prompt: "Help me make a realistic weekly study plan.", color: "text-teal-700 dark:text-teal-300", surface: "bg-teal-50 dark:bg-teal-950/35", hover: "hover:border-teal-300 dark:hover:border-teal-800" },
]

export function PersonalAssistant() {
  const { language } = useLanguage()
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
        body: JSON.stringify({ messages: nextMessages.slice(-12), language }),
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

  const greeting = "Your learning, with a little more clarity."

  return (
    <div className="assistant-workspace min-h-[calc(100dvh-128px)] bg-[#f5f7fc] text-[#18243a] dark:bg-[#0b1020] dark:text-[#f1f5ff]">
      <div className="mx-auto max-w-5xl px-4 py-4 sm:px-6 lg:px-8 lg:py-5">
        {availability === "unavailable" ? <div role="status" className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-5 text-amber-950 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-100">
          <strong>This feature is not enabled yet.</strong> The site administrator needs to add <code className="rounded bg-amber-100 px-1 dark:bg-amber-900/60">GEMINI_API_KEY</code> to the server environment and restart the app before chat can reply.
        </div> : null}
        {availability === "checking" ? <p role="status" className="mb-2 text-center text-xs text-slate-500 dark:text-slate-400">Checking assistant availability…</p> : null}

        <div className="mx-auto w-full max-w-4xl">
          <section aria-label="AI assistant conversation" className="flex min-h-[560px] flex-col overflow-hidden rounded-[1.75rem] border border-[#d8e2f2] bg-[#ffffff] shadow-[0_24px_70px_rgba(31,59,106,0.12)] ring-1 ring-white/80 dark:border-[#34425d] dark:bg-[#151e33] dark:ring-[#34425d]/60 lg:h-[min(700px,calc(100dvh-168px))] lg:min-h-[540px]">
            <div className="flex min-h-[68px] items-center justify-between border-b border-slate-100 bg-gradient-to-r from-[#edf4ff] via-white to-[#effbff] px-4 py-3 dark:border-[#34425d] dark:from-[#1d2942] dark:via-[#151e33] dark:to-[#162c3b] sm:px-6">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#4169e1] to-[#8064e8] text-white shadow-sm"><MessageCircle aria-hidden="true" className="h-4 w-4" /></span>
                <div className="min-w-0">
                  <h1 className="text-base font-bold leading-5 text-[#18243a] dark:text-[#f1f5ff]">Study Chat</h1>
                  <p className="truncate text-[11px] leading-4 text-slate-500 dark:text-[#a7b4cc]">Replies grounded in published course information</p>
                </div>
              </div>
              {messages.length ? (
                <button type="button" onClick={() => { setMessages([]); setError(""); setDraft("") }} className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-600 transition hover:bg-white hover:text-slate-950 dark:border-[#43516a] dark:text-slate-200 dark:hover:bg-[#25314a] dark:hover:text-white">
                  <RotateCcw className="h-3.5 w-3.5" /><span className="hidden sm:inline">New chat</span>
                </button>
              ) : null}
            </div>

            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto bg-[radial-gradient(ellipse_at_top,_rgba(219,234,254,0.24),_transparent_55%)] p-4 sm:p-6 dark:bg-none">
              {!messages.length ? (
                <div className="flex flex-1 flex-col justify-center py-1">
                  <div className="mx-auto max-w-lg text-center">
                    <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-indigo-100 bg-gradient-to-br from-[#e8edff] via-[#f1edff] to-[#e2f7f4] text-[#4169e1] shadow-sm dark:border-[#43516a] dark:from-[#23365d] dark:via-[#30284f] dark:to-[#1d4147] dark:text-[#9bb7ff]"><Sparkles aria-hidden="true" className="h-5 w-5" /></span>
                    <h2 className="mt-3 text-lg font-bold tracking-tight text-[#18243a] dark:text-[#f1f5ff] sm:text-xl">{greeting}</h2>
                    <p className="mt-1 text-sm leading-5 text-slate-600 dark:text-[#a7b4cc]">Ask a question in Bangla, Banglish, or English.</p>
                  </div>
                  <div className="mx-auto mt-5 grid w-full max-w-2xl gap-2.5 sm:grid-cols-3">
                    {suggestedPrompts.map(({ icon: Icon, label, prompt, color, surface, hover }) => (
                      <button key={label} type="button" disabled={busy || availability !== "ready"} onClick={() => void sendMessage(undefined, prompt)} className={`group flex min-h-[66px] items-center gap-3 rounded-xl border border-slate-200 bg-[#ffffff] px-3 py-2.5 text-left text-sm font-semibold text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#34425d] dark:bg-[#1d2942] dark:text-[#e2eaff] ${hover}`}>
                        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${surface} ${color}`}><Icon aria-hidden="true" className="h-4 w-4" /></span>
                        <span className="leading-5">{label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : messages.map((message, index) => (
                <div key={`${index}-${message.role}`} className={`flex gap-3 ${message.role === "user" ? "justify-end" : "justify-start"}`}>
                  {message.role === "assistant" ? <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300"><Bot className="h-4 w-4" /></span> : null}
                  <div className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-6 ${message.role === "user" ? "rounded-br-md bg-[#253d75] text-white dark:bg-[#4169e1]" : "rounded-bl-md bg-slate-100 text-slate-800 dark:bg-[#202c40] dark:text-slate-100"}`}>
                    <p className="whitespace-pre-wrap">{message.content}</p>
                  </div>
                  {message.role === "user" ? <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-200 text-slate-600 dark:bg-[#34425d] dark:text-slate-200"><UserRound className="h-4 w-4" /></span> : null}
                </div>
              ))}
              {busy ? <div role="status" className="flex items-center gap-3 text-sm text-slate-500 dark:text-slate-300">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300"><Bot className="h-4 w-4" /></span>
                <span className="inline-flex items-center gap-2"><LoaderCircle className="h-4 w-4 animate-spin" /> Thinking through your question…</span>
              </div> : null}
              {error ? <div role="alert" className="ml-11 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm leading-5 text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200">{error}</div> : null}
              <div ref={conversationEndRef} />
            </div>

            <form onSubmit={(event) => void sendMessage(event)} className="border-t border-slate-100 bg-white/95 p-3 dark:border-[#34425d] dark:bg-[#151e33] sm:px-5 sm:py-4">
              <label htmlFor="assistant-message" className="sr-only">Message your study assistant</label>
              <div className="flex items-end gap-2 rounded-2xl border border-[#d7e1f0] bg-[#f8fbff] p-2 shadow-[0_4px_16px_rgba(28,56,102,0.06)] transition focus-within:border-[#6595ff] focus-within:ring-4 focus-within:ring-blue-100/70 dark:border-[#43516a] dark:bg-[#10182a] dark:focus-within:ring-blue-950">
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
                  className="max-h-32 min-h-11 flex-1 resize-y bg-transparent px-3 py-3 text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-slate-100 dark:placeholder:text-slate-400"
                  disabled={busy || availability !== "ready"}
                />
                <button type="submit" disabled={busy || availability !== "ready" || !draft.trim()} aria-label="Send message" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#4169e1] to-[#8064e8] text-white shadow-md shadow-indigo-500/20 transition hover:brightness-110 disabled:cursor-not-allowed disabled:from-slate-300 disabled:to-slate-400 dark:disabled:from-slate-700 dark:disabled:to-slate-600">
                  {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                </button>
              </div>
              <div className="mt-1.5 flex items-center justify-between px-1 text-[10px] leading-4 text-slate-500 dark:text-slate-400">
                <span>Enter to send · Shift+Enter for a new line</span>
                <span>{draft.length}/2000</span>
              </div>
            </form>
          </section>

          <aside className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#e1e7f2] bg-[#ffffff] p-4 shadow-[0_6px_22px_rgba(23,37,66,0.04)] dark:border-[#34425d] dark:bg-[#151e33]">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300"><BookOpen className="h-4 w-4" /></span>
                <h2 className="text-sm font-bold text-[#18243a] dark:text-[#f1f5ff]">A helpful study partner</h2>
              </div>
              <ul className="mt-3 space-y-2.5 text-xs leading-[18px] text-slate-600 dark:text-[#bdc8db]">
                <li className="flex gap-2.5"><BookOpen className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-300" />Find a course and explore lesson topics.</li>
                <li className="flex gap-2.5"><GraduationCap className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-600 dark:text-violet-300" />Break down economics concepts step by step.</li>
                <li className="flex gap-2.5"><CalendarDays className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-300" />Plan revision sessions and quiz preparation.</li>
              </ul>
            </div>
            <div className="rounded-2xl border border-teal-200/80 bg-gradient-to-br from-[#edf9f8] to-[#f1f5ff] p-4 dark:border-[#365b65] dark:from-[#173039] dark:to-[#20243d]">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-200"><ShieldCheck className="h-4 w-4" /></span>
                <h2 className="text-sm font-bold text-[#18243a] dark:text-[#f1f5ff]">{language === "bn" ? "গোপনীয়তার নোট" : "Privacy note"}</h2>
              </div>
              <p className="mt-2.5 text-[11px] leading-[17px] text-slate-600 dark:text-[#bdc8db]">{language === "bn" ? "আপনার বার্তা এবং প্রকাশিত কোর্সের প্রাসঙ্গিক তথ্য Google Gemini-তে পাঠানো হয়। শিক্ষার্থীদের ক্ষেত্রে, ভর্তি হওয়া কোর্সের পাঠের শিরোনাম এবং অগ্রগতির তথ্যও অন্তর্ভুক্ত হতে পারে। Google-এর শর্তাবলী অনুযায়ী, বিনামূল্যের স্তরের তথ্য তাদের পণ্য উন্নত করতে ব্যবহার হতে পারে। পাসওয়ার্ড, পেমেন্টের তথ্য বা অন্য সংবেদনশীল তথ্য দেবেন না। এই অ্যাপ চ্যাট সংরক্ষণ করে না।" : "Your messages and relevant published course details are sent to Google Gemini. For students, enrolled-course lesson titles and completion progress may also be included. Google may use free-tier data to improve its products under its terms. Avoid sharing passwords, payment details, or other sensitive information. This app does not save the chat."}</p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  )
}
