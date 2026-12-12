"use client"

import Link from "next/link"
import { FormEvent, useEffect, useState } from "react"
import { ArrowRight, Eye, EyeOff, GraduationCap, LockKeyhole, Mail, ShieldCheck } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useLanguage } from "@/components/language-provider"
import { useOperationFeedback } from "@/components/operation-feedback"

export default function LoginPage() {
  const { t } = useLanguage()
  const feedback = useOperationFeedback()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [role, setRole] = useState<"STUDENT" | "ADMIN">("STUDENT")
  const [error, setError] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [activeSession, setActiveSession] = useState<{ name: string; role: "STUDENT" | "ADMIN" } | null>(null)
  const [checkingSession, setCheckingSession] = useState(true)
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [suspension, setSuspension] = useState<{ until: string; pending: boolean } | null>(null)
  const [agreementAccepted, setAgreementAccepted] = useState(false)
  const [appealSending, setAppealSending] = useState(false)
  const [appealMessage, setAppealMessage] = useState("")

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("role") === "ADMIN") setRole("ADMIN")
    let active = true
    fetch("/api/auth/session", { cache: "no-store" })
      .then((response) => response.ok ? response.json() : { authenticated: false })
      .then((result: { authenticated: boolean; user?: { name: string; role: "STUDENT" | "ADMIN" } }) => {
        if (active) setActiveSession(result.authenticated && result.user ? result.user : null)
      })
      .catch(() => { if (active) setActiveSession(null) })
      .finally(() => { if (active) setCheckingSession(false) })
    return () => { active = false }
  }, [])

  async function signOutExistingSession() {
    setIsSigningOut(true)
    setError("")
    try {
      const response = await fetch("/api/auth/logout", { method: "POST", cache: "no-store", credentials: "same-origin" })
      if (!response.ok) throw new Error("Could not sign out. Please try again.")
      setActiveSession(null)
      localStorage.setItem("economics-session-changed", String(Date.now()))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not sign out. Please try again.")
      feedback.showError(cause)
    } finally {
      setIsSigningOut(false)
    }
  }

  function continueExistingSession() {
    if (!activeSession) return
    window.location.replace(activeSession.role === "ADMIN" ? "/admin" : "/dashboard")
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setIsSubmitting(true)

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, role }),
      })

      const result = await response.json()
      if (!response.ok) {
        if (response.status === 423 && result.suspensionAppealRequired) {
          setSuspension({ until: result.suspendedUntil, pending: Boolean(result.appealPending) })
          setAgreementAccepted(false)
          setAppealMessage("")
          setError("")
          return
        }
        throw new Error(result.error || "Unable to sign in. Please try again.")
      }

      toast.success(t("auth.welcome").replace("{{name}}", result.user.name), {
        description: role === "ADMIN" ? t("auth.adminReady") : t("auth.continueJourney"),
      })
      localStorage.setItem("economics-session-changed", String(Date.now()))
      const next = new URLSearchParams(window.location.search).get("next")
      const destination = next ? new URL(next, window.location.origin) : null
      const authenticatedRole = result.user.role as "STUDENT" | "ADMIN"
      const returnPath = destination?.origin === window.location.origin && authenticatedRole === "STUDENT"
        ? `${destination.pathname}${destination.search}${destination.hash}`
        : authenticatedRole === "ADMIN" ? "/admin" : "/dashboard"
      // Use the newly set HttpOnly session cookie for a fresh protected-page
      // request instead of reusing a prefetched route from a previous account.
      window.location.replace(returnPath)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in. Please try again.")
      feedback.showError(err, { fallback: "Unable to sign in. Please try again." })
    } finally {
      setIsSubmitting(false)
    }
  }

  async function submitAppeal() {
    setAppealSending(true); setError(""); setAppealMessage("")
    try {
      const response = await fetch("/api/auth/suspension-appeals", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password, agreementAccepted }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "Could not send request.")
      setSuspension((current) => current ? { ...current, pending: true } : current)
      setAppealMessage(result.message || "Your request was sent to the admin.")
      feedback.showSuccess()
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not send request."); feedback.showError(cause, { fallback: "Could not send request." }) }
    finally { setAppealSending(false) }
  }

  return (
    <div className="flex min-h-[calc(100vh-12rem)] items-center justify-center bg-slate-50 px-4 py-12">
      <Card className="w-full max-w-md border-slate-200 shadow-sm">
        <CardHeader className="space-y-2">
          <div className="mb-2 inline-flex h-12 w-12 items-center justify-center rounded-full bg-cyan-100 text-cyan-800">
            <LockKeyhole className="h-5 w-5" />
          </div>
          <CardTitle className="text-2xl font-bold">{role === "ADMIN" ? t("auth.adminSignIn") : t("auth.studentSignIn")}</CardTitle>
          <CardDescription>{t("auth.signInToAccess").replace("{{area}}", t(role === "ADMIN" ? "auth.courseWorkspace" : "auth.learningDashboard"))}</CardDescription>
        </CardHeader>
        <CardContent>
          {!checkingSession && activeSession ? <div className="mb-5 rounded-xl border border-cyan-200 bg-cyan-50 p-4">
            <p className="text-sm font-bold text-cyan-950">{t("auth.alreadySignedIn").replace("{{name}}", activeSession.name).replace("{{role}}", t(activeSession.role === "ADMIN" ? "auth.admin" : "auth.student"))}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button type="button" onClick={continueExistingSession} className="rounded-full bg-cyan-800 text-white hover:bg-cyan-700">{t(activeSession.role === "ADMIN" ? "auth.continueAsAdmin" : "auth.continueAsStudent")}</Button>
              <Button type="button" variant="outline" disabled={isSigningOut} onClick={signOutExistingSession} className="rounded-full">{isSigningOut ? t("auth.signingOut") : t("auth.signOutSwitch")}</Button>
            </div>
          </div> : null}
          <div className="mb-5 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1" aria-label={t("auth.chooseType")}>
            {([["STUDENT", t("auth.student"), GraduationCap], ["ADMIN", t("auth.admin"), ShieldCheck]] as const).map(([value, label, Icon]) => (
              <button key={value} type="button" onClick={() => { setRole(value); setError("") }} aria-pressed={role === value}
                className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold transition ${role === value ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-900"}`}>
                <Icon className="h-4 w-4" /> {label}
              </button>
            ))}
          </div>
          <form className="space-y-5" onSubmit={handleSubmit}>
            <div className="space-y-2">
              <Label htmlFor="email">{t("auth.email")}</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  className="pl-9"
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">{t("auth.password")}</Label>
                <Link href="/forgot-password" className="text-sm text-slate-600 hover:text-slate-900">
                  {t("auth.forgotPassword")}
                </Link>
              </div>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={t("auth.enterPassword")}
                  autoComplete="current-password"
                  className="password-input-no-native-reveal pr-11"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-md text-slate-500 transition hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-600"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                </button>
              </div>
            </div>

            {error ? (
              <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>
            ) : null}

            <Button type="submit" className="w-full rounded-full bg-cyan-300 text-slate-950 hover:bg-cyan-200" disabled={isSubmitting}>
              {isSubmitting ? t("auth.signingIn") : t("auth.signIn")}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </form>

          {suspension && role === "STUDENT" ? <div className="mt-5 space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-slate-900">
            <p className="font-semibold">{t("auth.accountSuspended")}</p>
            <p className="text-sm">{t("auth.suspendedUntil")} {new Date(suspension.until).toLocaleString()}</p>
            {suspension.pending ? <p role="status" className="text-sm font-medium text-emerald-800">{t("auth.appealPending")}</p> : <>
              <label className="flex items-start gap-2 text-sm leading-5"><input type="checkbox" checked={agreementAccepted} onChange={(event) => setAgreementAccepted(event.target.checked)} className="mt-1" />{t("auth.deviceAgreement")}</label>
              <Button type="button" disabled={!agreementAccepted || appealSending || !email || !password} onClick={submitAppeal} className="w-full bg-cyan-800 text-white hover:bg-cyan-700">{appealSending ? t("auth.sending") : t("auth.submitAppeal")}</Button>
            </>}
            {appealMessage ? <p role="status" className="text-sm text-emerald-800">{appealMessage}</p> : null}
          </div> : null}

          {role === "STUDENT" ? <p className="mt-6 text-center text-sm text-slate-600">
            {t("auth.noAccount")} {" "}
            <Link href="/signup" className="font-semibold text-slate-900 hover:underline">{t("auth.createOne")}</Link>
          </p> : <p className="mt-6 text-center text-xs leading-5 text-slate-500">{t("auth.adminProvisioned")} If you are setting up this site, configure <code className="rounded bg-slate-100 px-1">ADMIN_EMAIL</code> and <code className="rounded bg-slate-100 px-1">ADMIN_PASSWORD</code> in the server environment first.</p>}
        </CardContent>
      </Card>
    </div>
  )
}
