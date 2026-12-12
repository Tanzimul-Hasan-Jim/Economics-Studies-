"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { ArrowLeft, BookOpen, ChevronRight, Award, BookOpenCheck, GraduationCap, Landmark, Sparkles, type LucideIcon } from "lucide-react"

import { BookProductCard } from "@/components/book-product-card"
import { useLanguage } from "@/components/language-provider"
import { academicLevelLabel, normalizeAcademicLevel, type AcademicLevel } from "@/lib/academic-level"
import { topStudentClasses, academicLevelForTopStudentClass, type TopStudentClass } from "@/lib/course-audience"

export type BookShelfEntry = {
  id: string
  title: string
  author: string
  category: string
  level: string
  edition: string
  image: string
  price: number
  discount: number
}

type BooksPageContentProps = {
  books: BookShelfEntry[]
  isDemo: boolean
  hasUnpublishedBooks: boolean
  selectedLevel?: string
  academicLevelCounts: Record<AcademicLevel, number>
}

const classIcons: Record<TopStudentClass, LucideIcon> = { HSC: GraduationCap, SSC: BookOpenCheck, Honours: Landmark, Masters: Award }

const demoTitles: Record<string, string> = {
  "demo-economics-basics": "Economics Made Simple",
  "demo-bangladesh-economy": "Bangladesh Economy",
  "demo-research-toolkit": "Research Methods: A Practical Guide",
}

export function BooksPageContent({ books, isDemo, hasUnpublishedBooks, selectedLevel, academicLevelCounts }: BooksPageContentProps) {
  const router = useRouter()
  const { language, t } = useLanguage()
  const normalizedLevel = normalizeAcademicLevel(selectedLevel)
  const displayedLevel = normalizedLevel ? academicLevelLabel(normalizedLevel, language) : selectedLevel
  const [visibleBooks, setVisibleBooks] = useState<BookShelfEntry[]>(books)
  const [visibleCount, setVisibleCount] = useState(0)
  const [initialLimit, setInitialLimit] = useState(8)
  const [totalBooks, setTotalBooks] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [initialError, setInitialError] = useState(false)
  const [moreError, setMoreError] = useState(false)
  const [retryKey, setRetryKey] = useState(0)
  const [viewportRevision, setViewportRevision] = useState(0)
  const loadingMoreRef = useRef(false)
  const loadingMoreController = useRef<AbortController | null>(null)

  useEffect(() => {
    const query = window.matchMedia("(max-width: 639px)")
    const updateViewport = () => setViewportRevision((revision) => revision + 1)
    query.addEventListener("change", updateViewport)
    return () => query.removeEventListener("change", updateViewport)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    loadingMoreController.current?.abort()
    loadingMoreController.current = null
    loadingMoreRef.current = false
    setLoadingMore(false)
    const limit = window.matchMedia("(max-width: 639px)").matches ? 4 : 8
    setInitialLimit(limit)
    setVisibleBooks([])
    setVisibleCount(0)
    setTotalBooks(0)
    setLoading(true)
    setInitialError(false)
    const params = new URLSearchParams({ limit: String(limit), offset: "0" })
    if (selectedLevel) params.set("level", selectedLevel)
    fetch(`/api/catalog/books?${params}`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Catalog request failed")
        return await response.json() as { items: BookShelfEntry[]; total: number }
      })
      .then((result) => {
        setVisibleBooks(result.items)
        setVisibleCount(result.items.length)
        setTotalBooks(result.total)
      })
      .catch(() => { if (!controller.signal.aborted) setInitialError(true) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => {
      controller.abort()
      loadingMoreController.current?.abort()
    }
  }, [selectedLevel, retryKey, viewportRevision])

  async function loadMoreBooks() {
    if (loadingMoreRef.current || visibleCount >= totalBooks) return
    if (visibleCount < visibleBooks.length) {
      setVisibleCount((current) => Math.min(current + initialLimit, visibleBooks.length))
      return
    }
    loadingMoreRef.current = true
    const controller = new AbortController()
    loadingMoreController.current = controller
    setLoadingMore(true)
    setMoreError(false)
    const params = new URLSearchParams({ limit: String(initialLimit), offset: String(visibleBooks.length) })
    if (selectedLevel) params.set("level", selectedLevel)
    try {
      const response = await fetch(`/api/catalog/books?${params}`, { cache: "no-store", signal: controller.signal })
      if (!response.ok) throw new Error("Catalog request failed")
      const result = await response.json() as { items: BookShelfEntry[]; total: number }
      setTotalBooks(result.total)
      setVisibleBooks((current) => {
        const existingIds = new Set(current.map((book) => book.id))
        return [...current, ...result.items.filter((book) => !existingIds.has(book.id))]
      })
      const existingIds = new Set(visibleBooks.map((book) => book.id))
      setVisibleCount((current) => current + result.items.filter((book) => !existingIds.has(book.id)).length)
    } catch {
      if (!controller.signal.aborted) setMoreError(true)
    } finally {
      if (!controller.signal.aborted) {
        loadingMoreRef.current = false
        loadingMoreController.current = null
        setLoadingMore(false)
      }
    }
  }

  function showInitialBooks() {
    setVisibleCount(initialLimit)
  }

  return (
    <main className="min-h-screen bg-[#f7f6f2] px-4 py-8 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:px-8">
      <div className="mx-auto max-w-7xl">
        <Link href="/courses" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-slate-950 dark:text-slate-300 dark:hover:text-white">
          <ArrowLeft className="h-4 w-4" />{t("books.backToCourses")}
        </Link>
        <header className="mb-8 mt-7 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6 dark:border-slate-800">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-indigo-700 dark:text-indigo-300">{t("books.shelfLabel")}</p>
            <h1 className="mt-2 font-serif text-4xl font-black tracking-tight sm:text-5xl">{t("books.title")}</h1>
            <p className="mt-3 max-w-2xl text-slate-600 dark:text-slate-300">{t("books.description")}</p>
          </div>
          {displayedLevel ? <span className="rounded-full bg-indigo-50 px-4 py-2 text-sm font-bold text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">{displayedLevel}</span> : null}
        </header>

        <section aria-labelledby="book-quick-select-heading" className="mb-7">
          <h2 id="book-quick-select-heading" className="mb-3 flex items-center gap-2 text-lg font-extrabold"><Sparkles aria-hidden="true" className="h-5 w-5 text-amber-500" />{t("catalog.quickSelect")}</h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {topStudentClasses.map((level) => {
              const Icon = classIcons[level]
              const code = academicLevelForTopStudentClass(level)
              const count = academicLevelCounts[code]
              return <Link key={level} href={`/books?level=${encodeURIComponent(code)}`} className={`quick-select-card quick-select-card--${level.toLowerCase()} flex min-h-[76px] items-center gap-2.5 rounded-xl p-2.5 text-[#071B36] transition sm:min-h-[84px] sm:gap-3 sm:p-3`}>
                <span className={`quick-select-icon quick-select-icon--${level.toLowerCase()}`}><Icon aria-hidden="true" className="h-5 w-5 sm:h-6 sm:w-6" /></span>
                <span className="min-w-0 flex-1"><span className="quick-select-title block text-sm font-extrabold sm:text-base">{academicLevelLabel(code, language)}</span><span className="quick-select-count mt-0.5 block text-xs font-medium">{new Intl.NumberFormat(language === "bn" ? "bn-BD" : "en-BD").format(count)} {language === "bn" ? "টি বই" : count === 1 ? "book" : "books"}</span></span>
                <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 opacity-90" />
              </Link>
            })}
          </div>
        </section>

        {isDemo ? (
          <div className="mb-5 rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-3 text-sm text-indigo-950 dark:border-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-100">
            <strong>{t("books.sampleShelf")}</strong> {t("books.sampleShelfInfo")} {t("books.sampleShelfAdmin")}
          </div>
        ) : hasUnpublishedBooks && !loading && totalBooks === 0 ? (
          <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
            {t("books.savedUnpublished")} {t("books.catalogWhenPublished")}
          </div>
        ) : null}

        {loading ? (
          <div className="grid justify-items-center grid-cols-1 gap-x-3 gap-y-5 min-[360px]:grid-cols-2 sm:grid-cols-3 sm:gap-x-5 sm:gap-y-6 lg:grid-cols-4 xl:grid-cols-5" aria-label={t("catalog.loading")}>
            {Array.from({ length: initialLimit }, (_, index) => <div key={index} className="h-[280px] w-full max-w-[220px] animate-pulse rounded-xl bg-slate-200/70 dark:bg-slate-800" />)}
          </div>
        ) : initialError ? (
          <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-100">
            <p>{t("catalog.loadMoreError")}</p>
            <button type="button" onClick={() => setRetryKey((value) => value + 1)} className="mt-3 rounded-full bg-rose-800 px-4 py-2 font-semibold text-white">{t("catalog.retry")}</button>
          </div>
        ) : visibleBooks.length ? (
          <>
          <p className="mb-4 text-sm text-slate-600 dark:text-slate-300" role="status" aria-live="polite">{t("books.showingCount", { shown: new Intl.NumberFormat(language === "bn" ? "bn-BD" : "en-BD").format(visibleCount), total: new Intl.NumberFormat(language === "bn" ? "bn-BD" : "en-BD").format(totalBooks) })}</p>
          <div className="grid justify-items-center grid-cols-1 gap-x-3 gap-y-5 min-[360px]:grid-cols-2 sm:grid-cols-3 sm:gap-x-5 sm:gap-y-6 lg:grid-cols-4 xl:grid-cols-5">
            {visibleBooks.slice(0, visibleCount).map((book) => (
              <BookProductCard
                key={book.id}
                id={book.id}
                title={isDemo && language === "en" ? demoTitles[book.id] ?? book.title : book.title}
                author={book.author}
                category={book.category}
                level={book.level}
                edition={book.edition}
                image={book.image}
                price={Math.round(book.price * (100 - book.discount) / 100)}
                language={language}
                isDemo={isDemo}
              />
            ))}
          </div>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-2.5">
            {moreError ? <div role="alert" className="w-full text-center text-sm text-rose-700 dark:text-rose-300">{t("catalog.loadMoreError")}</div> : null}
            {visibleCount < totalBooks && !moreError ? <button type="button" onClick={() => void loadMoreBooks()} disabled={loadingMore} className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#D4AF57] px-5 py-2.5 text-sm font-bold text-[#071B36] transition hover:bg-[#e2bf68] disabled:cursor-wait disabled:opacity-70">{loadingMore ? t("catalog.loadingMore") : t("catalog.viewMoreBooks")}</button> : null}
            <button type="button" onClick={() => router.push("/books")} className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#A77B18] px-5 py-2.5 text-sm font-semibold text-[#73530C] transition hover:bg-[#D4AF57]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF57] dark:border-[#D4AF57] dark:text-[#F1D58C] dark:hover:bg-[#D4AF57]/10">{t("catalog.exploreAllBooks")}</button>
            {moreError ? <button type="button" onClick={() => void loadMoreBooks()} className="inline-flex min-h-11 items-center justify-center rounded-full border border-rose-300 px-5 py-2.5 text-sm font-semibold text-rose-800 dark:border-rose-800 dark:text-rose-200">{t("catalog.retry")}</button> : null}
          </div>
          {visibleCount > initialLimit ? <div className="mt-2 flex justify-center"><button type="button" onClick={showInitialBooks} className="inline-flex min-h-9 items-center justify-center rounded-full px-4 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white">{t("catalog.showLess")}</button></div> : null}
          </>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-14 text-center dark:border-slate-700 dark:bg-slate-900">
            <BookOpen className="mx-auto h-10 w-10 text-indigo-700 dark:text-indigo-300" />
            <h2 className="mt-4 font-serif text-2xl font-bold">
              {normalizedLevel ? t("books.emptyLevel", { level: displayedLevel ?? "" }) : hasUnpublishedBooks ? t("books.emptyUnpublished") : t("books.preparing")}
            </h2>
          </div>
        )}
      </div>
    </main>
  )
}
