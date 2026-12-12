"use client"

import { FormEvent, useState } from "react"
import { CreditCard, LoaderCircle } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useLanguage } from "@/components/language-provider"
import { useOperationFeedback } from "@/components/operation-feedback"

export function PaymentGatewayCheckout({ courseId, amount }: { courseId: string; amount: number }) {
  const { language, t } = useLanguage()
  const feedback = useOperationFeedback()
  const [phone, setPhone] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  async function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError("")
    try {
      const response = await fetch("/api/payments/sslcommerz/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courseId, phone }),
      })
      const result = await response.json()
      if (!response.ok || typeof result.checkoutUrl !== "string") throw new Error(result.error || t("payment.startFailed"))
      window.location.assign(result.checkoutUrl)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("payment.startFailed"))
      feedback.showError(cause, { fallback: t("payment.startFailed") })
      setBusy(false)
    }
  }

  return <form className="space-y-4" onSubmit={start}>
    <p className="rounded-lg border border-cyan-200 bg-cyan-50 p-3 text-sm leading-6 text-cyan-950">{t("payment.gatewayDescription")}</p>
    <label className="block text-sm font-semibold text-slate-700">{t("payment.mobileForCheckout")}
      <input required inputMode="tel" autoComplete="tel" maxLength={24} value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="01XXXXXXXXX" className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm text-slate-950 outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-100" />
    </label>
    {error ? <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
    <Button type="submit" disabled={busy} className="w-full bg-slate-950 text-white hover:bg-cyan-900">{busy ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : <CreditCard className="mr-2 h-4 w-4" />}{busy ? t("payment.connecting") : t("payment.continue", { amount: amount.toLocaleString(language === "bn" ? "bn-BD" : "en-BD") })}</Button>
  </form>
}
