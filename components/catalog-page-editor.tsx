"use client"

import { useEffect, useState } from "react"
import { LoaderCircle, Save } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import type { LandingPageSettings } from "@/lib/landing-page"
import { useLanguage } from "@/components/language-provider"
import { useOperationFeedback } from "@/components/operation-feedback"
import { apiOperationError } from "@/lib/api-error"

async function request<T>(init?: RequestInit): Promise<T> {
  const response = await fetch("/api/admin/landing", init)
  const result = await response.json()
  if (!response.ok) throw apiOperationError(result.error || "The request could not be completed.", { issues: result.issues })
  return result as T
}

export function CatalogPageEditor() {
  const { t } = useLanguage()
  const feedback = useOperationFeedback()
  const [settings, setSettings] = useState<LandingPageSettings | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")

  useEffect(() => {
    request<LandingPageSettings>()
      .then(setSettings)
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Unable to load landing page settings."))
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

  function setLocalizedCopy(key: string, locale: "en" | "bn", value: string) {
    setSettings((current) => current ? {
      ...current,
      localizedContent: {
        ...current.localizedContent,
        [key]: { ...current.localizedContent[key], [locale]: value },
      },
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
      setNotice(t("admin.landingSaved"))
      feedback.showSuccess()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save landing page settings.")
      feedback.showError(cause, { fallback: "Unable to save landing page settings." })
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <div className="flex items-center justify-center py-20 text-slate-500"><LoaderCircle className="mr-2 h-5 w-5 animate-spin" />{t("admin.loadingLanding")}</div>
  if (!settings) return <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error || "Landing page settings could not be loaded."}</div>

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-cyan-800">{t("admin.publicLanding")}</p>
        <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-950">{t("admin.landingSettingsTitle")}</h2>
        <p className="mt-1 text-sm text-slate-600">{t("admin.landingSettingsHelp")}</p>
      </div>
      <Card className="space-y-4 p-5 sm:p-6">
        <h3 className="font-bold text-slate-950">{t("admin.catalogFiltersTitle")}</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-4 text-sm text-slate-700 transition hover:border-cyan-200 hover:bg-cyan-50/40">
            <input type="checkbox" checked={settings.catalogFilters.showClassFilter} onChange={(event) => setFilter("showClassFilter", event.target.checked)} className="mt-0.5 h-4 w-4 accent-cyan-700" />
            <span><strong className="block">{t("admin.showClassFilter")}</strong><span className="mt-1 block text-xs text-slate-500">{t("admin.showClassFilterHelp")}</span></span>
          </label>
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-4 text-sm text-slate-700 transition hover:border-cyan-200 hover:bg-cyan-50/40">
            <input type="checkbox" checked={settings.catalogFilters.showLevelFilter} onChange={(event) => setFilter("showLevelFilter", event.target.checked)} className="mt-0.5 h-4 w-4 accent-cyan-700" />
            <span><strong className="block">{t("admin.showLevelFilter")}</strong><span className="mt-1 block text-xs text-slate-500">{t("admin.showLevelFilterHelp")}</span></span>
          </label>
        </div>
      </Card>
      <Card className="space-y-4 p-5 sm:p-6">
        <div>
          <h3 className="font-bold text-slate-950">{t("admin.landingTranslationsTitle")}</h3>
          <p className="mt-1 text-sm text-slate-500">{t("admin.landingTranslationsHelp")}</p>
        </div>
        {([
          { key: "hero.eyebrow", label: t("admin.heroEyebrow"), multiline: false },
          { key: "hero.headline", label: t("admin.heroHeadline"), multiline: false },
          { key: "hero.description", label: t("admin.heroDescription"), multiline: true },
          { key: "courses.eyebrow", label: t("admin.catalogLabel"), multiline: false },
        ] as const).map(({ key, label, multiline }) => <fieldset key={key} className="grid gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-2">
          <legend className="px-1 text-xs font-semibold text-slate-600">{label}</legend>
          {(["en", "bn"] as const).map((locale) => <label key={locale} className="text-sm font-medium text-slate-700">{locale === "en" ? "English" : "বাংলা"}
            {multiline
              ? <textarea maxLength={300} rows={3} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100" value={settings.localizedContent[key]?.[locale] ?? ""} onChange={(event) => setLocalizedCopy(key, locale, event.target.value)} />
              : <input maxLength={300} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100" value={settings.localizedContent[key]?.[locale] ?? ""} onChange={(event) => setLocalizedCopy(key, locale, event.target.value)} />}
          </label>)}
        </fieldset>)}
      </Card>
      {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
      {notice ? <p role="status" className="text-sm text-emerald-700">{notice}</p> : null}
      <Button onClick={save} disabled={saving} className="bg-slate-950 text-white hover:bg-cyan-800"><Save className="mr-2 h-4 w-4" />{saving ? t("admin.savingLanding") : t("admin.saveLanding")}</Button>
    </div>
  )
}
