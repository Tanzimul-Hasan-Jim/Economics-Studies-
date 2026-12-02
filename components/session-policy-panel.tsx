"use client"

import { FormEvent, useEffect, useState } from "react"
import { Clock3, LoaderCircle, MonitorSmartphone, ShieldAlert, Check, X } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"

type Policy = { maxDevices: 2; suspensionHours: number }
type Appeal = { id: string; submittedAt: string; student: { id: string; name: string; email: string; suspendedUntil: string | null } }

export function SessionPolicyPanel() {
  const [hours, setHours] = useState("24")
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [appeals, setAppeals] = useState<Appeal[]>([])
  const [reviewing, setReviewing] = useState("")

  useEffect(() => {
    fetch("/api/admin/session-policy", { cache: "no-store" })
      .then(async (response) => {
        const policy = await response.json() as Policy & { error?: string }
        if (!response.ok) throw new Error(policy.error || "Could not load session policy.")
        setHours(String(policy.suspensionHours))
      })
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Could not load session policy."))
      .finally(() => setLoading(false))
    loadAppeals()
  }, [])

  async function loadAppeals() {
    try { const response = await fetch("/api/admin/suspension-appeals", { cache: "no-store" }); const result = await response.json(); if (response.ok) setAppeals(result.appeals) }
    catch { /* Keep settings usable if the queue is temporarily unavailable. */ }
  }

  async function review(id: string, decision: "APPROVED" | "REJECTED") {
    setReviewing(id); setError(""); setNotice("")
    try {
      const response = await fetch("/api/admin/suspension-appeals", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, decision }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "Could not review request.")
      setNotice(decision === "APPROVED" ? "Student sign-in restored." : "Request declined; the suspension remains until its expiry.")
      await loadAppeals()
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not review request.") }
    finally { setReviewing("") }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError("")
    setNotice("")
    try {
      const response = await fetch("/api/admin/session-policy", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ suspensionHours: Number(hours) }),
      })
      const result = await response.json() as Policy & { error?: string }
      if (!response.ok) throw new Error(result.error || "Could not save session policy.")
      setHours(String(result.suspensionHours))
      setNotice("Login device policy saved.")
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save session policy.")
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <div className="flex items-center justify-center py-16 text-slate-500"><LoaderCircle className="mr-2 h-5 w-5 animate-spin" />Loading login security settings...</div>

  return <div className="mx-auto max-w-3xl space-y-5">
    {error ? <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
    {notice ? <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p> : null}
    <Card className="p-5 sm:p-7">
      <div className="flex items-start gap-3"><span className="rounded-xl bg-cyan-100 p-3 text-cyan-800"><MonitorSmartphone className="h-6 w-6" /></span><div><h2 className="text-xl font-bold text-slate-950">Device sign-in limit</h2><p className="mt-1 text-sm leading-6 text-slate-600">Student accounts can be signed in on up to two registered devices at once. Admin accounts have no device limit. Re-signing in on the same browser counts as the same device.</p></div></div>
      <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950"><p className="flex items-center gap-2 font-bold"><ShieldAlert className="h-4 w-4" />What happens on a third device?</p><p className="mt-1">For Students, sign-in is blocked, active sessions are signed out, and the account is temporarily locked. The student can agree to the device rule and request admin approval.</p></div>
      <form className="mt-5 space-y-4" onSubmit={save}>
        <label className="block max-w-sm text-sm font-semibold text-slate-700">Suspension duration (hours)
          <div className="relative mt-1"><Clock3 className="absolute left-3 top-3 h-4 w-4 text-slate-400" /><input type="number" min={1} max={720} step={1} required value={hours} onChange={(event) => setHours(event.target.value)} className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-950 outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-100" /></div>
          <span className="mt-1 block text-xs font-normal text-slate-500">Choose 1 to 720 hours. Default: 24 hours.</span>
        </label>
        <Button type="submit" disabled={saving || !Number.isInteger(Number(hours)) || Number(hours) < 1 || Number(hours) > 720} className="bg-slate-950 text-white hover:bg-cyan-900">{saving ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : null}Save device policy</Button>
      </form>
    </Card>
    <Card className="p-5 sm:p-7">
      <div className="flex items-start justify-between gap-3"><div><h2 className="text-xl font-bold text-slate-950">Student approval requests</h2><p className="mt-1 text-sm text-slate-600">Approving restores sign-in immediately. Declining leaves the timed suspension in place.</p></div><Button type="button" variant="outline" onClick={loadAppeals}>Refresh</Button></div>
      {appeals.length ? <div className="mt-4 space-y-3">{appeals.map((appeal) => <div key={appeal.id} className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="font-semibold text-slate-900">{appeal.student.name}</p><p className="text-sm text-slate-600">{appeal.student.email}</p><p className="mt-1 text-xs text-slate-500">Requested {new Date(appeal.submittedAt).toLocaleString()}</p></div><div className="flex gap-2"><Button type="button" disabled={Boolean(reviewing)} onClick={() => review(appeal.id, "APPROVED")} className="bg-emerald-700 text-white hover:bg-emerald-800">{reviewing === appeal.id ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Check className="mr-1 h-4 w-4" />}Approve</Button><Button type="button" variant="outline" disabled={Boolean(reviewing)} onClick={() => review(appeal.id, "REJECTED")}><X className="mr-1 h-4 w-4" />Decline</Button></div></div>)}</div> : <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">No pending requests.</p>}
    </Card>
  </div>
}
