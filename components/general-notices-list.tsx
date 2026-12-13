"use client"

import { useEffect, useRef, useState } from "react"
import { LoaderCircle, Search } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useLanguage } from "@/components/language-provider"
import { NoticeCards, type NoticeCardData } from "@/components/general-notice-board-section"

type Category = { slug: string; nameEn: string; nameBn: string }
type NoticeResponse = { items: NoticeCardData[]; total: number; categories: Category[] }

const PAGE_SIZE = 12

export function GeneralNoticesList({ initialItems, initialTotal, initialCategories, newIndicatorDays }: { initialItems: NoticeCardData[]; initialTotal: number; initialCategories: Category[]; newIndicatorDays: number }) {
  const { language, t } = useLanguage()
  const [items, setItems] = useState(initialItems)
  const [total, setTotal] = useState(initialTotal)
  const [categories, setCategories] = useState(initialCategories)
  const [query, setQuery] = useState("")
  const [category, setCategory] = useState("")
  const [loading, setLoading] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState("")
  const [retry, setRetry] = useState(0)
  const moreLock = useRef(false)
  const first = useRef(true)

  useEffect(() => {
    if (first.current) { first.current = false; return }
    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      setLoading(true)
      setError("")
      try {
        const params = new URLSearchParams({ take: String(PAGE_SIZE), q: query, category })
        const response = await fetch(`/api/public/notices?${params}`, { signal: controller.signal })
        const result = await response.json() as NoticeResponse
        if (!response.ok) throw new Error("load")
        setItems(result.items); setTotal(result.total); setCategories(result.categories)
      } catch {
        if (!controller.signal.aborted) setError(t("noticeBoard.loadError"))
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }, 250)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [query, category, retry, t])

  async function loadMore() {
    if (moreLock.current || items.length >= total) return
    moreLock.current = true; setLoadingMore(true); setError("")
    try {
      const params = new URLSearchParams({ take: String(PAGE_SIZE), skip: String(items.length), q: query, category })
      const response = await fetch(`/api/public/notices?${params}`)
      const result = await response.json() as NoticeResponse
      if (!response.ok) throw new Error("load")
      setItems((current) => {
        const known = new Set(current.map((item) => item.id))
        return [...current, ...result.items.filter((item) => !known.has(item.id))]
      })
      setTotal(result.total); setCategories(result.categories)
    } catch {
      setError(t("noticeBoard.loadError"))
    } finally {
      setLoadingMore(false); moreLock.current = false
    }
  }

  const inputClass = "min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-200 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:focus:ring-amber-900"
  return <div className="space-y-6">
    <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:grid-cols-[1fr_minmax(220px,0.5fr)]">
      <label className="relative block"><span className="sr-only">{t("noticeBoard.search")}</span><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("noticeBoard.searchPlaceholder")} className={`${inputClass} pl-9`} /></label>
      <label><span className="sr-only">{t("noticeBoard.allCategories")}</span><select value={category} onChange={(event) => setCategory(event.target.value)} className={inputClass}><option value="">{t("noticeBoard.allCategories")}</option>{categories.map((item) => <option key={item.slug} value={item.slug}>{language === "bn" ? item.nameBn : item.nameEn}</option>)}</select></label>
    </div>
    <div className="flex min-h-6 items-center justify-between gap-3 text-sm text-slate-600 dark:text-slate-300" aria-live="polite"><span>{t("noticeBoard.showing", { shown: items.length, total })}</span>{loading ? <span className="inline-flex items-center gap-2"><LoaderCircle className="h-4 w-4 animate-spin" />{t("noticeBoard.loading")}</span> : null}</div>
    {error ? <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200"><span>{error}</span><Button variant="outline" onClick={() => { setError(""); setRetry((value) => value + 1) }}>{t("catalog.retry")}</Button></div> : null}
    {items.length ? <NoticeCards items={items} newIndicatorDays={newIndicatorDays} /> : <p className="rounded-2xl border border-dashed border-slate-300 p-7 text-center text-slate-600 dark:border-slate-700 dark:text-slate-300">{total ? t("noticeBoard.noResults") : t("noticeBoard.empty")}</p>}
    {items.length < total ? <div className="flex justify-center"><Button onClick={() => loadMore()} disabled={loadingMore || loading} className="min-h-11 bg-amber-600 px-6 font-bold text-slate-950 hover:bg-amber-500 dark:text-slate-950">{loadingMore ? <><LoaderCircle className="h-4 w-4 animate-spin" />{t("noticeBoard.loading")}</> : t("noticeBoard.loadMore")}</Button></div> : null}
  </div>
}
