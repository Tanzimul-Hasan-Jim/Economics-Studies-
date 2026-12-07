"use client"

import { useEffect, useState } from "react"
import { LoaderCircle, Plus, Save, Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import type { LandingPageSettings } from "@/lib/landing-page"

const inputClass = "mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"

async function request<T>(init?: RequestInit): Promise<T> {
  const response = await fetch("/api/admin/landing", init)
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || "The request could not be completed.")
  return result as T
}

function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `post-${Date.now()}`
}

export function AdminAboutEditor() {
  const [settings, setSettings] = useState<LandingPageSettings | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")

  useEffect(() => {
    request<LandingPageSettings>()
      .then(setSettings)
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Unable to load About Us content."))
      .finally(() => setLoading(false))
  }, [])

  function updateAbout(about: LandingPageSettings["about"]) {
    setSettings((current) => current ? { ...current, about } : current)
    setError("")
    setNotice("")
  }

  async function save() {
    if (!settings) return
    setSaving(true)
    setError("")
    setNotice("")
    try {
      const saved = await request<LandingPageSettings>({ method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(settings) })
      setSettings(saved)
      setNotice("About Us content saved and published.")
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save About Us content.")
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <div className="flex items-center justify-center py-20 text-slate-500"><LoaderCircle className="mr-2 h-5 w-5 animate-spin" />Loading About Us content…</div>
  if (!settings) return <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error || "About Us content could not be loaded."}</p>

  const about = settings.about
  return <div className="mx-auto max-w-5xl space-y-6 text-slate-900">
    <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-cyan-800">Public About Us page</p><h2 className="mt-2 text-2xl font-black">About Us content</h2><p className="mt-1 text-sm text-slate-600">Edit the public introduction, mission, vision, values, and posts. Unpublished posts stay hidden from visitors.</p></div>

    <Card className="space-y-5 p-5 sm:p-6">
      <h3 className="font-bold">Introduction, mission, and vision <span className="font-normal text-slate-500">(English + বাংলা)</span></h3>
      <label className="block text-sm font-medium">Introduction · English<textarea maxLength={3000} rows={3} className={inputClass} value={about.intro} onChange={(event) => updateAbout({ ...about, intro: event.target.value })} /></label>
      <label className="block text-sm font-medium">পরিচিতি · বাংলা<textarea maxLength={3000} rows={3} className={inputClass} value={about.introBn} onChange={(event) => updateAbout({ ...about, introBn: event.target.value })} /></label>
      <div className="grid gap-4 md:grid-cols-2">
        <label className="block text-sm font-medium">Our mission · English<textarea maxLength={2000} rows={3} className={inputClass} value={about.mission} onChange={(event) => updateAbout({ ...about, mission: event.target.value })} /></label>
        <label className="block text-sm font-medium">আমাদের লক্ষ্য · বাংলা<textarea maxLength={2000} rows={3} className={inputClass} value={about.missionBn} onChange={(event) => updateAbout({ ...about, missionBn: event.target.value })} /></label>
        <label className="block text-sm font-medium">Our vision · English<textarea maxLength={2000} rows={3} className={inputClass} value={about.vision} onChange={(event) => updateAbout({ ...about, vision: event.target.value })} /></label>
        <label className="block text-sm font-medium">আমাদের স্বপ্ন · বাংলা<textarea maxLength={2000} rows={3} className={inputClass} value={about.visionBn} onChange={(event) => updateAbout({ ...about, visionBn: event.target.value })} /></label>
      </div>
    </Card>

    <Card className="space-y-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-bold">Our values</h3><p className="mt-1 text-xs text-slate-500">Add English and Bengali content for each value.</p></div><Button type="button" variant="outline" onClick={() => updateAbout({ ...about, values: [...about.values, { title: "", titleBn: "", description: "", descriptionBn: "" }] })}><Plus className="mr-2 h-4 w-4" />Add value</Button></div>
      {about.values.map((value, index) => <fieldset key={`${index}-${value.title}`} className="grid gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-2"><legend className="px-1 text-xs font-semibold text-slate-500">Value {index + 1}</legend><label className="text-sm font-medium">Title · English<input maxLength={100} className={inputClass} value={value.title} onChange={(event) => updateAbout({ ...about, values: about.values.map((item, itemIndex) => itemIndex === index ? { ...item, title: event.target.value } : item) })} /></label><label className="text-sm font-medium">শিরোনাম · বাংলা<input maxLength={100} className={inputClass} value={value.titleBn} onChange={(event) => updateAbout({ ...about, values: about.values.map((item, itemIndex) => itemIndex === index ? { ...item, titleBn: event.target.value } : item) })} /></label><label className="text-sm font-medium">Description · English<textarea maxLength={500} rows={2} className={inputClass} value={value.description} onChange={(event) => updateAbout({ ...about, values: about.values.map((item, itemIndex) => itemIndex === index ? { ...item, description: event.target.value } : item) })} /></label><label className="text-sm font-medium">বিবরণ · বাংলা<textarea maxLength={500} rows={2} className={inputClass} value={value.descriptionBn} onChange={(event) => updateAbout({ ...about, values: about.values.map((item, itemIndex) => itemIndex === index ? { ...item, descriptionBn: event.target.value } : item) })} /></label><div className="flex justify-end sm:col-span-2"><Button type="button" variant="outline" aria-label={`Remove value ${index + 1}`} className="text-rose-700" onClick={() => updateAbout({ ...about, values: about.values.filter((_, itemIndex) => itemIndex !== index) })}><Trash2 className="mr-2 h-4 w-4" />Remove value</Button></div></fieldset>)}
    </Card>

    <Card className="space-y-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-bold">Posts and updates</h3><p className="mt-1 text-xs text-slate-500">Create announcements and posts in English and Bengali.</p></div><Button type="button" variant="outline" onClick={() => updateAbout({ ...about, posts: [{ id: newId(), title: "", titleBn: "", category: "News", categoryBn: "খবর", date: new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "Asia/Dhaka" }).format(new Date()), excerpt: "", excerptBn: "", body: "", bodyBn: "", published: false }, ...about.posts] })}><Plus className="mr-2 h-4 w-4" />Add post</Button></div>
      {about.posts.map((post, index) => <fieldset key={post.id} className="space-y-3 rounded-2xl border border-slate-200 p-4"><legend className="px-1 text-xs font-semibold text-slate-500">Post {index + 1}</legend>
        <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm font-medium">Title · English<input maxLength={160} className={inputClass} value={post.title} onChange={(event) => updateAbout({ ...about, posts: about.posts.map((item) => item.id === post.id ? { ...item, title: event.target.value } : item) })} /></label><label className="text-sm font-medium">শিরোনাম · বাংলা<input maxLength={160} className={inputClass} value={post.titleBn} onChange={(event) => updateAbout({ ...about, posts: about.posts.map((item) => item.id === post.id ? { ...item, titleBn: event.target.value } : item) })} /></label><label className="text-sm font-medium">Category · English<input maxLength={80} className={inputClass} value={post.category} onChange={(event) => updateAbout({ ...about, posts: about.posts.map((item) => item.id === post.id ? { ...item, category: event.target.value } : item) })} /></label><label className="text-sm font-medium">বিভাগ · বাংলা<input maxLength={80} className={inputClass} value={post.categoryBn} onChange={(event) => updateAbout({ ...about, posts: about.posts.map((item) => item.id === post.id ? { ...item, categoryBn: event.target.value } : item) })} /></label><label className="text-sm font-medium">Date label<input maxLength={40} className={inputClass} placeholder="December 2026" value={post.date} onChange={(event) => updateAbout({ ...about, posts: about.posts.map((item) => item.id === post.id ? { ...item, date: event.target.value } : item) })} /></label><span className="hidden sm:block" /><label className="text-sm font-medium">Short summary · English<textarea maxLength={500} rows={2} className={inputClass} value={post.excerpt} onChange={(event) => updateAbout({ ...about, posts: about.posts.map((item) => item.id === post.id ? { ...item, excerpt: event.target.value } : item) })} /></label><label className="text-sm font-medium">সংক্ষিপ্ত বিবরণ · বাংলা<textarea maxLength={500} rows={2} className={inputClass} value={post.excerptBn} onChange={(event) => updateAbout({ ...about, posts: about.posts.map((item) => item.id === post.id ? { ...item, excerptBn: event.target.value } : item) })} /></label></div>
        <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm font-medium">Post content · English<textarea maxLength={5000} rows={5} className={inputClass} value={post.body} onChange={(event) => updateAbout({ ...about, posts: about.posts.map((item) => item.id === post.id ? { ...item, body: event.target.value } : item) })} /></label><label className="text-sm font-medium">পোস্টের বিবরণ · বাংলা<textarea maxLength={5000} rows={5} className={inputClass} value={post.bodyBn} onChange={(event) => updateAbout({ ...about, posts: about.posts.map((item) => item.id === post.id ? { ...item, bodyBn: event.target.value } : item) })} /></label></div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3"><label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={post.published} onChange={(event) => updateAbout({ ...about, posts: about.posts.map((item) => item.id === post.id ? { ...item, published: event.target.checked } : item) })} />Published on public page</label><Button type="button" variant="outline" className="text-rose-700" onClick={() => updateAbout({ ...about, posts: about.posts.filter((item) => item.id !== post.id) })}><Trash2 className="mr-2 h-4 w-4" />Delete post</Button></div>
      </fieldset>)}
    </Card>
    {error ? <p role="alert" className="text-sm text-rose-700">{error}</p> : null}
    {notice ? <p role="status" className="text-sm text-emerald-700">{notice}</p> : null}
    <Button onClick={save} disabled={saving} className="bg-slate-950 text-white hover:bg-cyan-800"><Save className="mr-2 h-4 w-4" />{saving ? "Saving…" : "Save About Us content"}</Button>
  </div>
}
