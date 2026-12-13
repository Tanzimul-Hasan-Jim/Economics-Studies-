"use client"

import { ChangeEvent, useCallback, useEffect, useMemo, useState } from "react"
import Image from "next/image"
import { BellRing, Check, Eye, FileText, LoaderCircle, Megaphone, Plus, Save, ShieldCheck, Tag, Trash2, Upload, X } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { useLanguage } from "@/components/language-provider"
import { useOperationFeedback } from "@/components/operation-feedback"
import { apiOperationError } from "@/lib/api-error"
import { fromDhakaDateTimeInput, toDhakaDateTimeInput } from "@/lib/grading"

type NoticeCategory = { slug: string; nameEn: string; nameBn: string; isSystem: boolean; isActive: boolean; sortOrder: number }
type NoticeAttachment = { id?: string; kind: "IMAGE" | "PDF"; url: string; nameEn: string; nameBn: string | null; storageKey?: string | null; mimeType?: string | null; sizeBytes?: number | null }
type NoticeLink = { labelEn: string; labelBn: string; url: string }
type NoticeRecord = { id: string; slug: string; categorySlug: string; titleEn: string; titleBn: string | null; summaryEn: string; summaryBn: string | null; bodyEn: string; bodyBn: string | null; externalLinks: unknown; attachments: NoticeAttachment[]; isPinned: boolean; status: "DRAFT" | "PUBLISHED" | "ARCHIVED"; scheduledAt: string | null; publishedAt: string | null; expiresAt: string | null; createdAt: string; category: { nameEn: string; nameBn: string } }
type BoardSettings = { enabled: boolean; initialCount: number; newIndicatorDays: number }
type NoticeResponse = { items: NoticeRecord[]; total: number; page: number; pageSize: number; categories: NoticeCategory[]; settings: BoardSettings }

type NoticeDraft = { categorySlug: string; titleEn: string; titleBn: string; summaryEn: string; summaryBn: string; bodyEn: string; bodyBn: string; externalLinks: NoticeLink[]; attachments: NoticeAttachment[]; isPinned: boolean; status: "DRAFT" | "PUBLISHED"; scheduledAt: string; expiresAt: string }
const blankDraft = (): NoticeDraft => ({ categorySlug: "", titleEn: "", titleBn: "", summaryEn: "", summaryBn: "", bodyEn: "", bodyBn: "", externalLinks: [], attachments: [], isPinned: false, status: "DRAFT", scheduledAt: "", expiresAt: "" })
const fieldClass = "mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-950 outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-100 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:ring-amber-950"
const textAreaClass = `${fieldClass} min-h-28 resize-y leading-6`

export function AdminGeneralNoticeBoard() {
  const { t, language } = useLanguage()
  const feedback = useOperationFeedback()
  const [section, setSection] = useState<"notices" | "categories" | "settings">("notices")
  const [items, setItems] = useState<NoticeRecord[]>([])
  const [categories, setCategories] = useState<NoticeCategory[]>([])
  const [query, setQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("")
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState("")
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [draft, setDraft] = useState<NoticeDraft | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [preview, setPreview] = useState(false)
  const [newCategory, setNewCategory] = useState({ slug: "", nameEn: "", nameBn: "", sortOrder: 500 })
  const [noticeSettings, setNoticeSettings] = useState<BoardSettings>({ enabled: true, initialCount: 4, newIndicatorDays: 7 })

  const load = useCallback(async (requestedPage = 1, append = false) => {
    setLoading(true); setError("")
    try {
      const params = new URLSearchParams({ page: String(requestedPage), q: query, status: statusFilter })
      const response = await fetch(`/api/admin/general-notices?${params}`, { cache: "no-store" })
      const result = await response.json() as NoticeResponse & { error?: string }
      if (!response.ok) throw apiOperationError(result.error || t("noticeAdmin.actionError"))
      setItems((current) => append ? [...current, ...result.items] : result.items)
      setCategories(result.categories); setTotal(result.total); setNoticeSettings(result.settings); setPage(requestedPage)
    } catch (cause) {
      setError(t("noticeAdmin.actionError")); feedback.showError(cause, { fallback: t("noticeAdmin.actionError") })
    } finally { setLoading(false) }
  }, [feedback, query, statusFilter, t])

  useEffect(() => { void load(1) }, [load])

  const activeCategories = useMemo(() => categories.filter((category) => category.isActive), [categories])
  function edit(item: NoticeRecord) {
    const links = Array.isArray(item.externalLinks) ? item.externalLinks as NoticeLink[] : []
    setEditingId(item.id)
    setDraft({ categorySlug: item.categorySlug, titleEn: item.titleEn, titleBn: item.titleBn ?? "", summaryEn: item.summaryEn, summaryBn: item.summaryBn ?? "", bodyEn: item.bodyEn, bodyBn: item.bodyBn ?? "", externalLinks: links, attachments: item.attachments.map((attachment) => ({ ...attachment })), isPinned: item.isPinned, status: item.status === "ARCHIVED" ? "DRAFT" : item.status, scheduledAt: toDhakaDateTimeInput(item.scheduledAt ?? undefined), expiresAt: toDhakaDateTimeInput(item.expiresAt ?? undefined) })
    setPreview(false); setFieldErrors({}); setError("")
  }
  function create() {
    setEditingId(null); setDraft({ ...blankDraft(), categorySlug: activeCategories[0]?.slug ?? "" }); setPreview(false); setFieldErrors({}); setError("")
  }
  function patchDraft<K extends keyof NoticeDraft>(key: K, value: NoticeDraft[K]) { setDraft((current) => current ? { ...current, [key]: value } : current) }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!draft) return
    setBusy(true); setError(""); setFieldErrors({})
    try {
      const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null
      const status = submitter?.dataset.saveDraft === "true" ? "DRAFT" : draft.status
      const payload = { ...draft, status, scheduledAt: draft.scheduledAt ? fromDhakaDateTimeInput(draft.scheduledAt) : null, expiresAt: draft.expiresAt ? fromDhakaDateTimeInput(draft.expiresAt) : null }
      const response = await fetch(editingId ? `/api/admin/general-notices/${editingId}` : "/api/admin/general-notices", { method: editingId ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
      const result = await response.json() as { error?: string; issues?: Array<{ path: Array<string | number>; message: string }> }
      if (!response.ok) {
        const issues = Object.fromEntries((result.issues ?? []).map((issue) => [String(issue.path[0] ?? "form"), language === "bn" ? (issue.path[0] === "titleEn" || issue.path[0] === "titleBn" ? t("noticeAdmin.validationTitle") : issue.path[0] === "summaryEn" || issue.path[0] === "summaryBn" ? t("noticeAdmin.validationSummary") : issue.path[0] === "bodyEn" || issue.path[0] === "bodyBn" ? t("noticeAdmin.validationBody") : issue.path[0] === "expiresAt" ? t("noticeAdmin.validationExpiry") : t("noticeAdmin.validation")) : issue.message]))
        setFieldErrors(issues); setError(result.error || t("noticeAdmin.validation"))
        feedback.showError(apiOperationError(language === "bn" ? t("noticeAdmin.validation") : result.error || t("noticeAdmin.validation"), { issues }), { fallback: t("noticeAdmin.validation") })
        const first = Object.keys(issues)[0]
        if (first) document.querySelector<HTMLElement>(`[data-notice-field="${first}"]`)?.focus()
        return
      }
      setDraft(null); setEditingId(null); setPreview(false); feedback.showSuccess(t("noticeAdmin.saved")); await load(1)
    } catch (cause) {
      setError(t("noticeAdmin.actionError")); feedback.showError(cause, { fallback: t("noticeAdmin.actionError") })
    } finally { setBusy(false) }
  }

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file || !draft) return
    if (draft.attachments.length >= 6) { setError(t("noticeAdmin.uploadError")); return }
    setUploading(true); setError("")
    try {
      const form = new FormData(); form.append("file", file)
      const response = await fetch("/api/admin/general-notice-assets", { method: "POST", body: form })
      const result = await response.json() as { url?: string; kind?: "IMAGE" | "PDF"; name?: string; error?: string }
      if (!response.ok || !result.url || !result.kind) throw apiOperationError(result.error || t("noticeAdmin.uploadError"))
      patchDraft("attachments", [...draft.attachments, { kind: result.kind, url: result.url, nameEn: result.name || file.name, nameBn: "" }])
      feedback.showSuccess(t("noticeAdmin.uploadSuccess"))
    } catch (cause) { setError(t("noticeAdmin.uploadError")); feedback.showError(cause, { fallback: t("noticeAdmin.uploadError") }) }
    finally { setUploading(false) }
  }

  async function archive(item: NoticeRecord) {
    if (!window.confirm(t("noticeAdmin.confirmArchive"))) return
    setBusy(true)
    try {
      const response = await fetch(`/api/admin/general-notices/${item.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "archive" }) })
      const result = await response.json() as { error?: string }
      if (!response.ok) throw apiOperationError(result.error || t("noticeAdmin.actionError"))
      feedback.showSuccess(t("noticeAdmin.archivedSuccess")); await load(1)
    } catch (cause) { setError(t("noticeAdmin.actionError")); feedback.showError(cause, { fallback: t("noticeAdmin.actionError") }) }
    finally { setBusy(false) }
  }

  async function remove(item: NoticeRecord) {
    if (!window.confirm(t("noticeAdmin.confirmDelete"))) return
    setBusy(true)
    try {
      const response = await fetch(`/api/admin/general-notices/${item.id}`, { method: "DELETE" })
      const result = await response.json() as { error?: string }
      if (!response.ok) throw apiOperationError(result.error || t("noticeAdmin.actionError"))
      feedback.showSuccess(t("noticeAdmin.deletedSuccess")); await load(1)
    } catch (cause) { setError(t("noticeAdmin.actionError")); feedback.showError(cause, { fallback: t("noticeAdmin.actionError") }) }
    finally { setBusy(false) }
  }

  async function saveSettings(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("")
    try {
      const response = await fetch("/api/admin/general-notice-settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(noticeSettings) })
      const result = await response.json() as BoardSettings & { error?: string }
      if (!response.ok) throw apiOperationError(result.error || t("noticeAdmin.actionError"))
      setNoticeSettings(result); feedback.showSuccess(t("noticeAdmin.settingsSaved"))
    } catch (cause) { setError(t("noticeAdmin.actionError")); feedback.showError(cause, { fallback: t("noticeAdmin.actionError") }) }
    finally { setBusy(false) }
  }

  async function saveCategory(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("")
    try {
      const response = await fetch("/api/admin/general-notice-categories", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(newCategory) })
      const result = await response.json() as { category?: NoticeCategory; error?: string }
      if (!response.ok) throw apiOperationError(result.error || t("noticeAdmin.actionError"))
      setNewCategory({ slug: "", nameEn: "", nameBn: "", sortOrder: 500 }); feedback.showSuccess(t("noticeAdmin.categoryAdded")); await load(1)
    } catch (cause) { setError(t("noticeAdmin.actionError")); feedback.showError(cause, { fallback: t("noticeAdmin.actionError") }) }
    finally { setBusy(false) }
  }

  async function updateCategory(category: NoticeCategory, changes: Partial<NoticeCategory>) {
    setBusy(true); setError("")
    try {
      const response = await fetch(`/api/admin/general-notice-categories/${category.slug}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug: category.slug, nameEn: category.nameEn, nameBn: category.nameBn, isActive: category.isActive, sortOrder: category.sortOrder, ...changes }) })
      const result = await response.json() as { error?: string }
      if (!response.ok) throw apiOperationError(result.error || t("noticeAdmin.actionError"))
      feedback.showSuccess(t("noticeAdmin.categorySaved")); await load(1)
    } catch (cause) { setError(t("noticeAdmin.actionError")); feedback.showError(cause, { fallback: t("noticeAdmin.actionError") }) }
    finally { setBusy(false) }
  }

  async function deleteCategory(category: NoticeCategory) {
    if (!window.confirm(t("noticeAdmin.confirmDeleteCategory"))) return
    setBusy(true); setError("")
    try {
      const response = await fetch(`/api/admin/general-notice-categories/${category.slug}`, { method: "DELETE" })
      const result = await response.json() as { error?: string }
      if (!response.ok) throw apiOperationError(result.error || t("noticeAdmin.actionError"))
      feedback.showSuccess(t("noticeAdmin.categoryDeleted")); await load(1)
    } catch (cause) { setError(t("noticeAdmin.actionError")); feedback.showError(cause, { fallback: t("noticeAdmin.actionError") }) }
    finally { setBusy(false) }
  }

  const text = (en?: string | null, bn?: string | null) => language === "bn" ? bn || en || "" : en || bn || ""
  return <div className="mx-auto max-w-6xl space-y-5">
    <Card className="overflow-hidden border-amber-200 bg-gradient-to-br from-amber-50 via-white to-orange-50 p-5 shadow-sm dark:border-slate-700 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 sm:p-7">
      <div className="flex items-start gap-3"><span className="rounded-xl bg-amber-100 p-3 text-amber-800 dark:bg-amber-950 dark:text-amber-200"><Megaphone className="h-6 w-6" aria-hidden="true" /></span><div><p className="text-xs font-bold uppercase tracking-[0.15em] text-amber-800 dark:text-amber-300">{t("noticeAdmin.eyebrow")}</p><h2 className="mt-1 text-2xl font-black text-slate-950 dark:text-white">{t("noticeAdmin.title")}</h2><p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600 dark:text-slate-300">{t("noticeAdmin.description")}</p></div></div>
    </Card>
    {error ? <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">{error}</div> : null}
    <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800" role="tablist" aria-label={t("noticeAdmin.title")}>
      {(["notices", "categories", "settings"] as const).map((item) => { const label = item === "notices" ? t("noticeBoard.title") : item === "categories" ? t("noticeAdmin.categories") : t("noticeAdmin.settings"); const Icon = item === "notices" ? BellRing : item === "categories" ? Tag : ShieldCheck; return <button key={item} type="button" role="tab" aria-selected={section === item} onClick={() => { setSection(item); setDraft(null) }} className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${section === item ? "bg-amber-500 text-slate-950" : "bg-slate-100 text-slate-700 hover:bg-amber-50 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"}`}><Icon className="h-4 w-4" />{label}</button> })}
    </div>

    {section === "notices" && !draft ? <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3"><div className="grid flex-1 gap-3 sm:grid-cols-[minmax(220px,1fr)_200px]"><label className="text-sm font-semibold">{t("noticeAdmin.search")}<input className={fieldClass} value={query} onChange={(event) => setQuery(event.target.value)} /></label><label className="text-sm font-semibold">{t("noticeAdmin.status")}<select className={fieldClass} value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="">{t("noticeAdmin.allStatuses")}</option><option value="DRAFT">{t("noticeAdmin.draft")}</option><option value="PUBLISHED">{t("noticeBoard.published")}</option><option value="ARCHIVED">{t("noticeAdmin.archived")}</option></select></label></div><Button onClick={create} className="min-h-11 bg-amber-500 font-bold text-slate-950 hover:bg-amber-400"><Plus className="h-4 w-4" />{t("noticeAdmin.create")}</Button></div>
      {loading ? <div className="flex justify-center py-10 text-slate-500"><LoaderCircle className="mr-2 h-5 w-5 animate-spin" />{t("noticeBoard.loading")}</div> : items.length ? <div className="grid gap-3">{items.map((item) => <Card key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-4 dark:text-white"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400"><span>{text(item.category.nameEn, item.category.nameBn)}</span><span>·</span><span>{item.status === "DRAFT" ? t("noticeAdmin.draft") : item.status === "ARCHIVED" ? t("noticeAdmin.archived") : item.scheduledAt && new Date(item.scheduledAt) > new Date() ? t("noticeAdmin.scheduled") : t("noticeBoard.published")}</span>{item.isPinned ? <span className="text-amber-700 dark:text-amber-300">· {t("noticeBoard.pinned")}</span> : null}</div><h3 className="mt-1 break-words font-bold">{text(item.titleEn, item.titleBn)}</h3><p className="mt-1 line-clamp-2 text-sm text-slate-600 dark:text-slate-300">{text(item.summaryEn, item.summaryBn)}</p></div><div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => edit(item)} disabled={busy}>{t("noticeAdmin.edit")}</Button>{item.status !== "ARCHIVED" ? <Button variant="outline" onClick={() => archive(item)} disabled={busy}>{t("noticeAdmin.archive")}</Button> : null}<Button variant="outline" className="text-rose-700 dark:text-rose-300" onClick={() => remove(item)} disabled={busy}><Trash2 className="h-4 w-4" />{t("noticeAdmin.delete")}</Button></div></Card>)}</div> : <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-slate-600 dark:border-slate-700 dark:text-slate-300">{t("noticeAdmin.empty")}</p>}
      {!loading && items.length < total ? <div className="flex justify-center"><Button variant="outline" disabled={loading} onClick={() => void load(page + 1, true)}>{t("noticeBoard.loadMore")}</Button></div> : null}
    </div> : null}

    {section === "notices" && draft ? <form id="general-notice-form" onSubmit={save} className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="text-xl font-black text-slate-950 dark:text-white">{editingId ? t("noticeAdmin.edit") : t("noticeAdmin.create")}</h3><Button type="button" variant="outline" onClick={() => { setDraft(null); setPreview(false) }}><X className="h-4 w-4" />{t("noticeAdmin.remove")}</Button></div>
      <Card className="space-y-5 p-5 dark:text-white sm:p-7">
        <p className="rounded-xl border border-amber-300/70 bg-amber-50 p-3 text-sm leading-6 text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">{t("noticeAdmin.publicPrivacy")}</p>
        {Object.entries(fieldErrors).length ? <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-100"><p className="font-bold">{t("noticeAdmin.validation")}</p><ul className="mt-2 list-inside list-disc">{Object.entries(fieldErrors).map(([field, message]) => <li key={field}>{field}: {message}</li>)}</ul></div> : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold">{t("noticeAdmin.category")}<select data-notice-field="categorySlug" required className={fieldClass} value={draft.categorySlug} onChange={(event) => patchDraft("categorySlug", event.target.value)}><option value="">—</option>{activeCategories.map((category) => <option key={category.slug} value={category.slug}>{text(category.nameEn, category.nameBn)}</option>)}</select></label>
          <label className="flex min-h-11 items-center gap-3 self-end rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold dark:border-slate-700"><input type="checkbox" checked={draft.isPinned} onChange={(event) => patchDraft("isPinned", event.target.checked)} />{t("noticeAdmin.pin")}</label>
          <label className="text-sm font-semibold">{t("noticeAdmin.titleEn")}<input data-notice-field="titleEn" maxLength={200} required={!draft.titleBn} className={fieldClass} value={draft.titleEn} onChange={(event) => patchDraft("titleEn", event.target.value)} /></label>
          <label className="text-sm font-semibold">{t("noticeAdmin.titleBn")}<input data-notice-field="titleBn" maxLength={200} required={!draft.titleEn} className={fieldClass} value={draft.titleBn} onChange={(event) => patchDraft("titleBn", event.target.value)} /></label>
          <label className="text-sm font-semibold">{t("noticeAdmin.summaryEn")}<textarea data-notice-field="summaryEn" rows={3} maxLength={320} required={!draft.summaryBn} className={textAreaClass} value={draft.summaryEn} onChange={(event) => patchDraft("summaryEn", event.target.value)} /></label>
          <label className="text-sm font-semibold">{t("noticeAdmin.summaryBn")}<textarea data-notice-field="summaryBn" rows={3} maxLength={320} required={!draft.summaryEn} className={textAreaClass} value={draft.summaryBn} onChange={(event) => patchDraft("summaryBn", event.target.value)} /></label>
          <label className="text-sm font-semibold sm:col-span-2">{t("noticeAdmin.bodyEn")}<textarea data-notice-field="bodyEn" rows={6} maxLength={20_000} required={!draft.bodyBn} className={textAreaClass} value={draft.bodyEn} onChange={(event) => patchDraft("bodyEn", event.target.value)} /></label>
          <label className="text-sm font-semibold sm:col-span-2">{t("noticeAdmin.bodyBn")}<textarea data-notice-field="bodyBn" rows={6} maxLength={20_000} required={!draft.bodyEn} className={textAreaClass} value={draft.bodyBn} onChange={(event) => patchDraft("bodyBn", event.target.value)} /></label>
          <label className="text-sm font-semibold">{t("noticeAdmin.scheduledAt")}<input data-notice-field="scheduledAt" type="datetime-local" className={fieldClass} value={draft.scheduledAt} onChange={(event) => patchDraft("scheduledAt", event.target.value)} /></label>
          <label className="text-sm font-semibold">{t("noticeAdmin.expiresAt")}<input data-notice-field="expiresAt" type="datetime-local" className={fieldClass} value={draft.expiresAt} onChange={(event) => patchDraft("expiresAt", event.target.value)} /></label>
        </div>
        <p className="-mt-3 text-xs text-slate-500 dark:text-slate-400">{t("noticeAdmin.scheduleHelp")}</p>
        <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700"><h4 className="font-bold">{t("noticeAdmin.attachment")}</h4><p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">{t("noticeAdmin.uploadHelp")}</p><label className="mt-3 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-amber-300 px-4 py-2 text-sm font-bold text-amber-900 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-200"><Upload className="h-4 w-4" />{uploading ? t("noticeAdmin.uploading") : t("noticeAdmin.upload")}<input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="sr-only" disabled={uploading || draft.attachments.length >= 6} onChange={upload} /></label><div className="mt-3 grid gap-2 sm:grid-cols-2">{draft.attachments.map((attachment, index) => <div key={attachment.url} className="flex min-w-0 items-center gap-3 rounded-xl bg-slate-50 p-2 dark:bg-slate-900">{attachment.kind === "IMAGE" ? <Image src={attachment.url} alt={text(attachment.nameEn, attachment.nameBn)} width={48} height={48} unoptimized className="h-12 w-12 shrink-0 rounded-lg object-cover" /> : <FileText className="h-5 w-5 shrink-0 text-amber-700" />}<span className="min-w-0 flex-1 truncate text-sm">{text(attachment.nameEn, attachment.nameBn)}</span><button type="button" className="rounded-lg p-2 text-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 dark:text-rose-300" aria-label={t("noticeAdmin.remove")} onClick={() => patchDraft("attachments", draft.attachments.filter((_, current) => current !== index))}><X className="h-4 w-4" /></button></div>)}</div></div>
        <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700"><div className="flex flex-wrap items-center justify-between gap-2"><h4 className="font-bold">{t("noticeAdmin.externalLinks")}</h4><Button type="button" variant="outline" onClick={() => patchDraft("externalLinks", [...draft.externalLinks, { labelEn: "", labelBn: "", url: "" }])}><Plus className="h-4 w-4" />{t("noticeAdmin.addLink")}</Button></div>{draft.externalLinks.map((link, index) => <div key={index} className="mt-3 grid gap-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-900 sm:grid-cols-2"><label className="text-sm font-semibold">{t("noticeAdmin.linkLabelEn")}<input maxLength={100} className={fieldClass} value={link.labelEn} onChange={(event) => patchDraft("externalLinks", draft.externalLinks.map((row, i) => i === index ? { ...row, labelEn: event.target.value } : row))} /></label><label className="text-sm font-semibold">{t("noticeAdmin.linkLabelBn")}<input maxLength={100} className={fieldClass} value={link.labelBn} onChange={(event) => patchDraft("externalLinks", draft.externalLinks.map((row, i) => i === index ? { ...row, labelBn: event.target.value } : row))} /></label><label className="text-sm font-semibold sm:col-span-2">{t("noticeAdmin.linkUrl")}<input type="url" maxLength={2048} placeholder="https://" className={fieldClass} value={link.url} onChange={(event) => patchDraft("externalLinks", draft.externalLinks.map((row, i) => i === index ? { ...row, url: event.target.value } : row))} /></label><Button type="button" variant="outline" className="sm:col-span-2 sm:justify-self-end" onClick={() => patchDraft("externalLinks", draft.externalLinks.filter((_, i) => i !== index))}><X className="h-4 w-4" />{t("noticeAdmin.remove")}</Button></div>)}</div>
        <div className="flex flex-wrap justify-between gap-2 border-t border-slate-200 pt-4 dark:border-slate-700"><Button type="button" variant="outline" onClick={() => setPreview((value) => !value)}><Eye className="h-4 w-4" />{t("noticeAdmin.preview")}</Button><div className="flex flex-wrap gap-2"><Button type="submit" data-save-draft="true" disabled={busy || uploading} variant="outline"><Save className="h-4 w-4" />{t("noticeAdmin.saveDraft")}</Button><Button type="submit" disabled={busy || uploading} className="bg-amber-500 font-bold text-slate-950 hover:bg-amber-400">{busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}{busy ? t("noticeAdmin.saving") : draft.status === "PUBLISHED" ? t("noticeAdmin.save") : t("noticeAdmin.publish")}</Button></div></div>
      </Card>
      {preview ? <Card className="space-y-3 border-amber-300 p-5 dark:border-amber-900 dark:text-white"><p className="text-xs font-bold uppercase tracking-widest text-amber-700">{t("noticeAdmin.preview")}</p><h3 className="text-2xl font-black">{text(draft.titleEn, draft.titleBn) || "—"}</h3><p className="text-slate-600 dark:text-slate-300">{text(draft.summaryEn, draft.summaryBn)}</p><p className="whitespace-pre-wrap leading-7">{text(draft.bodyEn, draft.bodyBn)}</p>{draft.attachments.length ? <div className="flex flex-wrap gap-3">{draft.attachments.map((attachment) => attachment.kind === "IMAGE" ? <Image key={attachment.url} src={attachment.url} alt={text(attachment.nameEn, attachment.nameBn)} width={480} height={320} unoptimized className="max-h-72 w-auto max-w-full rounded-xl border border-slate-200 object-contain dark:border-slate-700" /> : <a key={attachment.url} href={attachment.url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-amber-300 px-4 py-2 text-sm font-bold text-amber-900 dark:border-amber-800 dark:text-amber-200"><FileText className="h-4 w-4" />{text(attachment.nameEn, attachment.nameBn)}</a>)}</div> : null}{draft.externalLinks.length ? <div className="flex flex-wrap gap-3">{draft.externalLinks.map((link) => <a key={link.url} href={link.url} target="_blank" rel="noreferrer" className="text-sm font-bold text-amber-800 underline dark:text-amber-300">{text(link.labelEn, link.labelBn)}</a>)}</div> : null}</Card> : null}
    </form> : null}

    {section === "categories" ? <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]"><Card className="divide-y divide-slate-200 p-4 dark:divide-slate-800 dark:text-white">{categories.map((category) => <div key={category.slug} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0"><div className="min-w-0 flex-1"><p className="font-bold">{text(category.nameEn, category.nameBn)} {category.isSystem ? <span className="ml-1 text-xs font-medium text-slate-500">· {t("noticeAdmin.systemCategory")}</span> : null}</p><p className="text-xs text-slate-500">{category.slug}</p></div><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={category.isActive} disabled={busy} onChange={(event) => void updateCategory(category, { isActive: event.target.checked })} />{category.isActive ? t("noticeAdmin.categoryActive") : t("noticeAdmin.categoryInactive")}</label>{!category.isSystem ? <Button type="button" variant="outline" className="text-rose-700 dark:text-rose-300" disabled={busy} onClick={() => void deleteCategory(category)}><Trash2 className="h-4 w-4" />{t("noticeAdmin.delete")}</Button> : null}<details className="basis-full"><summary className="cursor-pointer text-sm font-semibold text-amber-800 dark:text-amber-300">{t("noticeAdmin.edit")}</summary><div className="mt-3 grid gap-3 sm:grid-cols-2"><input aria-label={t("noticeAdmin.categoryNameEn")} className={fieldClass} value={category.nameEn} onChange={(event) => setCategories((current) => current.map((item) => item.slug === category.slug ? { ...item, nameEn: event.target.value } : item))} /><input aria-label={t("noticeAdmin.categoryNameBn")} className={fieldClass} value={category.nameBn} onChange={(event) => setCategories((current) => current.map((item) => item.slug === category.slug ? { ...item, nameBn: event.target.value } : item))} /><input aria-label={t("noticeAdmin.categoryOrder")} type="number" className={fieldClass} value={category.sortOrder} onChange={(event) => setCategories((current) => current.map((item) => item.slug === category.slug ? { ...item, sortOrder: Number(event.target.value) } : item))} /><Button type="button" variant="outline" onClick={() => void updateCategory(category, {})}>{t("noticeAdmin.saveCategory")}</Button></div></details></div>)}</Card><Card className="p-5 dark:text-white"><h3 className="font-black">{t("noticeAdmin.addCategory")}</h3><form onSubmit={saveCategory} className="mt-4 space-y-3"><label className="block text-sm font-semibold">{t("noticeAdmin.categorySlug")}<input required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" className={fieldClass} value={newCategory.slug} onChange={(event) => setNewCategory((value) => ({ ...value, slug: event.target.value }))} placeholder="workshop" /></label><label className="block text-sm font-semibold">{t("noticeAdmin.categoryNameEn")}<input required className={fieldClass} value={newCategory.nameEn} onChange={(event) => setNewCategory((value) => ({ ...value, nameEn: event.target.value }))} /></label><label className="block text-sm font-semibold">{t("noticeAdmin.categoryNameBn")}<input required className={fieldClass} value={newCategory.nameBn} onChange={(event) => setNewCategory((value) => ({ ...value, nameBn: event.target.value }))} /></label><label className="block text-sm font-semibold">{t("noticeAdmin.categoryOrder")}<input type="number" min={0} max={1000} className={fieldClass} value={newCategory.sortOrder} onChange={(event) => setNewCategory((value) => ({ ...value, sortOrder: Number(event.target.value) }))} /></label><Button type="submit" disabled={busy} className="bg-amber-500 font-bold text-slate-950"><Plus className="h-4 w-4" />{t("noticeAdmin.addCategory")}</Button></form></Card></div> : null}

    {section === "settings" ? <Card className="max-w-2xl p-5 dark:text-white sm:p-7"><form onSubmit={saveSettings} className="space-y-5"><label className="flex min-h-12 items-center gap-3 rounded-xl border border-slate-200 px-4 py-3 font-semibold dark:border-slate-700"><input type="checkbox" checked={noticeSettings.enabled} onChange={(event) => setNoticeSettings((value) => ({ ...value, enabled: event.target.checked }))} />{t("noticeAdmin.boardEnabled")}</label><label className="block text-sm font-semibold">{t("noticeAdmin.initialCount")}<input type="number" min={1} max={20} className={fieldClass} value={noticeSettings.initialCount} onChange={(event) => setNoticeSettings((value) => ({ ...value, initialCount: Number(event.target.value) }))} /></label><label className="block text-sm font-semibold">{t("noticeAdmin.newDays")}<input type="number" min={1} max={30} className={fieldClass} value={noticeSettings.newIndicatorDays} onChange={(event) => setNoticeSettings((value) => ({ ...value, newIndicatorDays: Number(event.target.value) }))} /></label><Button type="submit" disabled={busy} className="bg-amber-500 font-bold text-slate-950"><Save className="h-4 w-4" />{t("noticeAdmin.save")}</Button></form></Card> : null}
  </div>
}
