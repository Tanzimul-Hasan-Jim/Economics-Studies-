"use client"

import Link from "next/link"
import { FormEvent, useState } from "react"
import { ArrowLeft, Mail } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useLanguage } from "@/components/language-provider"
import { useOperationFeedback } from "@/components/operation-feedback"
import { apiOperationError } from "@/lib/api-error"

export default function ForgotPasswordPage() {
  const { t } = useLanguage()
  const feedback = useOperationFeedback()
  const [email, setEmail] = useState("")
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoading(true)
    setError("")
    setMessage("")
    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      })
      const result = await response.json() as { error?: string; issues?: unknown; message: string }
      if (!response.ok) throw apiOperationError(result.error || "Could not request a password reset.", { issues: result.issues })
      setMessage(result.message)
      feedback.showSuccess()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not request a password reset.")
      feedback.showError(cause, { fallback: "Could not request a password reset." })
    } finally {
      setLoading(false)
    }
  }

  return <main className="flex min-h-[calc(100vh-12rem)] items-center justify-center bg-slate-50 px-4 py-12">
    <Card className="w-full max-w-md border-slate-200 shadow-sm">
      <CardHeader className="space-y-2">
        <div className="mb-2 inline-flex h-12 w-12 items-center justify-center rounded-full bg-cyan-100 text-cyan-800"><Mail className="h-5 w-5" /></div>
        <CardTitle className="text-2xl font-bold">{t("auth.forgotTitle")}</CardTitle>
        <CardDescription>{t("auth.forgotDescription")}</CardDescription>
      </CardHeader>
      <CardContent>
        <form className="space-y-4" onSubmit={submit}>
          <div className="space-y-2"><Label htmlFor="reset-email">{t("auth.email")}</Label><Input id="reset-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required maxLength={254} /></div>
          {message ? <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{message}</p> : null}
          {error ? <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p> : null}
          <Button type="submit" className="w-full bg-cyan-800 text-white hover:bg-cyan-900" disabled={loading}>{loading ? t("auth.sendingReset") : t("auth.sendReset")}</Button>
        </form>
        <Link href="/login" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-950"><ArrowLeft className="h-4 w-4" />{t("auth.backToSignIn")}</Link>
      </CardContent>
    </Card>
  </main>
}
