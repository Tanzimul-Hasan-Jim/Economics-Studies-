"use client"

import { useEffect, useState } from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { ImageUp, LoaderCircle, Save, Trash2 } from "lucide-react"

import type { LandingPageSettings } from "@/lib/landing-page"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"

export function ChannelLogoEditor() {
  const router = useRouter()
  const [settings, setSettings] = useState<LandingPageSettings | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")

  useEffect(() => {
    fetch("/api/admin/landing", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || "Unable to load channel logo settings.")
        setSettings(result as LandingPageSettings)
      })
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Unable to load channel logo settings."))
      .finally(() => setLoading(false))
  }, [])

  async function upload(file?: File) {
    if (!file || !settings) return
    setBusy(true)
    setError("")
    setNotice("")
    try {
      const form = new FormData()
      form.set("purpose", "logo")
      form.set("file", file)
      const response = await fetch("/api/admin/site-images", { method: "POST", body: form })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "Channel logo upload failed.")
      setSettings({ ...settings, logoUrl: result.url })
      setNotice("Logo uploaded. Save it to update the site header and footer.")
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Channel logo upload failed.")
    } finally {
      setBusy(false)
    }
  }

  async function save() {
    if (!settings) return
    setBusy(true)
    setError("")
    setNotice("")
    try {
      const response = await fetch("/api/admin/landing", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "Channel logo could not be saved.")
      setSettings(result as LandingPageSettings)
      setNotice("Channel logo saved and published.")
      router.refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Channel logo could not be saved.")
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <Card className="p-5 text-sm text-slate-500">Loading channel logo…</Card>

  return <Card className="space-y-4 p-5 sm:p-6">
    <div>
      <h2 className="text-xl font-bold text-slate-950">Channel logo</h2>
      <p className="mt-1 text-sm leading-6 text-slate-600">This separate image appears in the Economics Studies brand spot at the top of every page and in the footer. It does not change admin or student profile pictures.</p>
    </div>
    {error ? <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p> : null}
    {notice ? <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</p> : null}
    <div className="flex flex-wrap items-center gap-3">
      {settings?.logoUrl ? <div className="relative flex h-16 w-44 items-center justify-center rounded-xl border border-slate-200 bg-white p-2"><Image src={settings.logoUrl} alt="Current channel logo" fill sizes="176px" className="object-contain p-2" /></div> : <div className="flex h-16 w-44 items-center justify-center rounded-xl border border-dashed border-slate-300 text-sm text-slate-500">Default book mark</div>}
      <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-800">
        {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ImageUp className="h-4 w-4" />}{settings?.logoUrl ? "Replace channel logo" : "Upload channel logo"}
        <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} className="sr-only" onChange={(event) => { void upload(event.target.files?.[0]); event.currentTarget.value = "" }} />
      </label>
      {settings?.logoUrl ? <Button type="button" variant="outline" disabled={busy} onClick={() => { setSettings((current) => current ? { ...current, logoUrl: "" } : current); setNotice("Logo removal is ready. Save to publish it.") }}><Trash2 className="mr-2 h-4 w-4" />Use default</Button> : null}
      <Button type="button" disabled={busy || !settings} onClick={() => void save()} className="min-h-11 bg-cyan-800 text-white hover:bg-cyan-900"><Save className="mr-2 h-4 w-4" />{busy ? "Saving…" : "Save and publish"}</Button>
    </div>
  </Card>
}
