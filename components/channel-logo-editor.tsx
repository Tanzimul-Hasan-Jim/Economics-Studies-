"use client"

import { useEffect, useState } from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { ImageUp, LoaderCircle, Save, Trash2 } from "lucide-react"

import type { LandingPageSettings } from "@/lib/landing-page"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { useLanguage } from "@/components/language-provider"
import { useOperationFeedback } from "@/components/operation-feedback"

export function ChannelLogoEditor() {
  const { t } = useLanguage()
  const feedback = useOperationFeedback()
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
        if (!response.ok) throw new Error(result.error || t("admin.channelLogo.loadFailed"))
        setSettings(result as LandingPageSettings)
      })
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : t("admin.channelLogo.loadFailed")))
      .finally(() => setLoading(false))
  }, [t])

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
      if (!response.ok) throw new Error(result.error || t("admin.channelLogo.uploadFailed"))
      setSettings({ ...settings, logoUrl: result.url })
      setNotice(t("admin.channelLogo.uploaded"))
      feedback.showSuccess()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("admin.channelLogo.uploadFailed"))
      feedback.showError(cause, { fallback: t("admin.channelLogo.uploadFailed") })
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
      if (!response.ok) throw new Error(result.error || t("admin.channelLogo.saveFailed"))
      setSettings(result as LandingPageSettings)
      setNotice(t("admin.channelLogo.saved"))
      router.refresh()
      feedback.showSuccess()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("admin.channelLogo.saveFailed"))
      feedback.showError(cause, { fallback: t("admin.channelLogo.saveFailed") })
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <Card className="p-5 text-sm text-slate-500">{t("admin.channelLogo.loading")}</Card>

  return <Card className="space-y-4 p-5 sm:p-6">
    <div>
      <h2 className="text-xl font-bold text-slate-950">{t("admin.channelLogo.title")}</h2>
      <p className="mt-1 text-sm leading-6 text-slate-600">{t("admin.channelLogo.help")}</p>
    </div>
    {error ? <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p> : null}
    {notice ? <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</p> : null}
    <div className="flex flex-wrap items-center gap-3">
      {settings?.logoUrl ? <div className="relative flex h-16 w-44 items-center justify-center rounded-xl border border-slate-200 bg-white p-2"><Image src={settings.logoUrl} alt={t("admin.channelLogo.currentAlt")} fill sizes="176px" className="object-contain p-2" /></div> : <div className="flex h-16 w-44 items-center justify-center rounded-xl border border-dashed border-slate-300 text-sm text-slate-500">{t("admin.channelLogo.default")}</div>}
      <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-800">
        {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ImageUp className="h-4 w-4" />}{settings?.logoUrl ? t("admin.channelLogo.replace") : t("admin.channelLogo.upload")}
        <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} className="sr-only" onChange={(event) => { void upload(event.target.files?.[0]); event.currentTarget.value = "" }} />
      </label>
      {settings?.logoUrl ? <Button type="button" variant="outline" disabled={busy} onClick={() => { setSettings((current) => current ? { ...current, logoUrl: "" } : current); setNotice(t("admin.channelLogo.removeReady")) }}><Trash2 className="mr-2 h-4 w-4" />{t("admin.channelLogo.useDefault")}</Button> : null}
      <Button type="button" disabled={busy || !settings} onClick={() => void save()} className="min-h-11 bg-cyan-800 text-white hover:bg-cyan-900"><Save className="mr-2 h-4 w-4" />{busy ? t("admin.channelLogo.saving") : t("admin.channelLogo.save")}</Button>
    </div>
  </Card>
}
