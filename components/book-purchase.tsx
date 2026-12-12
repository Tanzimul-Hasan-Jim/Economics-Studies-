"use client"

import { useCallback, useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { useLanguage } from "@/components/language-provider"
import { useOperationFeedback } from "@/components/operation-feedback"
import { apiOperationError } from "@/lib/api-error"

type Props = { bookId: string; bookTitle: string; price: number; discount: number; student: { name: string; email: string; phoneNumber?: string | null } | null }
type State = { order: { status: string; provider: string; transactionId: string; senderNumber?: string | null } | null; paymentNumbers: Record<string, string> }

export function BookPurchase({ bookId, bookTitle, price, discount, student }: Props) {
  const { language, t } = useLanguage()
  const feedback = useOperationFeedback()
  const [state, setState] = useState<State | null>(null)
  const [agreed, setAgreed] = useState(false)
  const [provider, setProvider] = useState("bkash")
  const [transactionId, setTransactionId] = useState("")
  const [senderNumber, setSenderNumber] = useState("")
  const [reference, setReference] = useState(`BK-${bookId.slice(0, 8).toUpperCase()}`)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const refresh = useCallback(async () => {
    const response = await fetch(`/api/book-orders?bookId=${encodeURIComponent(bookId)}`, { cache: "no-store" })
    if (response.ok) setState(await response.json() as State)
  }, [bookId])

  useEffect(() => { if (student) void refresh() }, [student, refresh])

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError("")
    try {
      const response = await fetch("/api/book-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookId, provider, transactionId, senderNumber, reference }),
      })
      const result = await response.json().catch(() => null) as { error?: string; issues?: unknown } | null
      if (!response.ok) throw apiOperationError(result?.error || t("bookPurchase.submitError"), { issues: result?.issues })
      await refresh()
      feedback.showSuccess()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("bookPurchase.submitError"))
      feedback.showError(cause, { fallback: t("bookPurchase.submitError") })
    } finally {
      setBusy(false)
    }
  }

  const order = state?.order
  const finalPrice = Math.round(price * (100 - discount) / 100)
  const watermarkPhone = order?.senderNumber || student?.phoneNumber
  const notConfigured = t("bookPurchase.notConfigured")

  if (!student) return <a href={`/login?next=${encodeURIComponent(`/books/${bookId}`)}`} className="mt-6 inline-flex rounded-xl bg-stone-900 px-6 py-3 font-bold text-white dark:bg-white dark:text-slate-900">{t("bookPurchase.signIn")}</a>

  return <section className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-stone-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
    {!agreed ? <>
      <h2 className="font-bold">{t("bookPurchase.beforeTitle")}</h2>
      <p className="mt-2 text-sm leading-6 text-stone-700 dark:text-slate-200">{t("bookPurchase.terms")}</p>
      <Button type="button" className="mt-4 bg-stone-900" onClick={() => setAgreed(true)}>{t("bookPurchase.agree")}</Button>
    </> : order?.status === "approved" ? <>
      <p className="font-bold text-emerald-800 dark:text-emerald-300">{t("bookPurchase.approved")}</p>
      <div className="relative mt-4">
        <iframe title={bookTitle} src={`/api/books/${encodeURIComponent(bookId)}/pdf`} className="h-[700px] w-full bg-white" />
        <div aria-hidden className="pointer-events-none absolute inset-0 grid grid-cols-2 grid-rows-3 overflow-hidden">{Array.from({ length: 6 }, (_, index) => <span key={index} className="flex -rotate-35 items-center justify-center whitespace-nowrap text-center text-xs font-semibold text-stone-800/[0.28]">{student.name} · {student.email}{watermarkPhone ? ` · ${watermarkPhone}` : ""}</span>)}</div>
      </div>
    </> : order?.status === "pending" ? <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">{t("bookPurchase.pending", { provider: order.provider, transactionId: order.transactionId })}</p>
      : order?.status === "rejected" ? <p className="text-sm font-semibold text-rose-800 dark:text-rose-200">{t("bookPurchase.rejected")}</p>
        : <form onSubmit={submit} className="space-y-3">
          <h2 className="font-bold">{t("bookPurchase.payWith", { price: finalPrice.toLocaleString(language === "bn" ? "bn-BD" : "en-BD") })}</h2>
          <p className="text-sm text-stone-700 dark:text-slate-200">{t("bookPurchase.paymentInstructions")} <b>{reference}</b></p>
          {error ? <p role="alert" className="text-sm text-rose-700">{error}</p> : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm">{t("bookPurchase.paymentMethod")}<select className="mt-1 w-full rounded-lg border p-2" value={provider} onChange={(event) => setProvider(event.target.value)}><option value="bkash">bKash · {state?.paymentNumbers.bkash || notConfigured}</option><option value="nagad">Nagad · {state?.paymentNumbers.nagad || notConfigured}</option><option value="rocket">Rocket · {state?.paymentNumbers.rocket || notConfigured}</option></select></label>
            <p className="self-end text-sm">{t("bookPurchase.sendTo")}: <b>{state?.paymentNumbers[provider] || t("bookPurchase.adminNotConfigured")}</b></p>
            <label className="text-sm">{t("bookPurchase.transactionId")}<input required className="mt-1 w-full rounded-lg border p-2" value={transactionId} onChange={(event) => setTransactionId(event.target.value)} /></label>
            <label className="text-sm">{t("bookPurchase.senderNumber")}<input required className="mt-1 w-full rounded-lg border p-2" value={senderNumber} onChange={(event) => setSenderNumber(event.target.value)} /></label>
            <label className="text-sm sm:col-span-2">{t("bookPurchase.reference")}<input required className="mt-1 w-full rounded-lg border p-2" value={reference} onChange={(event) => setReference(event.target.value)} /></label>
          </div>
          <Button disabled={busy} className="bg-stone-900">{busy ? t("bookPurchase.submitting") : t("bookPurchase.submit")}</Button>
        </form>}
  </section>
}
