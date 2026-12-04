"use client"

import { FormEvent, useState } from "react"
import Image from "next/image"
import { Check, Copy, LoaderCircle, ScanLine, Send, Wallet } from "lucide-react"

import { Button } from "@/components/ui/button"
import type { ManualPaymentProvider } from "@/lib/course-payment"

type PaymentMethod = { id: ManualPaymentProvider; label: string; number: string; qrUrl: string }
type PayPath = "manual" | "scan"

const providerTheme: Record<ManualPaymentProvider, { wordmark: string; color: string; border: string; soft: string; text: string; instructions: string }> = {
  bkash: {
    wordmark: "bKash", color: "bg-[#e2136e]", border: "border-pink-300", soft: "bg-pink-50", text: "text-pink-800",
    instructions: "bKash app খুলে Send Money নির্বাচন করুন। নম্বর, amount ও Reference বসিয়ে PIN দেওয়ার আগে সব তথ্য মিলিয়ে নিন।",
  },
  nagad: {
    wordmark: "Nagad", color: "bg-[#f36f21]", border: "border-orange-300", soft: "bg-orange-50", text: "text-orange-800",
    instructions: "Nagad app খুলে Send Money নির্বাচন করুন। নম্বর, amount ও Reference বসিয়ে PIN দেওয়ার আগে সব তথ্য মিলিয়ে নিন।",
  },
  rocket: {
    wordmark: "ROCKET", color: "bg-[#8c3494]", border: "border-purple-300", soft: "bg-purple-50", text: "text-purple-800",
    instructions: "Rocket app খুলে Send Money নির্বাচন করুন। নম্বর, amount ও Reference বসিয়ে PIN দেওয়ার আগে সব তথ্য মিলিয়ে নিন।",
  },
}

export function PaymentRequestForm({
  courseId,
  amount,
  courseCode,
  methods,
  existingRequest,
  smsAssisted = false,
}: {
  courseId: string
  amount: number
  courseCode: string
  methods: PaymentMethod[]
  existingRequest: { status: "pending" | "rejected"; submittedAt: string } | null
  smsAssisted?: boolean
}) {
  const [provider, setProvider] = useState<ManualPaymentProvider>(methods[0]?.id ?? "bkash")
  const [payPath, setPayPath] = useState<PayPath>(methods[0]?.qrUrl ? "scan" : "manual")
  const [transactionId, setTransactionId] = useState("")
  const [senderNumber, setSenderNumber] = useState("")
  const [reference, setReference] = useState(courseCode)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [submitted, setSubmitted] = useState(false)
  const [copied, setCopied] = useState("")
  const selectedMethod = methods.find((method) => method.id === provider)
  const theme = providerTheme[provider]

  async function copyValue(key: string, value: string) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value)
      } else {
        const temporaryInput = document.createElement("textarea")
        temporaryInput.value = value
        temporaryInput.setAttribute("readonly", "")
        temporaryInput.style.position = "fixed"
        temporaryInput.style.opacity = "0"
        document.body.appendChild(temporaryInput)
        temporaryInput.select()
        const copiedSuccessfully = document.execCommand("copy")
        temporaryInput.remove()
        if (!copiedSuccessfully) throw new Error("Clipboard access is unavailable.")
      }
      setCopied(key)
      window.setTimeout(() => setCopied(""), 1600)
    } catch {
      setError("Copy করা যায়নি—তথ্যটি হাতে লিখে নিন।")
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setBusy(true)
    try {
      const response = await fetch("/api/payment-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courseId, provider, transactionId, senderNumber, reference }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "Payment details could not be submitted.")
      setSubmitted(true)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Payment details could not be submitted.")
    } finally {
      setBusy(false)
    }
  }

  if (existingRequest?.status === "pending" || submitted) {
    return <div role="status" className="rounded-2xl border border-emerald-300 bg-emerald-50 p-5 text-sm leading-6 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100">
      <div className="flex items-start gap-3"><span className="rounded-full bg-emerald-100 p-2 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200"><Check className="h-5 w-5" /></span><div>
        <p className="font-bold">Payment review pending</p>
        <p className="mt-1">{smsAssisted ? "Payment details জমা হয়েছে। Android SMS receipt মিললে admin সেটিও review-তে দেখতে পাবেন।" : "Payment details জমা হয়েছে। Admin TrxID ও Reference যাচাই করে approve করলে course access চালু হবে।"} কোনো অবস্থাতেই PIN বা OTP কাউকে দেবেন না।</p>
        {existingRequest ? <p className="mt-2 text-xs text-emerald-800 dark:text-emerald-300">Submitted {new Date(existingRequest.submittedAt).toLocaleString()}</p> : null}
      </div></div>
    </div>
  }

  if (!methods.length) {
    return <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">Admin এখনো payment number সেট করেননি। Payment setup হলে আবার চেষ্টা করুন বা support-এ যোগাযোগ করুন।</p>
  }

  return <form className="space-y-5" onSubmit={submit}>
    {existingRequest?.status === "rejected" ? <p className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-100">আগের payment request approve হয়নি। TrxID ও Reference যাচাই করে আবার জমা দিন।</p> : null}

    <fieldset>
      <legend className="mb-2 text-sm font-bold text-slate-800 dark:text-slate-100">১. Payment provider বেছে নিন</legend>
      <div className="grid grid-cols-3 gap-2">
        {methods.map((method) => {
          const style = providerTheme[method.id]
          const active = provider === method.id
          return <button key={method.id} type="button" aria-pressed={active} onClick={() => { setProvider(method.id); setPayPath(method.qrUrl ? "scan" : "manual") }} className={`flex min-h-16 items-center justify-center gap-2 rounded-xl border-2 px-2 py-3 text-sm font-extrabold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-600 ${active ? `${style.border} ${style.soft} ${style.text} shadow-sm` : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"}`}>
            <span aria-hidden="true" className={`flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-black text-white ${style.color}`}>{method.id === "bkash" ? "b" : method.id === "nagad" ? "N" : "R"}</span>{style.wordmark}
          </button>
        })}
      </div>
    </fieldset>

    <div className={`rounded-2xl border ${theme.border} ${theme.soft} p-4 dark:bg-slate-900`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3"><span className={`flex h-10 w-10 items-center justify-center rounded-xl text-white ${theme.color}`}><Wallet className="h-5 w-5" /></span><div><p className={`font-extrabold ${theme.text} dark:text-slate-100`}>{theme.wordmark} Send Money</p><p className="text-xs text-slate-600 dark:text-slate-300">নম্বর ও course payment details</p></div></div>
        <button type="button" onClick={() => void copyValue("number", selectedMethod?.number ?? "")} className={`inline-flex items-center gap-1 rounded-lg border border-current/20 bg-white/80 px-2.5 py-1.5 text-xs font-bold ${theme.text} dark:bg-slate-800 dark:text-slate-100`}>
          {copied === "number" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}{copied === "number" ? "Copied" : "Copy number"}
        </button>
      </div>
      <p className="mt-3 break-all text-2xl font-black tracking-wide text-slate-950 dark:text-white">{selectedMethod?.number}</p>
    </div>

    {selectedMethod?.qrUrl ? <div>
      <div className="mb-3 grid grid-cols-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800" role="group" aria-label="Choose payment instructions">
        <button type="button" aria-pressed={payPath === "manual"} onClick={() => setPayPath("manual")} className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-bold ${payPath === "manual" ? "bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white" : "text-slate-600 dark:text-slate-300"}`}><Wallet className="h-4 w-4" />Manual entry</button>
        <button type="button" aria-pressed={payPath === "scan"} onClick={() => setPayPath("scan")} className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-bold ${payPath === "scan" ? "bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white" : "text-slate-600 dark:text-slate-300"}`}><ScanLine className="h-4 w-4" />Scan QR in app</button>
      </div>
      {payPath === "scan" ? <div className={`rounded-2xl border ${theme.border} bg-white p-4 dark:bg-slate-950`}>
        <p className="text-sm font-bold text-slate-900 dark:text-white">{theme.wordmark} app দিয়ে QR scan করুন</p>
        <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-300">QR scan করে payment screen-এ receiver, amount ও Reference মিলিয়ে নিন। কোনো তথ্য না এলে নিচের course amount ও Reference app-এ নিজে লিখুন। ভুল তথ্য থাকলে PIN দেওয়ার আগে cancel করুন।</p>
        <Image src={selectedMethod.qrUrl} alt={`${selectedMethod.label} payment QR code`} width={240} height={240} className="mx-auto mt-4 max-h-60 max-w-60 rounded-xl border border-slate-200 bg-white p-2 object-contain" />
        <p className="mt-2 text-center text-xs text-slate-500">এই QR-এ amount বা Reference আগে থেকে থাকা নিশ্চিত নয়—app-এর payment screen-এ যাচাই করুন।</p>
      </div> : <div className={`rounded-xl border ${theme.border} ${theme.soft} p-4 text-sm leading-6 text-slate-800 dark:bg-slate-900 dark:text-slate-200`}>
        <p className={`font-bold ${theme.text} dark:text-slate-100`}>নিজে তথ্য লিখে Send Money করুন</p>
        <p className="mt-1">{theme.instructions}</p>
      </div>}
    </div> : <div className={`rounded-xl border ${theme.border} ${theme.soft} p-4 text-sm leading-6 text-slate-800 dark:bg-slate-900 dark:text-slate-200`}>
      <p className={`font-bold ${theme.text} dark:text-slate-100`}>নিজে তথ্য লিখে Send Money করুন</p><p className="mt-1">{theme.instructions}</p>
    </div>}

    <div className="grid gap-3 sm:grid-cols-2">
      <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900"><div className="flex items-center justify-between gap-2"><p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Course amount</p><button type="button" aria-label="Copy course amount" onClick={() => void copyValue("amount", String(amount))} className="rounded p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white">{copied === "amount" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}</button></div><p className="mt-1 text-lg font-black text-slate-950 dark:text-white">৳ {amount.toLocaleString()}</p></div>
      <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900"><div className="flex items-center justify-between gap-2"><p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Course reference</p><button type="button" aria-label="Copy course reference" onClick={() => void copyValue("reference", courseCode)} className="rounded p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white">{copied === "reference" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}</button></div><p className="mt-1 break-all font-mono text-lg font-black text-slate-950 dark:text-white">{courseCode}</p></div>
    </div>

    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">Transaction ID (TrxID)
      <input required autoComplete="off" maxLength={100} value={transactionId} onChange={(event) => setTransactionId(event.target.value)} placeholder="Payment successful হলে পাওয়া TrxID" className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm text-slate-950 outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-100 dark:border-slate-600 dark:bg-slate-900 dark:text-white" />
    </label>
    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">যে mobile number থেকে টাকা পাঠিয়েছেন
      <input required type="tel" inputMode="tel" autoComplete="tel" maxLength={24} value={senderNumber} onChange={(event) => setSenderNumber(event.target.value)} placeholder="01XXXXXXXXX" className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm text-slate-950 outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-100 dark:border-slate-600 dark:bg-slate-900 dark:text-white" />
    </label>
    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">Reference code
      <div className="relative mt-1"><input required autoComplete="off" maxLength={40} value={reference} onChange={(event) => setReference(event.target.value.toUpperCase())} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 pr-12 font-mono text-sm uppercase text-slate-950 outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-100 dark:border-slate-600 dark:bg-slate-900 dark:text-white" /><button type="button" aria-label="Copy reference code" onClick={() => void copyValue("reference", courseCode)} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white">{copied === "reference" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}</button></div>
      <span className="mt-1 block text-xs font-normal text-slate-500 dark:text-slate-400">Payment app-এ এই course reference-টাই ব্যবহার করুন: <strong className="font-mono">{courseCode}</strong></span>
    </label>

    {smsAssisted ? <p className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm leading-6 text-blue-950 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-100">SMS-assisted review চালু আছে। Android relay payment notification পেলে admin-কে TrxID মেলাতে সাহায্য করবে; final approval admin-ই দেবেন।</p> : <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm leading-6 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">Manual review চালু আছে। Admin payment app/statement-এ TrxID মিলিয়ে তারপর approve করবেন। PIN বা OTP form-এ দেবেন না।</p>}
    {error ? <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p> : null}
    <Button type="submit" disabled={busy} className={`w-full ${theme.color} text-white hover:brightness-95`}>{busy ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}{busy ? "Submitting payment details..." : `Submit payment details · ৳ ${amount.toLocaleString()}`}</Button>
  </form>
}
