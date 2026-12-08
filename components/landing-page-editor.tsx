"use client"

import Link from "next/link"
import Image from "next/image"
import { FormEvent, useEffect, useState, type DragEvent as ReactDragEvent } from "react"
import { useRouter } from "next/navigation"
import { ArrowDown, ArrowUp, Eye, EyeOff, GripVertical, LoaderCircle, Plus, Save, Trash2, Upload } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { sortStudentLevels } from "@/lib/course-audience"
import type { ManagedCourse } from "@/lib/course-store"
import { readableTextColor, showcaseCategories, type HeroShowcaseItem, type LandingPageSettings, type LandingSectionId, type ShowcaseCategory } from "@/lib/landing-page"
import { HeroShowcase } from "@/components/hero-showcase"

type CourseEnrollment = { courseId: string }

const sectionLabels: Record<LandingSectionId, string> = {
  hero: "Hero banner",
  highlights: "Learning highlights",
  categories: "Course categories",
  courses: "Featured courses",
  benefits: "Learning benefits",
  closing: "Closing call to action",
}

const inputClass = "mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
const localizedLandingFields: { key: string; label: string; multiline?: boolean }[] = [
  { key: "hero.eyebrow", label: "Hero eyebrow" },
  { key: "hero.headline", label: "Hero headline 1" },
  { key: "hero.accent", label: "Hero headline 2" },
  { key: "hero.headlineEnd", label: "Hero headline 3" },
  { key: "hero.description", label: "Hero description", multiline: true },
  { key: "hero.primaryLabel", label: "Primary button" },
  { key: "hero.secondaryLabel", label: "Secondary button" },
  { key: "hero.studentLevelSelector.title", label: "Class picker heading" },
  { key: "hero.studentLevelSelector.description", label: "Class picker description", multiline: true },
  { key: "categories.eyebrow", label: "Categories eyebrow" },
  { key: "categories.title", label: "Categories heading" },
  { key: "courses.eyebrow", label: "Courses eyebrow" },
  { key: "courses.title", label: "Courses heading" },
  { key: "courses.description", label: "Courses description", multiline: true },
  { key: "benefits.eyebrow", label: "Benefits eyebrow" },
  { key: "benefits.title", label: "Benefits heading" },
  { key: "benefits.description", label: "Benefits description", multiline: true },
  { key: "closing.title", label: "Closing heading" },
  { key: "closing.description", label: "Closing description", multiline: true },
  { key: "closing.buttonLabel", label: "Closing button" },
] as const
const showcaseCategoryLabels: Record<ShowcaseCategory, string> = {
  "course-highlight": "Course Highlights",
  "upcoming-class": "Upcoming Classes",
  "learning-benefit": "Learning Benefits",
  "important-update": "Important Updates",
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

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init)
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || "The request could not be completed.")
  return result as T
}

export function LandingPageEditor({ courses, enrollments }: { courses: ManagedCourse[]; enrollments: CourseEnrollment[] }) {
  const router = useRouter()
  const [settings, setSettings] = useState<LandingPageSettings | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [logoUploading, setLogoUploading] = useState(false)
  const [showcaseUploadingId, setShowcaseUploadingId] = useState("")
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [draggedCourseId, setDraggedCourseId] = useState<string | null>(null)

  useEffect(() => {
    request<LandingPageSettings>("/api/admin/landing")
      .then(setSettings)
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Unable to load landing page settings."))
      .finally(() => setLoading(false))
  }, [])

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
      if (!response.ok) throw new Error(result.error || "Logo upload failed.")
      setSettings((current) => current ? { ...current, logoUrl: result.url } : current)
      setNotice("Logo uploaded. Save and publish to show it on the site.")
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Logo upload failed.")
    } finally {
      setLogoUploading(false)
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
      setNotice("Showcase image uploaded. Save and publish to display it.")
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Showcase image upload failed.")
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
      setNotice("Landing page saved and published.")
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save landing page settings.")
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <div className="flex items-center justify-center py-20 text-slate-500"><LoaderCircle className="mr-2 h-5 w-5 animate-spin" />Loading landing page editor...</div>
  }

  if (!settings) {
    return <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error || "Landing page settings could not be loaded."}</div>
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
            <h2 className="text-xl font-bold text-slate-950">Landing page editor</h2>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">Edit the homepage copy, control which sections appear, and change their order. Course information remains connected to the course catalog.</p>
          </div>
          <Link href="/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-cyan-300 hover:text-cyan-900">
            <Eye aria-hidden="true" size={16} /> Preview page
          </Link>
        </div>
      </Card>

      {error ? <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : null}
      {notice ? <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{notice}</div> : null}

      <Card className="space-y-4 p-5 sm:p-6">
        <div><h3 className="font-bold text-slate-950">Bilingual landing page copy</h3><p className="mt-1 text-sm text-slate-500">Add English and Bengali versions for public landing page text. Empty translations fall back to the existing copy.</p></div>
        <div className="space-y-4">
          {localizedLandingFields.map(({ key, label, multiline }) => <fieldset key={key} className="grid gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-2">
            <legend className="px-1 text-xs font-semibold text-slate-600">{label}</legend>
            <label className="text-sm font-medium text-slate-700">English
              {multiline ? <textarea maxLength={300} rows={2} className={inputClass} value={settings.localizedContent[key]?.en ?? ""} onChange={(event) => updateLocalizedContent(key, "en", event.target.value)} /> : <input maxLength={300} className={inputClass} value={settings.localizedContent[key]?.en ?? ""} onChange={(event) => updateLocalizedContent(key, "en", event.target.value)} />}
            </label>
            <label className="text-sm font-medium text-slate-700">বাংলা
              {multiline ? <textarea maxLength={300} rows={2} className={inputClass} value={settings.localizedContent[key]?.bn ?? ""} onChange={(event) => updateLocalizedContent(key, "bn", event.target.value)} /> : <input maxLength={300} className={inputClass} value={settings.localizedContent[key]?.bn ?? ""} onChange={(event) => updateLocalizedContent(key, "bn", event.target.value)} />}
            </label>
          </fieldset>)}
        </div>
      </Card>

      <Card className="space-y-5 p-5 sm:p-6">
        <div><h3 className="font-bold text-slate-950">Site logo</h3><p className="mt-1 text-sm text-slate-500">Upload a logo shown in the site header and footer. JPG, PNG, or WebP up to 5 MB.</p></div>
        <div className="flex flex-wrap items-center gap-4">
          {settings.logoUrl ? <Image src={settings.logoUrl} alt="Current site logo" width={192} height={56} className="h-14 max-w-48 rounded-lg border border-slate-200 bg-white p-1 object-contain" /> : <div className="flex h-14 w-48 items-center justify-center rounded-lg border border-dashed border-slate-300 text-xs text-slate-500">Default site logo</div>}
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-violet-300 bg-violet-50 px-4 py-3 text-sm font-semibold text-violet-900">
            <Upload aria-hidden="true" size={16} />{logoUploading ? "Uploading..." : settings.logoUrl ? "Replace logo" : "Upload logo"}
            <input type="file" accept="image/jpeg,image/png,image/webp" disabled={logoUploading} className="sr-only" onChange={(event) => { void uploadLogo(event.target.files?.[0]); event.currentTarget.value = "" }} />
          </label>
          {settings.logoUrl ? <Button type="button" variant="outline" onClick={() => updateSettings((current) => ({ ...current, logoUrl: "" }))}>Remove logo</Button> : null}
        </div>
      </Card>

      <Card className="space-y-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h3 className="font-bold text-slate-950">Hero showcase · two-panel preview</h3><p className="mt-1 max-w-3xl text-sm leading-6 text-slate-500">Manage rotating content for the two hero panels. The four categories below are permanent. Both panels rotate independently; content marked for both is kept out of simultaneous duplicates when other items are available.</p></div>
          <Button type="button" variant="outline" onClick={createShowcaseItem}><Plus aria-hidden="true" className="mr-2 h-4 w-4" />Add content</Button>
        </div>
        <div className="rounded-2xl bg-[#07111f] p-3 sm:p-5">
          <div className="mb-3 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-white/10 p-3"><label className="text-xs font-semibold text-white/80">Card 1 interval (seconds)<input type="number" min={3} max={120} className={inputClass} value={settings.heroShowcase.leftIntervalSeconds} onChange={(event) => updateSettings((current) => ({ ...current, heroShowcase: { ...current.heroShowcase, leftIntervalSeconds: Number(event.target.value) } }))} /></label><label className="mt-2 flex items-center gap-2 text-xs text-white/80"><input type="checkbox" checked={settings.heroShowcase.leftAutoRotate} onChange={(event) => updateSettings((current) => ({ ...current, heroShowcase: { ...current.heroShowcase, leftAutoRotate: event.target.checked } }))} />Enable automatic rotation</label></div>
            <div className="rounded-xl border border-white/10 p-3"><label className="text-xs font-semibold text-white/80">Card 2 interval (seconds)<input type="number" min={3} max={120} className={inputClass} value={settings.heroShowcase.rightIntervalSeconds} onChange={(event) => updateSettings((current) => ({ ...current, heroShowcase: { ...current.heroShowcase, rightIntervalSeconds: Number(event.target.value) } }))} /></label><label className="mt-2 flex items-center gap-2 text-xs text-white/80"><input type="checkbox" checked={settings.heroShowcase.rightAutoRotate} onChange={(event) => updateSettings((current) => ({ ...current, heroShowcase: { ...current.heroShowcase, rightAutoRotate: event.target.checked } }))} />Enable automatic rotation</label></div>
          </div>
          <HeroShowcase showcase={settings.heroShowcase} preview />
        </div>
        <div className="grid gap-4 xl:grid-cols-2">
          {settings.heroShowcase.items.map((item, index) => <fieldset key={item.id} className="min-w-0 space-y-3 rounded-2xl border border-slate-200 p-4">
            <legend className="px-1 text-xs font-bold text-slate-600">Showcase item {index + 1} · {showcaseCategoryLabels[item.category]}</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-slate-700">Slide type<select className={inputClass} value={item.type} onChange={(event) => updateShowcaseItem(item.id, (current) => ({ ...current, type: event.target.value as HeroShowcaseItem["type"] }))}><option value="text">Text slide</option><option value="image">Image-only slide</option></select></label>
              <label className="text-xs font-semibold text-slate-700">Panel<select className={inputClass} value={item.panel} onChange={(event) => updateShowcaseItem(item.id, (current) => ({ ...current, panel: event.target.value as HeroShowcaseItem["panel"] }))}><option value="left">Left panel</option><option value="right">Right panel</option><option value="both">Both panels</option></select></label>
              <label className="text-xs font-semibold text-slate-700">Display order<input type="number" min={0} max={1000} className={inputClass} value={item.order} onChange={(event) => updateShowcaseItem(item.id, (current) => ({ ...current, order: Number(event.target.value) }))} /></label>
              <label className="text-xs font-semibold text-slate-700">Status<select className={inputClass} value={item.status} onChange={(event) => updateShowcaseItem(item.id, (current) => ({ ...current, status: event.target.value as HeroShowcaseItem["status"] }))}><option value="draft">Draft</option><option value="published">Published</option></select></label>
            </div>
            {item.type === "text" ? <>
            <label className="text-xs font-semibold text-slate-700">Permanent category<select className={inputClass} value={item.category} onChange={(event) => updateShowcaseItem(item.id, (current) => ({ ...current, category: event.target.value as ShowcaseCategory }))}>{showcaseCategories.map((category) => <option key={category} value={category}>{showcaseCategoryLabels[category]}</option>)}</select></label>
            <div className="grid gap-3 sm:grid-cols-2">
              {(["en", "bn"] as const).map((language) => <div key={language} className="space-y-2 rounded-xl bg-slate-50 p-3">
                <p className="text-xs font-bold text-slate-700">{language === "en" ? "English" : "বাংলা"}</p>
                <label className="block text-xs font-medium text-slate-600">Title<input maxLength={100} className={inputClass} value={item.title[language]} onChange={(event) => updateShowcaseItem(item.id, (current) => ({ ...current, title: { ...current.title, [language]: event.target.value } }))} /></label>
                <label className="block text-xs font-medium text-slate-600">Description<textarea maxLength={240} rows={3} className={inputClass} value={item.description[language]} onChange={(event) => updateShowcaseItem(item.id, (current) => ({ ...current, description: { ...current.description, [language]: event.target.value } }))} /></label>
                <label className="block text-xs font-medium text-slate-600">Button label<input maxLength={40} className={inputClass} value={item.actionLabel[language]} onChange={(event) => updateShowcaseItem(item.id, (current) => ({ ...current, actionLabel: { ...current.actionLabel, [language]: event.target.value } }))} /></label>
              </div>)}
            </div>
            </> : <div className="space-y-2"><p className="text-sm font-semibold text-slate-700">Image-only slide · no text is displayed</p>{item.imageUrl ? <Image src={item.imageUrl} alt="Selected slide image preview" width={640} height={360} className="aspect-video w-full rounded-xl object-cover" /> : null}<label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-cyan-300 bg-cyan-50 px-4 py-3 text-sm font-semibold text-cyan-950"><Upload aria-hidden="true" size={16} />{showcaseUploadingId === item.id ? "Uploading…" : item.imageUrl ? "Replace image" : "Upload image"}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={Boolean(showcaseUploadingId)} className="sr-only" onChange={(event) => { void uploadShowcaseImage(item.id, event.target.files?.[0]); event.currentTarget.value = "" }} /></label></div>}
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-slate-700">Publish from (optional)<input type="datetime-local" className={inputClass} value={toLocalDateTime(item.startsAt)} onChange={(event) => updateShowcaseItem(item.id, (current) => ({ ...current, startsAt: fromLocalDateTime(event.target.value) }))} /></label>
              <label className="text-xs font-semibold text-slate-700">Unpublish at (optional)<input type="datetime-local" className={inputClass} value={toLocalDateTime(item.endsAt)} onChange={(event) => updateShowcaseItem(item.id, (current) => ({ ...current, endsAt: fromLocalDateTime(event.target.value) }))} /></label>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
              <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700"><input type="checkbox" checked={item.enabled} onChange={(event) => updateShowcaseItem(item.id, (current) => ({ ...current, enabled: event.target.checked }))} className="h-4 w-4 accent-cyan-700" />Enabled</label>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline" disabled={index === 0} onClick={() => moveShowcaseItem(index, -1)}><ArrowUp className="mr-1 h-3.5 w-3.5" />Move up</Button>
                <Button type="button" size="sm" variant="outline" disabled={index === settings.heroShowcase.items.length - 1} onClick={() => moveShowcaseItem(index, 1)}><ArrowDown className="mr-1 h-3.5 w-3.5" />Move down</Button>
                <Button type="button" size="sm" variant="outline" className="text-red-700" onClick={() => updateSettings((current) => ({ ...current, heroShowcase: { ...current.heroShowcase, items: current.heroShowcase.items.filter((entry) => entry.id !== item.id) } }))}><Trash2 className="mr-1 h-3.5 w-3.5" />Remove item</Button>
              </div>
            </div>
          </fieldset>)}
        </div>
        <p className="text-xs leading-5 text-slate-500">Categories are fixed and cannot be removed. Draft, disabled, and out-of-window items are hidden from visitors. Save the landing page to publish your changes.</p>
      </Card>

      <Card className="space-y-5 p-5 sm:p-6">
        <div><h3 className="font-bold text-slate-950">Site colors</h3><p className="mt-1 text-sm text-slate-500">Choose the brand colors used for buttons, links, highlights, cards, and the hero banner. Page and card surfaces adapt to Light and Dark mode.</p></div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {([
            ["primary", "Primary color", "Buttons, links, and main highlights"],
            ["accent", "Accent color", "Secondary highlights and gradients"],
            ["background", "Page background", "Main page canvas"],
            ["surface", "Card color", "Cards and content surfaces"],
            ["hero", "Hero banner", "Homepage hero background"],
          ] as const).map(([key, label, description]) => (
            <label key={key} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 text-sm font-medium text-slate-700">
              <input type="color" aria-label={label} value={settings.colors[key]} onChange={(event) => updateSettings((current) => ({ ...current, colors: { ...current.colors, [key]: event.target.value } }))} className="h-11 w-14 cursor-pointer rounded-lg border-0 bg-transparent p-0" />
              <span className="min-w-0"><span className="block">{label}</span><span className="mt-0.5 block text-xs font-normal text-slate-500">{description} · {settings.colors[key].toUpperCase()}</span></span>
            </label>
          ))}
        </div>
        <div className="flex flex-wrap gap-2 rounded-xl border border-slate-200 p-3" style={{ backgroundColor: settings.colors.background }}>
          <span className="rounded-full px-3 py-1.5 text-xs font-bold" style={{ backgroundColor: settings.colors.primary, color: readableTextColor(settings.colors.primary) }}>Primary preview</span>
          <span className="rounded-full px-3 py-1.5 text-xs font-bold" style={{ backgroundColor: settings.colors.accent, color: readableTextColor(settings.colors.accent) }}>Accent preview</span>
          <span className="rounded-full border px-3 py-1.5 text-xs font-bold" style={{ backgroundColor: settings.colors.surface, borderColor: settings.colors.primary, color: readableTextColor(settings.colors.surface) }}>Card preview</span>
        </div>
      </Card>

      <Card className="space-y-3 p-5 sm:p-6">
        <div><h3 className="font-bold text-slate-950">Footer developer credit</h3><p className="mt-1 text-sm text-slate-500">Show or hide the developer attribution and contact profile in the public footer. This is separate from configured customer support details.</p></div>
        <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
          <input type="checkbox" checked={settings.footer.showDeveloperCredit} onChange={(event) => updateSettings((current) => ({ ...current, footer: { ...current.footer, showDeveloperCredit: event.target.checked } }))} className="h-4 w-4 accent-cyan-700" />
          Show developer credit and contact profile
        </label>
      </Card>

      <Card className="p-5 sm:p-6">
        <h3 className="font-bold text-slate-950">Sections</h3>
        <p className="mt-1 text-sm text-slate-500">Move sections up or down, or hide a section without deleting its content.</p>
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
                  {visible ? "Visible" : "Hidden"}
                </label>
                <div className="flex gap-1">
                  <button type="button" aria-label={`Move ${sectionLabels[sectionId]} up`} disabled={index === 0} onClick={() => moveSection(sectionId, -1)} className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"><ArrowUp aria-hidden="true" size={15} /></button>
                  <button type="button" aria-label={`Move ${sectionLabels[sectionId]} down`} disabled={index === settings.sectionOrder.length - 1} onClick={() => moveSection(sectionId, 1)} className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"><ArrowDown aria-hidden="true" size={15} /></button>
                </div>
              </li>
            )
          })}
        </ol>
      </Card>

      <Card className="space-y-5 p-5 sm:p-6">
        <div><h3 className="font-bold text-slate-950">Hero banner</h3><p className="mt-1 text-sm text-slate-500">The main message visitors see first.</p></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700">Eyebrow<input maxLength={100} required className={inputClass} value={settings.hero.eyebrow} onChange={(event) => updateSettings((current) => ({ ...current, hero: { ...current.hero, eyebrow: event.target.value } }))} /></label>
          <label className="block text-sm font-medium text-slate-700">Headline line 1<input maxLength={120} required className={inputClass} value={settings.hero.headline} onChange={(event) => updateSettings((current) => ({ ...current, hero: { ...current.hero, headline: event.target.value } }))} /></label>
          <label className="block text-sm font-medium text-slate-700">Headline line 2 — accent<input maxLength={80} required className={inputClass} value={settings.hero.accent} onChange={(event) => updateSettings((current) => ({ ...current, hero: { ...current.hero, accent: event.target.value } }))} /></label>
          <label className="block text-sm font-medium text-slate-700">Headline line 3<input maxLength={100} required className={inputClass} value={settings.hero.headlineEnd} onChange={(event) => updateSettings((current) => ({ ...current, hero: { ...current.hero, headlineEnd: event.target.value } }))} /></label>
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">Description<textarea maxLength={300} required rows={3} className={inputClass} value={settings.hero.description} onChange={(event) => updateSettings((current) => ({ ...current, hero: { ...current.hero, description: event.target.value } }))} /></label>
          <label className="block text-sm font-medium text-slate-700">Primary button label<input maxLength={50} required className={inputClass} value={settings.hero.primaryLabel} onChange={(event) => updateSettings((current) => ({ ...current, hero: { ...current.hero, primaryLabel: event.target.value } }))} /></label>
          <label className="block text-sm font-medium text-slate-700">Secondary button label<input maxLength={50} required className={inputClass} value={settings.hero.secondaryLabel} onChange={(event) => updateSettings((current) => ({ ...current, hero: { ...current.hero, secondaryLabel: event.target.value } }))} /></label>
          <label className="block text-sm font-medium text-slate-700">YouTube button label<input maxLength={50} required className={inputClass} value={settings.hero.youtubeLabel} onChange={(event) => updateSettings((current) => ({ ...current, hero: { ...current.hero, youtubeLabel: event.target.value } }))} /></label>
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">YouTube channel / video URL<input type="url" maxLength={500} required className={inputClass} value={settings.hero.youtubeUrl} onChange={(event) => updateSettings((current) => ({ ...current, hero: { ...current.hero, youtubeUrl: event.target.value } }))} placeholder="https://www.youtube.com/@yourchannel" /><span className="mt-1 block text-xs font-normal text-slate-500">Use an HTTPS YouTube channel, video, or youtu.be link. The homepage button opens it in a new tab.</span></label>
        </div>
      </Card>

      <Card className="space-y-4 p-5 sm:p-6">
        <div><h3 className="font-bold text-slate-950">WhatsApp support</h3><p className="mt-1 text-sm text-slate-500">Add a WhatsApp chat link so enrolled and non-enrolled visitors can contact your team.</p></div>
        <label className="block text-sm font-medium text-slate-700">WhatsApp chat link<input type="url" maxLength={500} className={inputClass} value={settings.support.whatsappUrl} onChange={(event) => updateSettings((current) => ({ ...current, support: { ...current.support, whatsappUrl: event.target.value } }))} placeholder="https://wa.me/8801XXXXXXXXX" /><span className="mt-1 block text-xs font-normal text-slate-500">Use an HTTPS link from wa.me or WhatsApp’s official chat links. The floating support button appears across the site after you save.</span></label>
      </Card>

      <Card className="space-y-5 p-5 sm:p-6">
        <div><h3 className="font-bold text-slate-950">Student group picker</h3><p className="mt-1 text-sm text-slate-500">Edit the text shown in the student-level selector on the homepage.</p></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700">Heading<input maxLength={120} required className={inputClass} value={settings.hero.studentLevelSelector.title} onChange={(event) => updateSettings((current) => ({ ...current, hero: { ...current.hero, studentLevelSelector: { ...current.hero.studentLevelSelector, title: event.target.value } } }))} /></label>
          <label className="block text-sm font-medium text-slate-700">Dropdown placeholder<input maxLength={80} required className={inputClass} value={settings.hero.studentLevelSelector.placeholder} onChange={(event) => updateSettings((current) => ({ ...current, hero: { ...current.hero, studentLevelSelector: { ...current.hero.studentLevelSelector, placeholder: event.target.value } } }))} /></label>
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">Description<textarea maxLength={300} required rows={2} className={inputClass} value={settings.hero.studentLevelSelector.description} onChange={(event) => updateSettings((current) => ({ ...current, hero: { ...current.hero, studentLevelSelector: { ...current.hero.studentLevelSelector, description: event.target.value } } }))} /></label>
          <label className="block text-sm font-medium text-slate-700">Button label<input maxLength={50} required className={inputClass} value={settings.hero.studentLevelSelector.buttonLabel} onChange={(event) => updateSettings((current) => ({ ...current, hero: { ...current.hero, studentLevelSelector: { ...current.hero.studentLevelSelector, buttonLabel: event.target.value } } }))} /></label>
          <label className="block text-sm font-medium text-slate-700">Screen reader label<input maxLength={120} required className={inputClass} value={settings.hero.studentLevelSelector.fieldLabel} onChange={(event) => updateSettings((current) => ({ ...current, hero: { ...current.hero, studentLevelSelector: { ...current.hero.studentLevelSelector, fieldLabel: event.target.value } } }))} /></label>
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">Note below the selector<textarea maxLength={300} required rows={2} className={inputClass} value={settings.hero.studentLevelSelector.note} onChange={(event) => updateSettings((current) => ({ ...current, hero: { ...current.hero, studentLevelSelector: { ...current.hero.studentLevelSelector, note: event.target.value } } }))} /></label>
        </div>
      </Card>

      <Card className="space-y-5 p-5 sm:p-6">
        <div><h3 className="font-bold text-slate-950">Learning highlights</h3><p className="mt-1 text-sm text-slate-500">Three short messages shown below the hero.</p></div>
        <div className="grid gap-4 lg:grid-cols-3">
          {settings.highlights.map((item, index) => (
            <fieldset key={index} className="space-y-3 rounded-xl border border-slate-200 p-4">
              <legend className="px-1 text-xs font-bold uppercase tracking-wide text-slate-500">Highlight {index + 1}</legend>
              <label className="block text-sm font-medium text-slate-700">Title<input maxLength={120} required className={inputClass} value={item.title} onChange={(event) => updateSettings((current) => ({ ...current, highlights: current.highlights.map((entry, itemIndex) => itemIndex === index ? { ...entry, title: event.target.value } : entry) }))} /></label>
              <label className="block text-sm font-medium text-slate-700">Description<input maxLength={300} required className={inputClass} value={item.description} onChange={(event) => updateSettings((current) => ({ ...current, highlights: current.highlights.map((entry, itemIndex) => itemIndex === index ? { ...entry, description: event.target.value } : entry) }))} /></label>
            </fieldset>
          ))}
        </div>
      </Card>

      <Card className="space-y-4 p-5 sm:p-6">
        <div><h3 className="font-bold text-slate-950">Course categories</h3><p className="mt-1 text-sm text-slate-500">Subject tiles and counts come from published courses. Add student groups to courses in the Courses tab; the student-level dropdown updates automatically.</p></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700">Eyebrow<input maxLength={100} required className={inputClass} value={settings.categories.eyebrow} onChange={(event) => updateSettings((current) => ({ ...current, categories: { ...current.categories, eyebrow: event.target.value } }))} /></label>
          <label className="block text-sm font-medium text-slate-700">Heading<input maxLength={120} required className={inputClass} value={settings.categories.title} onChange={(event) => updateSettings((current) => ({ ...current, categories: { ...current.categories, title: event.target.value } }))} /></label>
        </div>
      </Card>

      <Card className="space-y-4 p-5 sm:p-6">
        <div>
          <h3 className="font-bold text-slate-950">Homepage courses</h3>
          <p className="mt-1 text-sm leading-6 text-slate-500">Select published courses below to show them on the homepage, then drag them into the order you want. New courses remain drafts until you publish them.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700">Eyebrow<input maxLength={100} required className={inputClass} value={settings.courses.eyebrow} onChange={(event) => updateSettings((current) => ({ ...current, courses: { ...current.courses, eyebrow: event.target.value } }))} /></label>
          <label className="block text-sm font-medium text-slate-700">Heading<input maxLength={120} required className={inputClass} value={settings.courses.title} onChange={(event) => updateSettings((current) => ({ ...current, courses: { ...current.courses, title: event.target.value } }))} /></label>
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">Description<textarea maxLength={300} required rows={2} className={inputClass} value={settings.courses.description} onChange={(event) => updateSettings((current) => ({ ...current, courses: { ...current.courses, description: event.target.value } }))} /></label>
        </div>
        <div className="rounded-xl border border-cyan-100 bg-cyan-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-semibold text-cyan-950">
              {settings.featuredCourseIds.length
                ? `${settings.featuredCourseIds.length} selected course${settings.featuredCourseIds.length === 1 ? "" : "s"} · Manual selection`
                : "Automatic · Top enrolled courses"}
            </p>
            {settings.featuredCourseIds.length ? (
              <Button type="button" variant="outline" onClick={() => updateSettings((current) => ({ ...current, featuredCourseIds: [] }))}>
                Use popular courses
              </Button>
            ) : null}
          </div>
          <p className="mt-1 text-xs leading-5 text-cyan-900">Selected courses appear in the order shown below. Unpublished courses are not shown to students.</p>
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
                      <span className="mt-0.5 block text-xs text-slate-500">{course.published === false ? "Draft" : scheduled ? "Scheduled for later" : `${(enrollmentCounts.get(course.id) ?? 0).toLocaleString()} enrolled`}</span>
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
                  title="Drag to reorder"
                  aria-hidden="true"
                  className="shrink-0 cursor-grab text-slate-400 active:cursor-grabbing"
                >
                  <GripVertical aria-hidden="true" className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1"><strong className="block truncate text-sm text-slate-800">{course.title}</strong><small className="text-xs text-slate-500">{course.studentLevel}</small></span>
                <button type="button" aria-label={`Move ${course.title} up`} disabled={index === 0} onClick={() => moveFeaturedCourse(course.id, -1)} className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"><ArrowUp aria-hidden="true" size={15} /></button>
                <button type="button" aria-label={`Move ${course.title} down`} disabled={index === selectedCourses.length - 1} onClick={() => moveFeaturedCourse(course.id, 1)} className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"><ArrowDown aria-hidden="true" size={15} /></button>
              </li>
            ))}
          </ol>
        ) : (
          <div
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => dropCourse(event)}
            className="rounded-xl border border-dashed border-cyan-300 bg-cyan-50/50 p-5 text-center text-sm text-cyan-900"
          >
            Select or drag a published course here to start the homepage list.
          </div>
        )}
      </Card>

      <Card className="space-y-5 p-5 sm:p-6">
        <div><h3 className="font-bold text-slate-950">Learning benefits</h3><p className="mt-1 text-sm text-slate-500">Section introduction and the three benefit descriptions.</p></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700">Eyebrow<input maxLength={100} required className={inputClass} value={settings.benefits.eyebrow} onChange={(event) => updateSettings((current) => ({ ...current, benefits: { ...current.benefits, eyebrow: event.target.value } }))} /></label>
          <label className="block text-sm font-medium text-slate-700">Heading<input maxLength={120} required className={inputClass} value={settings.benefits.title} onChange={(event) => updateSettings((current) => ({ ...current, benefits: { ...current.benefits, title: event.target.value } }))} /></label>
          <label className="block text-sm font-medium text-slate-700">Highlighted heading<input maxLength={120} required className={inputClass} value={settings.benefits.accent} onChange={(event) => updateSettings((current) => ({ ...current, benefits: { ...current.benefits, accent: event.target.value } }))} /></label>
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">Description<textarea maxLength={300} required rows={2} className={inputClass} value={settings.benefits.description} onChange={(event) => updateSettings((current) => ({ ...current, benefits: { ...current.benefits, description: event.target.value } }))} /></label>
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          {settings.benefits.items.map((item, index) => (
            <fieldset key={index} className="space-y-3 rounded-xl border border-slate-200 p-4">
              <legend className="px-1 text-xs font-bold uppercase tracking-wide text-slate-500">Benefit {index + 1}</legend>
              <label className="block text-sm font-medium text-slate-700">Title<input maxLength={120} required className={inputClass} value={item.title} onChange={(event) => updateBenefit(index, "title", event.target.value)} /></label>
              <label className="block text-sm font-medium text-slate-700">Description<textarea maxLength={300} required rows={3} className={inputClass} value={item.description} onChange={(event) => updateBenefit(index, "description", event.target.value)} /></label>
            </fieldset>
          ))}
        </div>
      </Card>

      <Card className="space-y-4 p-5 sm:p-6">
        <div><h3 className="font-bold text-slate-950">Closing call to action</h3><p className="mt-1 text-sm text-slate-500">The final message and button at the bottom of the homepage.</p></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700">Eyebrow<input maxLength={100} required className={inputClass} value={settings.closing.eyebrow} onChange={(event) => updateSettings((current) => ({ ...current, closing: { ...current.closing, eyebrow: event.target.value } }))} /></label>
          <label className="block text-sm font-medium text-slate-700">Button label<input maxLength={50} required className={inputClass} value={settings.closing.buttonLabel} onChange={(event) => updateSettings((current) => ({ ...current, closing: { ...current.closing, buttonLabel: event.target.value } }))} /></label>
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">Heading<input maxLength={160} required className={inputClass} value={settings.closing.title} onChange={(event) => updateSettings((current) => ({ ...current, closing: { ...current.closing, title: event.target.value } }))} /></label>
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">Description<textarea maxLength={300} required rows={2} className={inputClass} value={settings.closing.description} onChange={(event) => updateSettings((current) => ({ ...current, closing: { ...current.closing, description: event.target.value } }))} /></label>
        </div>
      </Card>

      <div className="sticky bottom-4 z-20 flex justify-end">
        <Button type="submit" disabled={saving} className="rounded-full bg-slate-950 px-6 text-white shadow-lg hover:bg-cyan-800">
          {saving ? <LoaderCircle aria-hidden="true" className="mr-2 h-4 w-4 animate-spin" /> : <Save aria-hidden="true" className="mr-2 h-4 w-4" />}
          {saving ? "Saving..." : "Save and publish"}
        </Button>
      </div>
    </form>
  )
}
