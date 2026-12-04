"use client"

import { useEffect, useState } from "react"
import { LoaderCircle, Save } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import type { LandingPageSettings } from "@/lib/landing-page"

async function request<T>(init?: RequestInit): Promise<T> {
  const response = await fetch("/api/admin/landing", init)
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || "The request could not be completed.")
  return result as T
}

export function CatalogPageEditor() {
  const [settings, setSettings] = useState<LandingPageSettings | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")

  useEffect(() => {
    request<LandingPageSettings>()
      .then(setSettings)
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Unable to load Courses page settings."))
      .finally(() => setLoading(false))
  }, [])

  function setFilter(name: "showClassFilter" | "showLevelFilter", checked: boolean) {
    setSettings((current) => current ? {
      ...current,
      catalogFilters: { ...current.catalogFilters, [name]: checked },
    } : current)
    setError("")
    setNotice("")
  }

  async function save() {
    if (!settings) return
    setSaving(true)
    setError("")
    setNotice("")
    try {
      const saved = await request<LandingPageSettings>({
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      })
      setSettings(saved)
      setNotice("Courses page settings saved.")
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save Courses page settings.")
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <div className="flex items-center justify-center py-20 text-slate-500"><LoaderCircle className="mr-2 h-5 w-5 animate-spin" />Loading Courses page settings...</div>
  if (!settings) return <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error || "Courses page settings could not be loaded."}</div>

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-cyan-800">Student catalog · /courses</p>
        <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-950">Courses page settings</h2>
        <p className="mt-1 text-sm text-slate-600">Choose which filters appear above the course list. Quick Select: Top Classes stays visible.</p>
      </div>
      <Card className="space-y-4 p-5 sm:p-6">
        <h3 className="font-bold text-slate-950">Course catalog filters</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-4 text-sm text-slate-700 transition hover:border-cyan-200 hover:bg-cyan-50/40">
            <input type="checkbox" checked={settings.catalogFilters.showClassFilter} onChange={(event) => setFilter("showClassFilter", event.target.checked)} className="mt-0.5 h-4 w-4 accent-cyan-700" />
            <span><strong className="block">Show Class filter</strong><span className="mt-1 block text-xs text-slate-500">Show or hide the Class dropdown.</span></span>
          </label>
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-4 text-sm text-slate-700 transition hover:border-cyan-200 hover:bg-cyan-50/40">
            <input type="checkbox" checked={settings.catalogFilters.showLevelFilter} onChange={(event) => setFilter("showLevelFilter", event.target.checked)} className="mt-0.5 h-4 w-4 accent-cyan-700" />
            <span><strong className="block">Show Level filter</strong><span className="mt-1 block text-xs text-slate-500">Show or hide the course difficulty dropdown.</span></span>
          </label>
        </div>
      </Card>
      {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
      {notice ? <p role="status" className="text-sm text-emerald-700">{notice}</p> : null}
      <Button onClick={save} disabled={saving} className="bg-slate-950 text-white hover:bg-cyan-800"><Save className="mr-2 h-4 w-4" />{saving ? "Saving..." : "Save Courses page settings"}</Button>
    </div>
  )
}
