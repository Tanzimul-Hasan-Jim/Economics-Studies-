"use client"

import Link from "next/link"
import { FormEvent, useEffect, useState } from "react"
import { ArrowLeft, KeyRound } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useOperationFeedback } from "@/components/operation-feedback"
import { apiOperationError } from "@/lib/api-error"

export default function ResetPasswordPage() {
  const feedback = useOperationFeedback()
  const [token, setToken] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    setToken(new URLSearchParams(window.location.search).get("token") || "")
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setMessage("")
    if (password !== confirmPassword) { setError("Passwords do not match."); feedback.showError("Passwords do not match.", { issues: [{ field: "confirm-password", fieldLabel: "Confirm password", message: "Passwords do not match." }] }); return }
    setLoading(true)
    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      })
      const result = await response.json() as { error?: string; issues?: unknown; message: string }
      if (!response.ok) throw apiOperationError(result.error || "Could not reset password.", { issues: result.issues })
      setMessage(result.message)
      setPassword("")
      setConfirmPassword("")
      feedback.showSuccess()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not reset password.")
      feedback.showError(cause, { fallback: "Could not reset password." })
    } finally {
      setLoading(false)
    }
  }

  return <main className="flex min-h-[calc(100vh-12rem)] items-center justify-center bg-slate-50 px-4 py-12">
    <Card className="w-full max-w-md border-slate-200 shadow-sm">
      <CardHeader className="space-y-2">
        <div className="mb-2 inline-flex h-12 w-12 items-center justify-center rounded-full bg-violet-100 text-violet-800"><KeyRound className="h-5 w-5" /></div>
        <CardTitle className="text-2xl font-bold">Choose a new password</CardTitle>
        <CardDescription>Use at least 10 characters. Reset links expire after 30 minutes and work once.</CardDescription>
      </CardHeader>
      <CardContent>
        <form className="space-y-4" onSubmit={submit}>
          <div className="space-y-2"><Label htmlFor="new-password">New password</Label><Input id="new-password" type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={10} maxLength={128} required disabled={!token} /></div>
          <div className="space-y-2"><Label htmlFor="confirm-password">Confirm password</Label><Input id="confirm-password" type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} minLength={10} maxLength={128} required disabled={!token} /></div>
          {!token ? <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">This reset link is missing its token. Request a new link.</p> : null}
          {message ? <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{message}</p> : null}
          {error ? <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p> : null}
          {message ? <Button asChild className="w-full bg-cyan-800 text-white hover:bg-cyan-900"><Link href="/login">Sign in</Link></Button> : <Button type="submit" className="w-full bg-cyan-800 text-white hover:bg-cyan-900" disabled={loading || !token}>{loading ? "Updating..." : "Update password"}</Button>}
        </form>
        <Link href="/forgot-password" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-950"><ArrowLeft className="h-4 w-4" />Request a new reset link</Link>
      </CardContent>
    </Card>
  </main>
}
