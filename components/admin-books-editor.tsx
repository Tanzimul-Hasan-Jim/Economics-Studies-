"use client"

import { useEffect, useState } from "react"
import { BookOpen, LoaderCircle, Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { BookCover } from "@/components/book-cover"
import { useLanguage } from "@/components/language-provider"
import { academicLevelLabel, academicLevels, isAcademicLevel } from "@/lib/academic-level"
import { useOperationFeedback } from "@/components/operation-feedback"
import { apiOperationError } from "@/lib/api-error"

type Book = { id: string; title: string; author: string; description: string; category: string; level: string; needsAcademicLevelReview?: boolean; edition: string; language: string; format: "Printed" | "Digital" | "Both"; price: number; discount: number; rating: number; reviewCount: number; inStock: boolean; image: string; pdfUrl: string; published: boolean }
const blank = (): Book => ({ id: crypto.randomUUID(), title: "", author: "", description: "", category: "Economics", level: "", edition: "", language: "বাংলা", format: "Digital", price: 0, discount: 0, rating: 0, reviewCount: 0, inStock: true, image: "", pdfUrl: "", published: false })
const input = "mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-cyan-400 dark:focus:ring-cyan-900"
function bookPayload(book: Book) {
  const saved = { ...book }
  delete saved.needsAcademicLevelReview
  return saved
}

export function AdminBooksEditor() {
  const { language, t } = useLanguage()
  const feedback = useOperationFeedback()
  const [books, setBooks] = useState<Book[]>([]); const [loading, setLoading] = useState(true); const [saving, setSaving] = useState(false); const [message, setMessage] = useState(""); const [error, setError] = useState("")
  useEffect(() => { fetch("/api/admin/books").then(async (r) => { if (!r.ok) throw new Error(t("admin.books.loadError")); setBooks((await r.json() as { books: Book[] }).books) }).catch(() => setError(t("admin.books.loadError"))).finally(() => setLoading(false)) }, [t])
  function update(id: string, patch: Partial<Book>) { setBooks((current) => current.map((b) => b.id === id ? { ...b, ...patch } : b)) }
  async function save(event: React.FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError("")
    setMessage("")
    try {
      const response = await fetch("/api/admin/books", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ books: books.map(bookPayload) }) })
      const result = await response.json().catch(() => null) as { books?: Book[]; error?: string; issues?: unknown } | null
      if (!response.ok) throw apiOperationError(result?.error || t("admin.books.saveError"), { issues: result?.issues })
      if (!result || !Array.isArray(result.books)) throw new Error(t("admin.books.confirmationMissing"))
      setBooks(result.books)
      const unpublishedCount = result.books.filter((book) => !book.published).length
      setMessage(unpublishedCount ? t("admin.books.savedUnpublished", { count: unpublishedCount }) : t("admin.books.saved"))
      feedback.showSuccess()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("admin.books.saveError"))
      feedback.showError(cause, { fallback: t("admin.books.saveError") })
    } finally {
      setSaving(false)
    }
  }
  if (loading) return <div className="flex justify-center py-16 text-slate-500 dark:text-slate-300"><LoaderCircle className="mr-2 h-5 w-5 animate-spin"/>{t("admin.books.loading")}</div>
  return <form onSubmit={save} className="space-y-5 text-slate-900 dark:text-slate-100"><header className="flex items-end justify-between gap-3"><div><h2 className="text-2xl font-black">{t("admin.books.title")}</h2><p className="text-sm text-slate-600 dark:text-slate-300">{t("admin.books.intro")}</p><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t("admin.books.publishHelp")}</p></div><Button type="button" variant="outline" onClick={() => { setMessage(""); setBooks((a) => [...a, blank()]) }}><Plus className="mr-2 h-4 w-4"/>{t("admin.books.add")}</Button></header>{error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-rose-950/50 dark:text-rose-200">{error}</p>}{message && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-200">{message}</p>}{books.length ? books.map((b) => <Card key={b.id} className="space-y-4 border-slate-200 bg-white p-4 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"><div className="grid gap-3 sm:grid-cols-2"><label className="text-sm font-medium">{t("admin.books.bookTitle")}<input required className={input} value={b.title} onChange={(e) => update(b.id, { title: e.target.value })}/></label><label className="text-sm font-medium">{t("admin.books.author")}<input className={input} value={b.author} onChange={(e) => update(b.id, { author: e.target.value })}/></label><label className="text-sm font-medium">{t("admin.books.category")}<input className={input} value={b.category} onChange={(e) => update(b.id, { category: e.target.value })}/></label><label className="text-sm font-medium">{t("admin.books.academicLevel")}<select required aria-label={t("admin.books.academicLevel")} className={input} value={isAcademicLevel(b.level) ? b.level : ""} onChange={(e) => update(b.id, { level: e.target.value, needsAcademicLevelReview: false })}><option value="" disabled>{t("admin.books.selectAcademicLevel")}</option>{academicLevels.map((academicLevel) => <option key={academicLevel} value={academicLevel}>{academicLevelLabel(academicLevel, language)}</option>)}</select>{b.needsAcademicLevelReview ? <span role="status" className="mt-1 block text-xs font-medium text-amber-800 dark:text-amber-300">{t("admin.books.legacyAcademicLevelNeedsReview")}{b.level ? `: ${b.level}` : `: ${t("admin.books.missingAcademicLevel")}`}</span> : null}</label><label className="text-sm font-medium">{t("admin.books.edition")}<input className={input} value={b.edition} onChange={(e) => update(b.id, { edition: e.target.value })}/></label><label className="text-sm font-medium">{t("admin.books.language")}<input className={input} value={b.language} onChange={(e) => update(b.id, { language: e.target.value })}/></label><label className="text-sm font-medium">{t("admin.books.price")}<input required type="number" min="0" className={input} value={b.price} onChange={(e) => update(b.id, { price: Number(e.target.value) })}/></label><label className="text-sm font-medium">{t("admin.books.discount")}<input type="number" min="0" max="100" className={input} value={b.discount} onChange={(e) => update(b.id, { discount: Number(e.target.value) })}/></label><label className="text-sm font-medium">{t("admin.books.ratingOptional")}<input type="number" min="0" max="5" step="0.1" className={input} value={b.rating} onChange={(e) => update(b.id, { rating: Number(e.target.value) })}/></label><label className="text-sm font-medium">{t("admin.books.ratingCount")}<input type="number" min="0" className={input} value={b.reviewCount} onChange={(e) => update(b.id, { reviewCount: Number(e.target.value) })}/></label><label className="flex items-center gap-2 text-sm font-medium sm:col-span-2"><input type="checkbox" checked={b.inStock} onChange={(e) => update(b.id, { inStock: e.target.checked })}/>{t("admin.books.available")}</label><div className="space-y-2 sm:col-span-2"><label className="block text-sm font-medium">{t("admin.books.coverLink")}<input type="url" placeholder="https://drive.google.com/file/d/…/view" className={input} value={b.image} onChange={(e) => update(b.id, { image: e.target.value })}/></label><p className="text-xs leading-5 text-slate-500 dark:text-slate-400">{t("admin.books.coverHelp")}</p>{b.image ? <BookCover title={b.title || "Book title"} author={b.author} category={b.category} level={b.level} edition={b.edition} image={b.image} size="preview" /> : null}</div><label className="text-sm font-medium sm:col-span-2">{t("admin.books.pdfLink")}<input required type="url" placeholder="https://drive.google.com/file/d/…/view" className={input} value={b.pdfUrl} onChange={(e) => update(b.id, { pdfUrl: e.target.value })}/></label></div><label className="block text-sm font-medium">{t("admin.books.description")}<textarea required rows={4} className={input} value={b.description} onChange={(e) => update(b.id, { description: e.target.value })}/></label><div className="flex justify-between"><label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={b.published} onChange={(e) => update(b.id, { published: e.target.checked })}/>{t("admin.books.publish")}</label><Button type="button" variant="outline" className="text-rose-700" onClick={() => { setMessage(""); setBooks((a) => a.filter((x) => x.id !== b.id)) }}><Trash2 className="mr-2 h-4 w-4"/>{t("admin.books.remove")}</Button></div></Card>) : <Card className="border-slate-200 bg-white p-10 text-center text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"><BookOpen className="mx-auto mb-3"/>{t("admin.books.empty")}</Card>}<Button disabled={saving} className="bg-slate-950 text-white">{saving ? t("admin.books.saving") : t("admin.books.save")}</Button></form>
}
