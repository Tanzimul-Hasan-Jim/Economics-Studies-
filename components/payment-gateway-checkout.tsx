"use client"

import { FormEvent, useState } from "react"
import { CreditCard, LoaderCircle } from "lucide-react"

import { Button } from "@/components/ui/button"

export function PaymentGatewayCheckout({ courseId, amount }: { courseId: string; amount: number }) {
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
      if (!response.ok || typeof result.checkoutUrl !== "string") throw new Error(result.error || "Could not start secure checkout.")
      window.location.assign(result.checkoutUrl)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not start secure checkout.")
      setBusy(false)
    }
  }

  return <form className="space-y-4" onSubmit={start}>
    <p className="rounded-lg border border-cyan-200 bg-cyan-50 p-3 text-sm leading-6 text-cyan-950">You will continue to SSLCOMMERZ to choose an available payment method. Your course will open after the gateway confirms payment and the administrator approves your request.</p>
    <label className="block text-sm font-semibold text-slate-700">Mobile number for checkout
      <input required inputMode="tel" autoComplete="tel" maxLength={24} value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="01XXXXXXXXX" className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm text-slate-950 outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-100" />
    </label>
    {error ? <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
    <Button type="submit" disabled={busy} className="w-full bg-slate-950 text-white hover:bg-cyan-900">{busy ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : <CreditCard className="mr-2 h-4 w-4" />}{busy ? "Connecting to gateway..." : `Continue to payment · ৳ ${amount.toLocaleString()}`}</Button>
  </form>
}
