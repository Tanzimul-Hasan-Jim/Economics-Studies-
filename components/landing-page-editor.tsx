"use client"

import Link from "next/link"
import Image from "next/image"
import { FormEvent, useCallback, useEffect, useState, type DragEvent as ReactDragEvent } from "react"
import { useRouter } from "next/navigation"
import { ArrowDown, ArrowUp, Eye, EyeOff, GripVertical, LoaderCircle, Plus, RefreshCw, Save, Trash2, Upload, Youtube } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { sortStudentLevels } from "@/lib/course-audience"
import type { ManagedCourse } from "@/lib/course-store"
import type { YoutubeChannel } from "@/lib/youtube-community"
import { YOUTUBE_CHANNEL_STATS_SYNC_INTERVAL_MS, YOUTUBE_CHANNEL_VIDEOS_SYNC_INTERVAL_MS } from "@/lib/youtube-sync-policy"
import { defaultLandingPageSettings, readableTextColor, showcaseCategories, type HeroShowcaseItem, type LandingPageSettings, type LandingSectionId, type ShowcaseCategory } from "@/lib/landing-page"
import { HeroShowcase } from "@/components/hero-showcase"
import { AdminPublicCommunityEditor } from "@/components/admin-public-community-editor"
import { useLanguage } from "@/components/language-provider"
import { useOperationFeedback } from "@/components/operation-feedback"
import { apiOperationError } from "@/lib/api-error"

type CourseEnrollment = { courseId: string }

const sectionLabelKeys: Record<LandingSectionId, string> = {
  hero: "admin.landing.sectionHero",
  highlights: "admin.landing.sectionHighlights",
  categories: "admin.landing.sectionCategories",
  courses: "admin.landing.sectionCourses",
  benefits: "admin.landing.sectionBenefits",
  closing: "admin.landing.sectionClosing",
}

const inputClass = "mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
const localizedLandingFields: { key: string; labelKey: string; multiline?: boolean }[] = [
  { key: "hero.eyebrow", labelKey: "admin.landing.eyebrow" },
  { key: "hero.headline", labelKey: "admin.landing.headline1" },
  { key: "hero.accent", labelKey: "admin.landing.headline2" },
  { key: "hero.headlineEnd", labelKey: "admin.landing.headline3" },
  { key: "hero.description", labelKey: "admin.landing.descriptionLabel", multiline: true },
  { key: "hero.primaryLabel", labelKey: "admin.landing.primaryButton" },
  { key: "hero.secondaryLabel", labelKey: "admin.landing.secondaryButton" },
  { key: "hero.studentLevelSelector.title", labelKey: "admin.landing.heading" },
  { key: "hero.studentLevelSelector.description", labelKey: "admin.landing.descriptionLabel", multiline: true },
  { key: "categories.eyebrow", labelKey: "admin.landing.eyebrow" },
  { key: "categories.title", labelKey: "admin.landing.heading" },
  { key: "courses.eyebrow", labelKey: "admin.landing.eyebrow" },
  { key: "courses.title", labelKey: "admin.landing.heading" },
  { key: "courses.description", labelKey: "admin.landing.descriptionLabel", multiline: true },
  { key: "benefits.eyebrow", labelKey: "admin.landing.eyebrow" },
  { key: "benefits.title", labelKey: "admin.landing.heading" },
  { key: "benefits.description", labelKey: "admin.landing.descriptionLabel", multiline: true },
  { key: "closing.title", labelKey: "admin.landing.heading" },
  { key: "closing.description", labelKey: "admin.landing.descriptionLabel", multiline: true },
  { key: "closing.buttonLabel", labelKey: "admin.landing.buttonLabel" },
] as const
const showcaseCategoryLabelKeys: Record<ShowcaseCategory, string> = {
  "course-highlight": "admin.landing.categoryCourseHighlights",
  "upcoming-class": "admin.landing.categoryUpcomingClasses",
  "learning-benefit": "admin.landing.categoryLearningBenefits",
  "important-update": "admin.landing.categoryImportantUpdates",
}
function toLocalDateTime(value: string | null) {
  if (!value) return ""
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 16)
}
function fromLocalDateTime(value: string) {
  return value ? new Date(value).toISOString() : null
}

function nextYoutubeSyncDate(channel: YoutubeChannel, language: string, translate: (key: string) => string) {
  const now = Date.now()
  const nextRuns = [
    channel.statsSyncedAt ? Date.parse(channel.statsSyncedAt) + YOUTUBE_CHANNEL_STATS_SYNC_INTERVAL_MS : now,
    channel.videosSyncedAt ? Date.parse(channel.videosSyncedAt) + YOUTUBE_CHANNEL_VIDEOS_SYNC_INTERVAL_MS : now,
  ].filter(Number.isFinite)
  const next = nextRuns.length ? Math.min(...nextRuns) : now
  return `${new Intl.DateTimeFormat(language === "bn" ? "bn-BD" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" }).format(new Date(Math.max(next, now)))} · ${translate("admin.youtube.dailyCheck")}`
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init)
  const result = await response.json()
  if (!response.ok) throw apiOperationError(result.error || "The request could not be completed.", { issues: result.issues })
  return result as T
}

export function LandingPageEditor({ courses, enrollments }: { courses: ManagedCourse[]; enrollments: CourseEnrollment[] }) {
  const router = useRouter()
  const { t, language } = useLanguage()
  const feedback = useOperationFeedback()
  const tr = useCallback((key: string, values?: Record<string, string | number>) => t(key as Parameters<typeof t>[0], values), [t])
  const sectionLabels = Object.fromEntries(Object.entries(sectionLabelKeys).map(([id, key]) => [id, tr(key)])) as Record<LandingSectionId, string>
  const showcaseCategoryLabels = Object.fromEntries(Object.entries(showcaseCategoryLabelKeys).map(([category, key]) => [category, tr(key)])) as Record<ShowcaseCategory, string>
  const [settings, setSettings] = useState<LandingPageSettings | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [logoUploading, setLogoUploading] = useState(false)
  const [socialImageUploading, setSocialImageUploading] = useState(false)
  const [showcaseUploadingId, setShowcaseUploadingId] = useState("")
  const [syncingYoutube, setSyncingYoutube] = useState(false)
  const [youtubeSummary, setYoutubeSummary] = useState<{ studentCount: number; courseCount: number } | null>(null)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [draggedCourseId, setDraggedCourseId] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([
      request<LandingPageSettings>("/api/admin/landing"),
      request<{ studentCount: number; courseCount: number }>("/api/youtube-community"),
    ])
      .then(([saved, summary]) => { setSettings(saved); setYoutubeSummary(summary) })
      .catch(() => setError(tr("admin.landing.loadFailed")))
      .finally(() => setLoading(false))
  }, [tr])

  function updateSettings(update: (current: LandingPageSettings) => LandingPageSettings) {
    setSettings((current) => current ? update(current) : current)
    setError("")
    setNotice("")
  }

  function updateLocalizedContent(key: string, language: "en" | "bn", value: string) {
    updateSettings((current) => ({
      ...current,
      localizedContent: {
        ...current.localizedContent,
        [key]: { ...current.localizedContent[key], [language]: value },
      },
    }))
  }

  function updateYoutubeChannel(id: string, update: (channel: YoutubeChannel) => YoutubeChannel) {
    updateSettings((current) => ({
      ...current,
      youtubeCommunity: { ...current.youtubeCommunity, channels: current.youtubeCommunity.channels.map((channel) => channel.id === id ? update(channel) : channel) },
    }))
  }

  function updateYoutubeCommunity(update: (current: LandingPageSettings["youtubeCommunity"]) => LandingPageSettings["youtubeCommunity"]) {
    updateSettings((current) => ({ ...current, youtubeCommunity: update(current.youtubeCommunity) }))
  }

  function moveYoutubeChannel(id: string, direction: -1 | 1) {
    updateYoutubeCommunity((community) => {
      const channels = [...community.channels]
      const index = channels.findIndex((channel) => channel.id === id)
      const nextIndex = index + direction
      if (index < 0 || nextIndex < 0 || nextIndex >= channels.length) return community
      ;[channels[index], channels[nextIndex]] = [channels[nextIndex], channels[index]]
      return { ...community, channels }
    })
  }

  function addYoutubeChannel() {
    const channel: YoutubeChannel = { id: `youtube-${crypto.randomUUID()}`, url: "", channelId: null, name: "", handle: "", description: "", avatarUrl: null, subscriberCount: null, videoCount: null, videos: [], enabled: true, lastSyncedAt: null, statsSyncedAt: null, videosSyncedAt: null, lastSyncStatus: null, lastSyncError: null, lastSyncAttemptAt: null }
    updateSettings((current) => ({ ...current, youtubeCommunity: { ...current.youtubeCommunity, channels: [...current.youtubeCommunity.channels, channel] } }))
  }

  async function syncYoutubeNow() {
    setSyncingYoutube(true)
    setError("")
    try {
      const result = await request<{ synced: number; partial?: number; skipped: number; failed: Array<{ channelId: string; reason: string }>; statsUnavailable?: Array<{ channelId: string; reason: string }> }>("/api/admin/youtube-community/sync", { method: "POST" })
      const saved = await request<LandingPageSettings>("/api/admin/landing")
      setSettings(saved)
      const summary = await request<{ studentCount: number; courseCount: number }>("/api/youtube-community")
      setYoutubeSummary(summary)
      if (result.failed.length || result.statsUnavailable?.length) {
        const message = result.failed.length
          ? `${tr("admin.youtube.syncFailed")} ${result.failed.map((item) => item.reason).join(" ")}`
          : tr("admin.youtube.syncPartial")
        setError(message)
        feedback.showError(message)
      } else {
        setNotice(tr("admin.youtube.syncComplete", { count: result.synced }))
        feedback.showSuccess()
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : tr("admin.youtube.syncFailed"))
      feedback.showError(cause, { fallback: tr("admin.youtube.syncFailed") })
    } finally {
      setSyncingYoutube(false)
    }
  }

  function moveSection(sectionId: LandingSectionId, direction: -1 | 1) {
    updateSettings((current) => {
      const order = [...current.sectionOrder]
      const index = order.indexOf(sectionId)
      const nextIndex = index + direction
      if (nextIndex < 0 || nextIndex >= order.length) return current
      ;[order[index], order[nextIndex]] = [order[nextIndex], order[index]]
      return { ...current, sectionOrder: order }
    })
  }

  function toggleFeaturedCourse(courseId: string, selected: boolean) {
    updateSettings((current) => ({
      ...current,
      featuredCourseIds: selected
        ? [...current.featuredCourseIds, courseId]
        : current.featuredCourseIds.filter((id) => id !== courseId),
    }))
  }

  function moveFeaturedCourse(courseId: string, direction: -1 | 1) {
    updateSettings((current) => {
      const ids = [...current.featuredCourseIds]
      const index = ids.indexOf(courseId)
      const nextIndex = index + direction
      if (index < 0 || nextIndex < 0 || nextIndex >= ids.length) return current
      ;[ids[index], ids[nextIndex]] = [ids[nextIndex], ids[index]]
      return { ...current, featuredCourseIds: ids }
    })
  }

  function placeFeaturedCourse(courseId: string, targetCourseId?: string) {
    updateSettings((current) => {
      if (courseId === targetCourseId) return current
      const ids = current.featuredCourseIds.filter((id) => id !== courseId)
      const targetIndex = targetCourseId ? ids.indexOf(targetCourseId) : -1
      ids.splice(targetIndex < 0 ? ids.length : targetIndex, 0, courseId)
      return { ...current, featuredCourseIds: ids }
    })
  }

  function startCourseDrag(event: ReactDragEvent<HTMLElement>, courseId: string) {
    setDraggedCourseId(courseId)
    event.dataTransfer.effectAllowed = "move"
    event.dataTransfer.setData("text/plain", courseId)
  }

  function dropCourse(event: ReactDragEvent<HTMLElement>, targetCourseId?: string) {
    event.preventDefault()
    event.stopPropagation()
    const courseId = draggedCourseId || event.dataTransfer.getData("text/plain")
    if (courseId) placeFeaturedCourse(courseId, targetCourseId)
    setDraggedCourseId(null)
  }

  function updateBenefit(index: number, field: "title" | "description", value: string) {
    updateSettings((current) => ({
      ...current,
      benefits: {
        ...current.benefits,
        items: current.benefits.items.map((item, itemIndex) =>
          itemIndex === index ? { ...item, [field]: value } : item,
        ),
      },
    }))
  }

  async function uploadLogo(file?: File) {
    if (!file || !settings) return
    setLogoUploading(true)
    setError("")
    setNotice("")
    try {
      const form = new FormData()
      form.set("file", file)
      form.set("purpose", "logo")
      const response = await fetch("/api/admin/site-images", { method: "POST", body: form })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || tr("admin.landing.logoUploadFailed"))
      setSettings((current) => current ? { ...current, logoUrl: result.url } : current)
      setNotice(tr("admin.landing.logoUploaded"))
      feedback.showSuccess()
    } catch (cause) {
      setError(tr("admin.landing.logoUploadFailed"))
      feedback.showError(cause, { fallback: tr("admin.landing.logoUploadFailed") })
    } finally {
      setLogoUploading(false)
    }
  }

  async function uploadSocialImage(file?: File) {
    if (!file || !settings) return
    setSocialImageUploading(true)
    setError("")
    setNotice("")
    try {
      const form = new FormData()
      form.set("file", file)
      form.set("purpose", "social-share")
      const response = await fetch("/api/admin/site-images", { method: "POST", body: form })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || tr("admin.socialShare.uploadFailed"))
      updateSettings((current) => ({ ...current, socialShare: { ...current.socialShare, imageUrl: result.url } }))
      setNotice(tr("admin.socialShare.uploadedSaveToPublish"))
      feedback.showSuccess()
    } catch (cause) {
      setError(tr("admin.socialShare.uploadFailed"))
      feedback.showError(cause, { fallback: tr("admin.socialShare.uploadFailed") })
    } finally {
      setSocialImageUploading(false)
    }
  }

  async function uploadShowcaseImage(itemId: string, file?: File) {
    if (!file) return
    setShowcaseUploadingId(itemId)
    setError("")
    try {
      const form = new FormData()
      form.set("file", file)
      form.set("purpose", "showcase")
      const result = await request<{ url: string }>("/api/admin/site-images", { method: "POST", body: form })
      updateSettings((current) => ({ ...current, heroShowcase: { ...current.heroShowcase, items: current.heroShowcase.items.map((item) => item.id === itemId ? { ...item, imageUrl: result.url } : item) } }))
      setNotice(tr("admin.landing.showcaseUploaded"))
      feedback.showSuccess()
    } catch (cause) {
      setError(tr("admin.landing.showcaseUploadFailed"))
      feedback.showError(cause, { fallback: tr("admin.landing.showcaseUploadFailed") })
    } finally {
      setShowcaseUploadingId("")
    }
  }

  function updateShowcaseItem(itemId: string, update: (item: HeroShowcaseItem) => HeroShowcaseItem) {
    updateSettings((current) => ({ ...current, heroShowcase: { ...current.heroShowcase, items: current.heroShowcase.items.map((item) => item.id === itemId ? update(item) : item) } }))
  }

  function createShowcaseItem() {
    const id = `showcase-${crypto.randomUUID()}`
    const item: HeroShowcaseItem = { id, category: "course-highlight", panel: "left", type: "text", order: (settings?.heroShowcase.items.length ?? 0) * 10 + 10, enabled: false, status: "draft", startsAt: null, endsAt: null, title: { en: "", bn: "" }, description: { en: "", bn: "" }, imageUrl: "", actionLabel: { en: "", bn: "" }, actionUrl: "/courses" }
    updateSettings((current) => ({ ...current, heroShowcase: { ...current.heroShowcase, items: [...current.heroShowcase.items, item] } }))
  }

  function moveShowcaseItem(index: number, direction: -1 | 1) {
    updateSettings((current) => {
      const items = [...current.heroShowcase.items]
      const next = index + direction
      if (next < 0 || next >= items.length) return current
      ;[items[index], items[next]] = [items[next], items[index]]
      return { ...current, heroShowcase: { ...current.heroShowcase, items: items.map((entry, position) => ({ ...entry, order: (position + 1) * 10 })) } }
    })
  }

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!settings) return
    setSaving(true)
    setError("")
    setNotice("")
    try {
      const saved = await request<LandingPageSettings>("/api/admin/landing", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      })
      setSettings(saved)
      window.dispatchEvent(new Event("whatsapp-support-settings-updated"))
      router.refresh()
      setNotice(tr("admin.landing.saved"))
      feedback.showSuccess()
    } catch (cause) {
      setError(tr("admin.landing.saveFailed"))
      feedback.showError(cause, { fallback: tr("admin.landing.saveFailed") })
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <div className="flex items-center justify-center py-20 text-slate-500"><LoaderCircle className="mr-2 h-5 w-5 animate-spin" />{tr("admin.landing.loading")}</div>
  }

  if (!settings) {
    return <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error || tr("admin.landing.loadFailed")}</div>
  }

  const selectedCourses = settings.featuredCourseIds
    .map((id) => courses.find((course) => course.id === id))
    .filter((course): course is ManagedCourse => Boolean(course))
  const studentLevels = sortStudentLevels(courses.map((course) => course.studentLevel))
  const enrollmentCounts = new Map<string, number>()
  for (const enrollment of enrollments) {
    enrollmentCounts.set(enrollment.courseId, (enrollmentCounts.get(enrollment.courseId) ?? 0) + 1)
  }

  return (
    <form className="space-y-5" onSubmit={saveSettings}>
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-950">{tr("admin.landing.title")}</h2>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">{tr("admin.landing.intro")}</p>
          </div>
          <Link href="/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-cyan-300 hover:text-cyan-900">
            <Eye aria-hidden="true" size={16} /> {tr("admin.landing.previewPage")}
          </Link>
        </div>
      </Card>

      {error ? <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : null}
      {notice ? <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{notice}</div> : null}

      <AdminPublicCommunityEditor settings={settings} courses={courses} updateSettings={updateSettings} />

      <Card className="space-y-5 p-5 sm:p-6">
        <div>
          <h3 className="font-bold text-slate-950">{tr("admin.socialShare.title")}</h3>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-500">{tr("admin.socialShare.help")}</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium text-slate-700">{tr("admin.socialShare.titleEn")}
            <input maxLength={200} className={inputClass} value={settings.socialShare.titleEn} onChange={(event) => updateSettings((current) => ({ ...current, socialShare: { ...current.socialShare, titleEn: event.target.value } }))} />
          </label>
          <label className="text-sm font-medium text-slate-700">{tr("admin.socialShare.titleBn")}
            <input maxLength={200} className={inputClass} value={settings.socialShare.titleBn} onChange={(event) => updateSettings((current) => ({ ...current, socialShare: { ...current.socialShare, titleBn: event.target.value } }))} />
          </label>
          <label className="text-sm font-medium text-slate-700">{tr("admin.socialShare.descriptionEn")}
            <textarea maxLength={300} rows={3} className={inputClass} value={settings.socialShare.descriptionEn} onChange={(event) => updateSettings((current) => ({ ...current, socialShare: { ...current.socialShare, descriptionEn: event.target.value } }))} />
          </label>
          <label className="text-sm font-medium text-slate-700">{tr("admin.socialShare.descriptionBn")}
            <textarea maxLength={300} rows={3} className={inputClass} value={settings.socialShare.descriptionBn} onChange={(event) => updateSettings((current) => ({ ...current, socialShare: { ...current.socialShare, descriptionBn: event.target.value } }))} />
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Image src={settings.socialShare.imageUrl || "/social-share.png"} alt={tr("admin.socialShare.previewAlt")} width={1200} height={630} className="aspect-[1200/630] w-full max-w-xl rounded-xl border border-slate-200 bg-slate-50 object-contain" />
          <div className="flex flex-wrap gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-violet-300 bg-violet-50 px-4 py-3 text-sm font-semibold text-violet-900">
              <Upload aria-hidden="true" size={16} />{socialImageUploading ? tr("admin.landing.uploading") : settings.socialShare.imageUrl ? tr("admin.socialShare.replaceImage") : tr("admin.socialShare.uploadImage")}
              <input type="file" accept="image/jpeg,image/png,image/webp" disabled={socialImageUploading} className="sr-only" onChange={(event) => { void uploadSocialImage(event.target.files?.[0]); event.currentTarget.value = "" }} />
            </label>
            <Button type="button" variant="outline" onClick={() => updateSettings((current) => ({ ...current, socialShare: { ...defaultLandingPageSettings.socialShare } }))}>{tr("admin.socialShare.resetDefaults")}</Button>
          </div>
        </div>
        <p className="text-xs leading-5 text-slate-500">{tr("admin.socialShare.imageGuidance")}</p>
      </Card>

      <Card className="space-y-4 p-5 sm:p-6">
        <div><h3 className="font-bold text-slate-950">{tr("admin.landing.copyTitle")}</h3><p className="mt-1 text-sm text-slate-500">{tr("admin.landing.copyHelp")}</p></div>
        <div className="space-y-4">
          {localizedLandingFields.map(({ key, labelKey, multiline }) => <fieldset key={key} className="grid gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-2">
            <legend className="px-1 text-xs font-semibold text-slate-600">{tr(labelKey)}</legend>
            <label className="text-sm font-medium text-slate-700">{tr("admin.landing.english")}
              {multiline ? <textarea maxLength={300} rows={2} className={inputClass} value={settings.localizedContent[key]?.en ?? ""} onChange={(event) => updateLocalizedContent(key, "en", event.target.value)} /> : <input maxLength={300} className={inputClass} value={settings.localizedContent[key]?.en ?? ""} onChange={(event) => updateLocalizedContent(key, "en", event.target.value)} />}
            </label>
            <label className="text-sm font-medium text-slate-700">{tr("admin.landing.bengali")}
              {multiline ? <textarea maxLength={300} rows={2} className={inputClass} value={settings.localizedContent[key]?.bn ?? ""} onChange={(event) => updateLocalizedContent(key, "bn", event.target.value)} /> : <input maxLength={300} className={inputClass} value={settings.localizedContent[key]?.bn ?? ""} onChange={(event) => updateLocalizedContent(key, "bn", event.target.value)} />}
            </label>
          </fieldset>)}
        </div>
      </Card>

      <Card className="space-y-5 p-5 sm:p-6">
        <div><h3 className="font-bold text-slate-950">{tr("admin.landing.logoTitle")}</h3><p className="mt-1 text-sm text-slate-500">{tr("admin.landing.logoHelp")}</p></div>
        <div className="flex flex-wrap items-center gap-4">
          {settings.logoUrl ? <Image src={settings.logoUrl} alt={tr("admin.landing.currentLogoAlt")} width={192} height={56} className="h-14 max-w-48 rounded-lg border border-slate-200 bg-white p-1 object-contain" /> : <div className="flex h-14 w-48 items-center justify-center rounded-lg border border-dashed border-slate-300 text-xs text-slate-500">{tr("admin.landing.defaultLogo")}</div>}
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-violet-300 bg-violet-50 px-4 py-3 text-sm font-semibold text-violet-900">
            <Upload aria-hidden="true" size={16} />{logoUploading ? tr("admin.landing.uploading") : settings.logoUrl ? tr("admin.landing.replaceLogo") : tr("admin.landing.uploadLogo")}
            <input type="file" accept="image/jpeg,image/png,image/webp" disabled={logoUploading} className="sr-only" onChange={(event) => { void uploadLogo(event.target.files?.[0]); event.currentTarget.value = "" }} />
          </label>
          {settings.logoUrl ? <Button type="button" variant="outline" onClick={() => updateSettings((current) => ({ ...current, logoUrl: "" }))}>{tr("admin.landing.removeLogo")}</Button> : null}
        </div>
      </Card>

      <Card className="space-y-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h3 className="font-bold text-slate-950">{tr("admin.landing.showcaseTitle")}</h3><p className="mt-1 max-w-3xl text-sm leading-6 text-slate-500">{tr("admin.landing.showcaseHelp")}</p></div>
          <Button type="button" variant="outline" onClick={createShowcaseItem}><Plus aria-hidden="true" className="mr-2 h-4 w-4" />{tr("admin.landing.addContent")}</Button>
        </div>
        <div className="rounded-2xl bg-[#07111f] p-3 sm:p-5">
          <div className="mb-3 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-white/10 p-3"><label className="text-xs font-semibold text-white/80">{tr("admin.landing.cardInterval", { number: 1 })}<input type="number" min={3} max={120} className={inputClass} value={settings.heroShowcase.leftIntervalSeconds} onChange={(event) => updateSettings((current) => ({ ...current, heroShowcase: { ...current.heroShowcase, leftIntervalSeconds: Number(event.target.value) } }))} /></label><label className="mt-2 flex items-center gap-2 text-xs text-white/80"><input type="checkbox" checked={settings.heroShowcase.leftAutoRotate} onChange={(event) => updateSettings((current) => ({ ...current, heroShowcase: { ...current.heroShowcase, leftAutoRotate: event.target.checked } }))} />{tr("admin.landing.autoRotate")}</label></div>
            <div className="rounded-xl border border-white/10 p-3"><label className="text-xs font-semibold text-white/80">{tr("admin.landing.cardInterval", { number: 2 })}<input type="number" min={3} max={120} className={inputClass} value={settings.heroShowcase.rightIntervalSeconds} onChange={(event) => updateSettings((current) => ({ ...current, heroShowcase: { ...current.heroShowcase, rightIntervalSeconds: Number(event.target.value) } }))} /></label><label className="mt-2 flex items-center gap-2 text-xs text-white/80"><input type="checkbox" checked={settings.heroShowcase.rightAutoRotate} onChange={(event) => updateSettings((current) => ({ ...current, heroShowcase: { ...current.heroShowcase, rightAutoRotate: event.target.checked } }))} />{tr("admin.landing.autoRotate")}</label></div>
          </div>
          <HeroShowcase showcase={settings.heroShowcase} preview />
        </div>
        <div className="grid gap-4 xl:grid-cols-2">
          {settings.heroShowcase.items.map((item, index) => <fieldset key={item.id} className="min-w-0 space-y-3 rounded-2xl border border-slate-200 p-4">
            <legend className="px-1 text-xs font-bold text-slate-600">{tr("admin.landing.showcaseItem", { number: index + 1, category: showcaseCategoryLabels[item.category] })}</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-slate-700">{tr("admin.landing.slideType")}<select className={inputClass} value={item.type} onChange={(event) => updateShowcaseItem(item.id, (current) => ({ ...current, type: event.target.value as HeroShowcaseItem["type"] }))}><option value="text">{tr("admin.landing.textSlide")}</option><option value="image">{tr("admin.landing.imageSlide")}</option></select></label>
              <label className="text-xs font-semibold text-slate-700">{tr("admin.landing.panel")}<select className={inputClass} value={item.panel} onChange={(event) => updateShowcaseItem(item.id, (current) => ({ ...current, panel: event.target.value as HeroShowcaseItem["panel"] }))}><option value="left">{tr("admin.landing.leftPanel")}</option><option value="right">{tr("admin.landing.rightPanel")}</option><option value="both">{tr("admin.landing.bothPanels")}</option></select></label>
              <label className="text-xs font-semibold text-slate-700">{tr("admin.landing.displayOrder")}<input type="number" min={0} max={1000} className={inputClass} value={item.order} onChange={(event) => updateShowcaseItem(item.id, (current) => ({ ...current, order: Number(event.target.value) }))} /></label>
              <label className="text-xs font-semibold text-slate-700">{tr("admin.landing.status")}<select className={inputClass} value={item.status} onChange={(event) => updateShowcaseItem(item.id, (current) => ({ ...current, status: event.target.value as HeroShowcaseItem["status"] }))}><option value="draft">{tr("admin.landing.draft")}</option><option value="published">{tr("admin.landing.published")}</option></select></label>
            </div>
            {item.type === "text" ? <>
            <label className="text-xs font-semibold text-slate-700">{tr("admin.landing.permanentCategory")}<select className={inputClass} value={item.category} onChange={(event) => updateShowcaseItem(item.id, (current) => ({ ...current, category: event.target.value as ShowcaseCategory }))}>{showcaseCategories.map((category) => <option key={category} value={category}>{showcaseCategoryLabels[category]}</option>)}</select></label>
            <div className="grid gap-3 sm:grid-cols-2">
              {(["en", "bn"] as const).map((language) => <div key={language} className="space-y-2 rounded-xl bg-slate-50 p-3">
                <p className="text-xs font-bold text-slate-700">{language === "en" ? "English" : "বাংলা"}</p>
                <label className="block text-xs font-medium text-slate-600">{tr("admin.landing.titleLabel")}<input maxLength={100} className={inputClass} value={item.title[language]} onChange={(event) => updateShowcaseItem(item.id, (current) => ({ ...current, title: { ...current.title, [language]: event.target.value } }))} /></label>
                <label className="block text-xs font-medium text-slate-600">{tr("admin.landing.descriptionLabel")}<textarea maxLength={240} rows={3} className={inputClass} value={item.description[language]} onChange={(event) => updateShowcaseItem(item.id, (current) => ({ ...current, description: { ...current.description, [language]: event.target.value } }))} /></label>
                <label className="block text-xs font-medium text-slate-600">{tr("admin.landing.buttonLabel")}<input maxLength={40} className={inputClass} value={item.actionLabel[language]} onChange={(event) => updateShowcaseItem(item.id, (current) => ({ ...current, actionLabel: { ...current.actionLabel, [language]: event.target.value } }))} /></label>
              </div>)}
            </div>
            </> : <div className="space-y-2"><p className="text-sm font-semibold text-slate-700">{tr("admin.landing.imageOnlyNote")}</p>{item.imageUrl ? <Image src={item.imageUrl} alt={tr("admin.landing.selectedImageAlt")} width={640} height={360} className="aspect-video w-full rounded-xl object-cover" /> : null}<label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-cyan-300 bg-cyan-50 px-4 py-3 text-sm font-semibold text-cyan-950"><Upload aria-hidden="true" size={16} />{showcaseUploadingId === item.id ? tr("admin.landing.uploading") : item.imageUrl ? tr("admin.landing.replaceImage") : tr("admin.landing.uploadImage")}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={Boolean(showcaseUploadingId)} className="sr-only" onChange={(event) => { void uploadShowcaseImage(item.id, event.target.files?.[0]); event.currentTarget.value = "" }} /></label></div>}
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-slate-700">{tr("admin.landing.publishFrom")}<input type="datetime-local" className={inputClass} value={toLocalDateTime(item.startsAt)} onChange={(event) => updateShowcaseItem(item.id, (current) => ({ ...current, startsAt: fromLocalDateTime(event.target.value) }))} /></label>
              <label className="text-xs font-semibold text-slate-700">{tr("admin.landing.unpublishAt")}<input type="datetime-local" className={inputClass} value={toLocalDateTime(item.endsAt)} onChange={(event) => updateShowcaseItem(item.id, (current) => ({ ...current, endsAt: fromLocalDateTime(event.target.value) }))} /></label>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
              <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700"><input type="checkbox" checked={item.enabled} onChange={(event) => updateShowcaseItem(item.id, (current) => ({ ...current, enabled: event.target.checked }))} className="h-4 w-4 accent-cyan-700" />{tr("admin.landing.enabled")}</label>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline" disabled={index === 0} onClick={() => moveShowcaseItem(index, -1)}><ArrowUp className="mr-1 h-3.5 w-3.5" />{tr("admin.landing.moveUp")}</Button>
                <Button type="button" size="sm" variant="outline" disabled={index === settings.heroShowcase.items.length - 1} onClick={() => moveShowcaseItem(index, 1)}><ArrowDown className="mr-1 h-3.5 w-3.5" />{tr("admin.landing.moveDown")}</Button>
                <Button type="button" size="sm" variant="outline" className="text-red-700" onClick={() => updateSettings((current) => ({ ...current, heroShowcase: { ...current.heroShowcase, items: current.heroShowcase.items.filter((entry) => entry.id !== item.id) } }))}><Trash2 className="mr-1 h-3.5 w-3.5" />{tr("admin.landing.removeItem")}</Button>
              </div>
            </div>
          </fieldset>)}
        </div>
        <p className="text-xs leading-5 text-slate-500">{tr("admin.landing.categoryPolicy")}</p>
      </Card>

      <Card className="space-y-5 p-5 sm:p-6">
        <div><h3 className="font-bold text-slate-950">{tr("admin.landing.colorsTitle")}</h3><p className="mt-1 text-sm text-slate-500">{tr("admin.landing.colorsHelp")}</p></div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {([
            ["primary", "admin.landing.primaryColor", "admin.landing.primaryColorHelp"],
            ["accent", "admin.landing.accentColor", "admin.landing.accentColorHelp"],
            ["background", "admin.landing.backgroundColor", "admin.landing.backgroundColorHelp"],
            ["surface", "admin.landing.cardColor", "admin.landing.cardColorHelp"],
            ["hero", "admin.landing.heroColor", "admin.landing.heroColorHelp"],
          ] as const).map(([key, labelKey, descriptionKey]) => (
            <label key={key} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 text-sm font-medium text-slate-700">
              <input type="color" aria-label={tr(labelKey)} value={settings.colors[key]} onChange={(event) => updateSettings((current) => ({ ...current, colors: { ...current.colors, [key]: event.target.value } }))} className="h-11 w-14 cursor-pointer rounded-lg border-0 bg-transparent p-0" />
              <span className="min-w-0"><span className="block">{tr(labelKey)}</span><span className="mt-0.5 block text-xs font-normal text-slate-500">{tr(descriptionKey)} · {settings.colors[key].toUpperCase()}</span></span>
            </label>
          ))}
        </div>
        <div className="flex flex-wrap gap-2 rounded-xl border border-slate-200 p-3" style={{ backgroundColor: settings.colors.background }}>
          <span className="rounded-full px-3 py-1.5 text-xs font-bold" style={{ backgroundColor: settings.colors.primary, color: readableTextColor(settings.colors.primary) }}>{tr("admin.landing.primaryPreview")}</span>
          <span className="rounded-full px-3 py-1.5 text-xs font-bold" style={{ backgroundColor: settings.colors.accent, color: readableTextColor(settings.colors.accent) }}>{tr("admin.landing.accentPreview")}</span>
          <span className="rounded-full border px-3 py-1.5 text-xs font-bold" style={{ backgroundColor: settings.colors.surface, borderColor: settings.colors.primary, color: readableTextColor(settings.colors.surface) }}>{tr("admin.landing.cardPreview")}</span>
        </div>
      </Card>

      <Card className="space-y-3 p-5 sm:p-6">
        <div><h3 className="font-bold text-slate-950">{tr("admin.landing.footerCreditTitle")}</h3><p className="mt-1 text-sm text-slate-500">{tr("admin.landing.footerCreditHelp")}</p></div>
        <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
          <input type="checkbox" checked={settings.footer.showDeveloperCredit} onChange={(event) => updateSettings((current) => ({ ...current, footer: { ...current.footer, showDeveloperCredit: event.target.checked } }))} className="h-4 w-4 accent-cyan-700" />
          {tr("admin.landing.showDeveloperCredit")}
        </label>
      </Card>

      <Card className="p-5 sm:p-6">
        <h3 className="font-bold text-slate-950">{tr("admin.landing.sectionsTitle")}</h3>
        <p className="mt-1 text-sm text-slate-500">{tr("admin.landing.sectionsHelp")}</p>
        <ol className="mt-4 space-y-2">
          {settings.sectionOrder.map((sectionId, index) => {
            const visible = settings.sectionVisibility[sectionId]
            return (
              <li key={sectionId} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 p-3">
                <span className="w-7 text-center text-xs font-bold text-slate-400">{String(index + 1).padStart(2, "0")}</span>
                <span className="min-w-0 flex-1 text-sm font-semibold text-slate-800">{sectionLabels[sectionId]}</span>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600">
                  <input
                    type="checkbox"
                    checked={visible}
                    onChange={(event) => updateSettings((current) => ({
                      ...current,
                      sectionVisibility: { ...current.sectionVisibility, [sectionId]: event.target.checked },
                    }))}
                    className="h-4 w-4 accent-cyan-700"
                  />
                  {visible ? <Eye aria-hidden="true" size={15} /> : <EyeOff aria-hidden="true" size={15} />}
                  {visible ? tr("admin.landing.visible") : tr("admin.landing.hidden")}
                </label>
                <div className="flex gap-1">
                  <button type="button" aria-label={tr("admin.landing.moveSectionUp", { section: sectionLabels[sectionId] })} disabled={index === 0} onClick={() => moveSection(sectionId, -1)} className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"><ArrowUp aria-hidden="true" size={15} /></button>
                  <button type="button" aria-label={tr("admin.landing.moveSectionDown", { section: sectionLabels[sectionId] })} disabled={index === settings.sectionOrder.length - 1} onClick={() => moveSection(sectionId, 1)} className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"><ArrowDown aria-hidden="true" size={15} /></button>
                </div>
              </li>
            )
          })}
        </ol>
      </Card>

      <Card className="space-y-5 p-5 sm:p-6">
        <div><h3 className="font-bold text-slate-950">{tr("admin.landing.heroTitle")}</h3><p className="mt-1 text-sm text-slate-500">{tr("admin.landing.heroHelp")}</p></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700">{tr("admin.landing.eyebrow")}<input maxLength={100} required className={inputClass} value={settings.hero.eyebrow} onChange={(event) => updateSettings((current) => ({ ...current, hero: { ...current.hero, eyebrow: event.target.value } }))} /></label>
          <label className="block text-sm font-medium text-slate-700">{tr("admin.landing.headline1")}<input maxLength={120} required className={inputClass} value={settings.hero.headline} onChange={(event) => updateSettings((current) => ({ ...current, hero: { ...current.hero, headline: event.target.value } }))} /></label>
          <label className="block text-sm font-medium text-slate-700">{tr("admin.landing.headline2")} — accent<input maxLength={80} required className={inputClass} value={settings.hero.accent} onChange={(event) => updateSettings((current) => ({ ...current, hero: { ...current.hero, accent: event.target.value } }))} /></label>
          <label className="block text-sm font-medium text-slate-700">{tr("admin.landing.headline3")}<input maxLength={100} required className={inputClass} value={settings.hero.headlineEnd} onChange={(event) => updateSettings((current) => ({ ...current, hero: { ...current.hero, headlineEnd: event.target.value } }))} /></label>
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">{tr("admin.landing.descriptionLabel")}<textarea maxLength={300} required rows={3} className={inputClass} value={settings.hero.description} onChange={(event) => updateSettings((current) => ({ ...current, hero: { ...current.hero, description: event.target.value } }))} /></label>
          <label className="block text-sm font-medium text-slate-700">{tr("admin.landing.primaryButton")}<input maxLength={50} required className={inputClass} value={settings.hero.primaryLabel} onChange={(event) => updateSettings((current) => ({ ...current, hero: { ...current.hero, primaryLabel: event.target.value } }))} /></label>
          <label className="block text-sm font-medium text-slate-700">{tr("admin.landing.secondaryButton")}<input maxLength={50} required className={inputClass} value={settings.hero.secondaryLabel} onChange={(event) => updateSettings((current) => ({ ...current, hero: { ...current.hero, secondaryLabel: event.target.value } }))} /></label>
          <label className="block text-sm font-medium text-slate-700">{tr("admin.landing.youtubeButton")}<input maxLength={50} required className={inputClass} value={settings.hero.youtubeLabel} onChange={(event) => updateSettings((current) => ({ ...current, hero: { ...current.hero, youtubeLabel: event.target.value } }))} /></label>
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">{tr("admin.landing.youtubeUrl")}<input type="url" maxLength={500} required className={inputClass} value={settings.hero.youtubeUrl} onChange={(event) => updateSettings((current) => ({ ...current, hero: { ...current.hero, youtubeUrl: event.target.value } }))} placeholder="https://www.youtube.com/@yourchannel" /><span className="mt-1 block text-xs font-normal text-slate-500">{tr("admin.landing.youtubeHelp")}</span></label>
        </div>
      </Card>

      <Card className="space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 font-bold text-slate-950"><Youtube aria-hidden="true" className="h-5 w-5 text-red-600" />{tr("admin.youtube.title")}</h3>
            <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-500">{tr("admin.youtube.help")}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={() => void syncYoutubeNow()} disabled={syncingYoutube || !settings.youtubeCommunity.channels.some((channel) => channel.enabled)}>
              <RefreshCw aria-hidden="true" className={`mr-2 h-4 w-4 ${syncingYoutube ? "animate-spin" : ""}`} />{syncingYoutube ? tr("admin.youtube.syncing") : tr("admin.youtube.syncNow")}
            </Button>
            <Button type="button" variant="outline" onClick={addYoutubeChannel} disabled={settings.youtubeCommunity.channels.length >= 12}>
              <Plus aria-hidden="true" className="mr-2 h-4 w-4" />{tr("admin.youtube.addChannel")}
            </Button>
          </div>
        </div>
        <label className="flex min-h-11 items-center gap-3 text-sm font-semibold text-slate-800">
          <input type="checkbox" checked={settings.youtubeCommunity.enabled} onChange={(event) => updateYoutubeCommunity((current) => ({ ...current, enabled: event.target.checked }))} className="h-4 w-4 accent-red-600" />
          {tr("admin.youtube.sectionEnabled")}
        </label>
        <div className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-900 sm:grid-cols-2">
          <p className="text-sm text-slate-700 dark:text-slate-200">{tr("admin.youtube.currentEnrollmentCount")}: <strong className="tabular-nums">{youtubeSummary?.studentCount ?? "—"}</strong></p>
          <p className="text-sm text-slate-700 dark:text-slate-200">{tr("admin.youtube.currentCourseCount")}: <strong className="tabular-nums">{youtubeSummary?.courseCount ?? "—"}</strong></p>
        </div>
        <div className="grid gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700 sm:grid-cols-2">
          <label className="text-sm font-medium text-slate-700 dark:text-slate-200">{tr("admin.youtube.historicalReach")}
            <input type="number" min={0} max={100000000} step={1} className={inputClass} value={settings.youtubeCommunity.historicalStudentReach ?? ""} onChange={(event) => updateYoutubeCommunity((current) => ({ ...current, historicalStudentReach: event.target.value === "" ? null : Number(event.target.value), historicalStudentReachVerifiedAt: event.target.value === "" ? null : current.historicalStudentReachVerifiedAt }))} />
          </label>
          <p className="self-center text-xs leading-5 text-slate-500 dark:text-slate-400">{tr("admin.youtube.historicalReachHelp")}</p>
          {settings.youtubeCommunity.historicalStudentReach !== null ? <label className="flex min-h-11 items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200 sm:col-span-2">
            <input type="checkbox" checked={Boolean(settings.youtubeCommunity.historicalStudentReachVerifiedAt)} onChange={(event) => updateYoutubeCommunity((current) => ({ ...current, historicalStudentReachVerifiedAt: event.target.checked ? new Date().toISOString() : null }))} className="h-4 w-4 accent-amber-600" />
            {tr("admin.youtube.historicalReachVerified")}
          </label> : null}
          {settings.youtubeCommunity.historicalStudentReach !== null ? <p className="text-sm font-semibold text-slate-700 dark:text-slate-200 sm:col-span-2">{tr("admin.youtube.historicalReachAdmin")}: <span className="tabular-nums">{settings.youtubeCommunity.historicalStudentReach.toLocaleString(language === "bn" ? "bn-BD" : "en-BD")}</span></p> : null}
        </div>
        <fieldset className="grid gap-2 sm:grid-cols-2">
          {(["students", "subscribers", "courses", "videos"] as const).map((key) => {
            const labelKey = ({ students: "admin.youtube.showStudents", subscribers: "admin.youtube.showSubscribers", courses: "admin.youtube.showCourses", videos: "admin.youtube.showVideos" })[key]
            return <label key={key} className="flex min-h-11 items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
              <input type="checkbox" checked={settings.youtubeCommunity.statisticsVisibility[key]} onChange={(event) => updateYoutubeCommunity((current) => ({ ...current, statisticsVisibility: { ...current.statisticsVisibility, [key]: event.target.checked } }))} className="h-4 w-4 accent-amber-600" />
              {tr(labelKey)}
            </label>
          })}
        </fieldset>
        {settings.youtubeCommunity.channels.length === 0 ? <p className="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-600">{tr("admin.youtube.noChannels")}</p> : null}
        <div className="space-y-3">
          {settings.youtubeCommunity.channels.map((channel, index) => <fieldset key={channel.id} className="grid gap-3 rounded-xl border border-slate-200 p-4 sm:grid-cols-[minmax(0,1fr)_auto]">
            <legend className="px-1 text-xs font-bold text-slate-600">{tr("admin.youtube.channelNumber", { number: index + 1 })}</legend>
            <div className="flex gap-2 sm:col-span-2">
              <Button type="button" variant="outline" aria-label={tr("admin.youtube.channelMoveUp")} title={tr("admin.youtube.channelMoveUp")} onClick={() => moveYoutubeChannel(channel.id, -1)} disabled={index === 0}><ArrowUp aria-hidden="true" className="h-4 w-4" /></Button>
              <Button type="button" variant="outline" aria-label={tr("admin.youtube.channelMoveDown")} title={tr("admin.youtube.channelMoveDown")} onClick={() => moveYoutubeChannel(channel.id, 1)} disabled={index === settings.youtubeCommunity.channels.length - 1}><ArrowDown aria-hidden="true" className="h-4 w-4" /></Button>
            </div>
            <div className="grid min-w-0 gap-3 sm:grid-cols-2">
              <label className="text-sm font-medium text-slate-700 sm:col-span-2">{tr("admin.youtube.channelUrl")}
                <input type="url" required maxLength={300} className={inputClass} value={channel.url} onChange={(event) => updateYoutubeChannel(channel.id, (item) => ({ ...item, url: event.target.value, channelId: null, videos: [], avatarUrl: null, subscriberCount: null, videoCount: null, lastSyncedAt: null, statsSyncedAt: null, videosSyncedAt: null, lastSyncStatus: null, lastSyncError: null, lastSyncAttemptAt: null }))} placeholder="https://www.youtube.com/@channelname" />
              </label>
              <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
                <input type="checkbox" checked={channel.enabled} onChange={(event) => updateYoutubeChannel(channel.id, (item) => ({ ...item, enabled: event.target.checked }))} className="h-4 w-4 accent-red-600" />{tr("admin.youtube.enabled")}
              </label>
              <div className="space-y-1 self-center text-xs text-slate-500">
                <p>{channel.name || tr("admin.youtube.notSynced")}</p>
                <p>{tr(channel.lastSyncStatus === "success" ? "admin.youtube.syncStatusSuccess" : channel.lastSyncStatus === "partial" ? "admin.youtube.syncStatusPartial" : channel.lastSyncStatus === "error" ? "admin.youtube.syncStatusError" : "admin.youtube.syncStatusNever")}</p>
                <p>{tr("admin.youtube.lastSynced", { date: channel.lastSyncedAt ? new Intl.DateTimeFormat(language === "bn" ? "bn-BD" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" }).format(new Date(channel.lastSyncedAt)) : tr("admin.youtube.notSynced") })}</p>
                <p>{tr("admin.youtube.nextSync", { date: nextYoutubeSyncDate(channel, language, tr) })}</p>
              </div>
            </div>
            <Button type="button" variant="outline" className="min-h-11 self-end text-red-700" onClick={() => updateSettings((current) => ({ ...current, youtubeCommunity: { ...current.youtubeCommunity, channels: current.youtubeCommunity.channels.filter((item) => item.id !== channel.id) } }))}>
              <Trash2 aria-hidden="true" className="mr-2 h-4 w-4" />{tr("admin.youtube.removeChannel")}
            </Button>
          </fieldset>)}
        </div>
        <p className="text-xs leading-5 text-slate-500">{tr("admin.youtube.apiKeyNote")}</p>
      </Card>

      <Card className="space-y-4 p-5 sm:p-6">
        <div><h3 className="font-bold text-slate-950">{tr("admin.landing.supportTitle")}</h3><p className="mt-1 text-sm text-slate-500">{tr("admin.landing.supportHelp")}</p></div>
        <label className="block text-sm font-medium text-slate-700">{tr("admin.landing.whatsappLink")}<input type="url" maxLength={500} className={inputClass} value={settings.support.whatsappUrl} onChange={(event) => updateSettings((current) => ({ ...current, support: { ...current.support, whatsappUrl: event.target.value } }))} placeholder="https://wa.me/8801XXXXXXXXX" /><span className="mt-1 block text-xs font-normal text-slate-500">Use an HTTPS link from wa.me or WhatsApp’s official chat links. The floating support button appears across the site after you save.</span></label>
      </Card>

      <Card className="space-y-5 p-5 sm:p-6">
        <div><h3 className="font-bold text-slate-950">{tr("admin.landing.groupPickerTitle")}</h3><p className="mt-1 text-sm text-slate-500">{tr("admin.landing.groupPickerHelp")}</p></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700">{tr("admin.landing.heading")}<input maxLength={120} required className={inputClass} value={settings.hero.studentLevelSelector.title} onChange={(event) => updateSettings((current) => ({ ...current, hero: { ...current.hero, studentLevelSelector: { ...current.hero.studentLevelSelector, title: event.target.value } } }))} /></label>
          <label className="block text-sm font-medium text-slate-700">{tr("admin.landing.dropdownPlaceholder")}<input maxLength={80} required className={inputClass} value={settings.hero.studentLevelSelector.placeholder} onChange={(event) => updateSettings((current) => ({ ...current, hero: { ...current.hero, studentLevelSelector: { ...current.hero.studentLevelSelector, placeholder: event.target.value } } }))} /></label>
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">{tr("admin.landing.descriptionLabel")}<textarea maxLength={300} required rows={2} className={inputClass} value={settings.hero.studentLevelSelector.description} onChange={(event) => updateSettings((current) => ({ ...current, hero: { ...current.hero, studentLevelSelector: { ...current.hero.studentLevelSelector, description: event.target.value } } }))} /></label>
          <label className="block text-sm font-medium text-slate-700">{tr("admin.landing.buttonLabel")}<input maxLength={50} required className={inputClass} value={settings.hero.studentLevelSelector.buttonLabel} onChange={(event) => updateSettings((current) => ({ ...current, hero: { ...current.hero, studentLevelSelector: { ...current.hero.studentLevelSelector, buttonLabel: event.target.value } } }))} /></label>
          <label className="block text-sm font-medium text-slate-700">{tr("admin.landing.screenReaderLabel")}<input maxLength={120} required className={inputClass} value={settings.hero.studentLevelSelector.fieldLabel} onChange={(event) => updateSettings((current) => ({ ...current, hero: { ...current.hero, studentLevelSelector: { ...current.hero.studentLevelSelector, fieldLabel: event.target.value } } }))} /></label>
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">{tr("admin.landing.noteBelow")}<textarea maxLength={300} required rows={2} className={inputClass} value={settings.hero.studentLevelSelector.note} onChange={(event) => updateSettings((current) => ({ ...current, hero: { ...current.hero, studentLevelSelector: { ...current.hero.studentLevelSelector, note: event.target.value } } }))} /></label>
        </div>
      </Card>

      <Card className="space-y-5 p-5 sm:p-6">
        <div><h3 className="font-bold text-slate-950">{tr("admin.landing.highlightsTitle")}</h3><p className="mt-1 text-sm text-slate-500">{tr("admin.landing.highlightsHelp")}</p></div>
        <div className="grid gap-4 lg:grid-cols-3">
          {settings.highlights.map((item, index) => (
            <fieldset key={index} className="space-y-3 rounded-xl border border-slate-200 p-4">
              <legend className="px-1 text-xs font-bold uppercase tracking-wide text-slate-500">{tr("admin.landing.highlightItem", { number: index + 1 })}</legend>
              <label className="block text-sm font-medium text-slate-700">{tr("admin.landing.titleLabel")}<input maxLength={120} required className={inputClass} value={item.title} onChange={(event) => updateSettings((current) => ({ ...current, highlights: current.highlights.map((entry, itemIndex) => itemIndex === index ? { ...entry, title: event.target.value } : entry) }))} /></label>
              <label className="block text-sm font-medium text-slate-700">{tr("admin.landing.descriptionLabel")}<input maxLength={300} required className={inputClass} value={item.description} onChange={(event) => updateSettings((current) => ({ ...current, highlights: current.highlights.map((entry, itemIndex) => itemIndex === index ? { ...entry, description: event.target.value } : entry) }))} /></label>
            </fieldset>
          ))}
        </div>
      </Card>

      <Card className="space-y-4 p-5 sm:p-6">
        <div><h3 className="font-bold text-slate-950">{tr("admin.landing.categoriesTitle")}</h3><p className="mt-1 text-sm text-slate-500">{tr("admin.landing.categoriesHelp")}</p></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700">{tr("admin.landing.eyebrow")}<input maxLength={100} required className={inputClass} value={settings.categories.eyebrow} onChange={(event) => updateSettings((current) => ({ ...current, categories: { ...current.categories, eyebrow: event.target.value } }))} /></label>
          <label className="block text-sm font-medium text-slate-700">{tr("admin.landing.heading")}<input maxLength={120} required className={inputClass} value={settings.categories.title} onChange={(event) => updateSettings((current) => ({ ...current, categories: { ...current.categories, title: event.target.value } }))} /></label>
        </div>
      </Card>

      <Card className="space-y-4 p-5 sm:p-6">
        <div>
          <h3 className="font-bold text-slate-950">{tr("admin.landing.homeCoursesTitle")}</h3>
          <p className="mt-1 text-sm leading-6 text-slate-500">{tr("admin.landing.homeCoursesHelp")}</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700">{tr("admin.landing.eyebrow")}<input maxLength={100} required className={inputClass} value={settings.courses.eyebrow} onChange={(event) => updateSettings((current) => ({ ...current, courses: { ...current.courses, eyebrow: event.target.value } }))} /></label>
          <label className="block text-sm font-medium text-slate-700">{tr("admin.landing.heading")}<input maxLength={120} required className={inputClass} value={settings.courses.title} onChange={(event) => updateSettings((current) => ({ ...current, courses: { ...current.courses, title: event.target.value } }))} /></label>
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">{tr("admin.landing.descriptionLabel")}<textarea maxLength={300} required rows={2} className={inputClass} value={settings.courses.description} onChange={(event) => updateSettings((current) => ({ ...current, courses: { ...current.courses, description: event.target.value } }))} /></label>
        </div>
        <div className="rounded-xl border border-cyan-100 bg-cyan-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-semibold text-cyan-950">
              {settings.featuredCourseIds.length
                ? tr("admin.landing.selectedCourses", { count: settings.featuredCourseIds.length })
                : tr("admin.landing.automaticCourses")}
            </p>
            {settings.featuredCourseIds.length ? (
              <Button type="button" variant="outline" onClick={() => updateSettings((current) => ({ ...current, featuredCourseIds: [] }))}>
                {tr("admin.landing.usePopularCourses")}
              </Button>
            ) : null}
          </div>
          <p className="mt-1 text-xs leading-5 text-cyan-900">{tr("admin.landing.selectedCoursesHelp")}</p>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          {studentLevels.map((studentLevel) => (
            <fieldset key={studentLevel} className="space-y-2 rounded-xl border border-slate-200 p-4">
              <legend className="px-1 text-sm font-bold text-slate-800">{studentLevel}</legend>
              {courses.filter((course) => course.studentLevel === studentLevel).map((course) => {
                const checked = settings.featuredCourseIds.includes(course.id)
                const scheduled = Boolean(course.publishAt && new Date(course.publishAt).getTime() > Date.now())
                const available = course.published !== false && !scheduled
                return (
                  <label
                    key={course.id}
                    draggable={available}
                    onDragStart={(event) => available && startCourseDrag(event, course.id)}
                    onDragEnd={() => setDraggedCourseId(null)}
                    className={`flex items-start gap-3 rounded-lg border p-3 text-sm ${available ? "border-slate-100 bg-white" : "border-slate-100 bg-slate-50 text-slate-500"}`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!available && !checked}
                      onChange={(event) => toggleFeaturedCourse(course.id, event.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-cyan-700"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{course.title}</span>
                      <span className="mt-0.5 block text-xs text-slate-500">{course.published === false ? tr("admin.landing.draftCourse") : scheduled ? tr("admin.landing.scheduledCourse") : tr("admin.landing.enrolledCount", { count: (enrollmentCounts.get(course.id) ?? 0).toLocaleString() })}</span>
                    </span>
                  </label>
                )
              })}
            </fieldset>
          ))}
        </div>
        {selectedCourses.length ? (
          <ol
            className="space-y-2 rounded-xl"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => dropCourse(event)}
          >
            {selectedCourses.map((course, index) => (
              <li
                key={course.id}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => dropCourse(event, course.id)}
                className={`flex items-center gap-3 rounded-xl border p-3 ${draggedCourseId === course.id ? "border-cyan-400 bg-cyan-50 opacity-60" : "border-slate-200"}`}
              >
                <span className="w-7 shrink-0 rounded-md bg-slate-100 py-1 text-center text-xs font-bold text-slate-600">{index + 1}</span>
                <span
                  draggable
                  onDragStart={(event) => startCourseDrag(event, course.id)}
                  onDragEnd={() => setDraggedCourseId(null)}
                  title={tr("admin.landing.dragToReorder")}
                  aria-hidden="true"
                  className="shrink-0 cursor-grab text-slate-400 active:cursor-grabbing"
                >
                  <GripVertical aria-hidden="true" className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1"><strong className="block truncate text-sm text-slate-800">{course.title}</strong><small className="text-xs text-slate-500">{course.studentLevel}</small></span>
                <button type="button" aria-label={tr("admin.landing.moveCourseUp", { course: course.title })} disabled={index === 0} onClick={() => moveFeaturedCourse(course.id, -1)} className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"><ArrowUp aria-hidden="true" size={15} /></button>
                <button type="button" aria-label={tr("admin.landing.moveCourseDown", { course: course.title })} disabled={index === selectedCourses.length - 1} onClick={() => moveFeaturedCourse(course.id, 1)} className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"><ArrowDown aria-hidden="true" size={15} /></button>
              </li>
            ))}
          </ol>
        ) : (
          <div
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => dropCourse(event)}
            className="rounded-xl border border-dashed border-cyan-300 bg-cyan-50/50 p-5 text-center text-sm text-cyan-900"
          >
            {tr("admin.landing.selectOrDragCourse")}
          </div>
        )}
      </Card>

      <Card className="space-y-5 p-5 sm:p-6">
        <div><h3 className="font-bold text-slate-950">{tr("admin.landing.benefitsTitle")}</h3><p className="mt-1 text-sm text-slate-500">{tr("admin.landing.benefitsHelp")}</p></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700">{tr("admin.landing.eyebrow")}<input maxLength={100} required className={inputClass} value={settings.benefits.eyebrow} onChange={(event) => updateSettings((current) => ({ ...current, benefits: { ...current.benefits, eyebrow: event.target.value } }))} /></label>
          <label className="block text-sm font-medium text-slate-700">{tr("admin.landing.heading")}<input maxLength={120} required className={inputClass} value={settings.benefits.title} onChange={(event) => updateSettings((current) => ({ ...current, benefits: { ...current.benefits, title: event.target.value } }))} /></label>
          <label className="block text-sm font-medium text-slate-700">{tr("admin.landing.highlightedHeading")}<input maxLength={120} required className={inputClass} value={settings.benefits.accent} onChange={(event) => updateSettings((current) => ({ ...current, benefits: { ...current.benefits, accent: event.target.value } }))} /></label>
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">{tr("admin.landing.descriptionLabel")}<textarea maxLength={300} required rows={2} className={inputClass} value={settings.benefits.description} onChange={(event) => updateSettings((current) => ({ ...current, benefits: { ...current.benefits, description: event.target.value } }))} /></label>
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          {settings.benefits.items.map((item, index) => (
            <fieldset key={index} className="space-y-3 rounded-xl border border-slate-200 p-4">
              <legend className="px-1 text-xs font-bold uppercase tracking-wide text-slate-500">{tr("admin.landing.benefitItem", { number: index + 1 })}</legend>
              <label className="block text-sm font-medium text-slate-700">{tr("admin.landing.titleLabel")}<input maxLength={120} required className={inputClass} value={item.title} onChange={(event) => updateBenefit(index, "title", event.target.value)} /></label>
              <label className="block text-sm font-medium text-slate-700">{tr("admin.landing.descriptionLabel")}<textarea maxLength={300} required rows={3} className={inputClass} value={item.description} onChange={(event) => updateBenefit(index, "description", event.target.value)} /></label>
            </fieldset>
          ))}
        </div>
      </Card>

      <Card className="space-y-4 p-5 sm:p-6">
        <div><h3 className="font-bold text-slate-950">{tr("admin.landing.closingTitle")}</h3><p className="mt-1 text-sm text-slate-500">{tr("admin.landing.closingHelp")}</p></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700">{tr("admin.landing.eyebrow")}<input maxLength={100} required className={inputClass} value={settings.closing.eyebrow} onChange={(event) => updateSettings((current) => ({ ...current, closing: { ...current.closing, eyebrow: event.target.value } }))} /></label>
          <label className="block text-sm font-medium text-slate-700">{tr("admin.landing.buttonLabel")}<input maxLength={50} required className={inputClass} value={settings.closing.buttonLabel} onChange={(event) => updateSettings((current) => ({ ...current, closing: { ...current.closing, buttonLabel: event.target.value } }))} /></label>
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">{tr("admin.landing.heading")}<input maxLength={160} required className={inputClass} value={settings.closing.title} onChange={(event) => updateSettings((current) => ({ ...current, closing: { ...current.closing, title: event.target.value } }))} /></label>
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">{tr("admin.landing.descriptionLabel")}<textarea maxLength={300} required rows={2} className={inputClass} value={settings.closing.description} onChange={(event) => updateSettings((current) => ({ ...current, closing: { ...current.closing, description: event.target.value } }))} /></label>
        </div>
      </Card>

      <div className="sticky bottom-4 z-20 flex justify-end">
        <Button type="submit" disabled={saving} className="rounded-full bg-slate-950 px-6 text-white shadow-lg hover:bg-cyan-800">
          {saving ? <LoaderCircle aria-hidden="true" className="mr-2 h-4 w-4 animate-spin" /> : <Save aria-hidden="true" className="mr-2 h-4 w-4" />}
          {saving ? tr("admin.landing.saving") : tr("admin.landing.saveAndPublish")}
        </Button>
      </div>
    </form>
  )
}
