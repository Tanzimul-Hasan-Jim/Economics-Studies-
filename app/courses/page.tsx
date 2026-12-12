"use client"

import Link from "next/link"
import { useEffect, useMemo, useRef, useState } from "react"
import { Award, ArrowRight, BookOpenCheck, CalendarDays, Clock3, Filter, GraduationCap, Landmark, Radio, Search, Sparkles, Star, Users, ChevronRight, type LucideIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { CourseArtwork } from "@/components/course-artwork"
import { BookProductCard } from "@/components/book-product-card"
import { Input } from "@/components/ui/input"
import { matchesTopStudentClass, topStudentClassForLevel, topStudentClasses, type TopStudentClass } from "@/lib/course-audience"
import type { ManagedCourse } from "@/lib/course-store"
import { RevealSection } from "@/components/reveal-section"
import { useLanguage } from "@/components/language-provider"
import { resolveLocalizedField, type LocalizedText } from "@/lib/i18n/types"
import { defaultLandingPageSettings, getVisibleShowcaseItems, type HeroShowcaseItem } from "@/lib/landing-page"
import { YoutubeCommunitySection } from "@/components/youtube-community-section"
const levels = ["All", "Beginner", "Intermediate", "Advanced"]
type CourseSort = "recommended" | "popular" | "rating" | "price-low"
type TopClass = TopStudentClass
type CatalogContentMode = "all" | "courses" | "books"
type CatalogFilterVisibility = { showClassFilter: boolean; showLevelFilter: boolean }
type CatalogBook = { id: string; title: string; author: string; category: string; level: string; edition: string; format: "Printed" | "Digital" | "Both"; price: number; discount: number; image: string; inStock: boolean; rating: number; reviewCount: number }
type CatalogSettings = CatalogFilterVisibility & { localizedContent?: Record<string, LocalizedText>; heroShowcase?: typeof defaultLandingPageSettings.heroShowcase; books?: CatalogBook[] }
type CourseCatalogResponse = { items: ManagedCourse[]; total: number; totalCourses: number; classCounts: Record<TopClass, number>; categories: Array<{ value: string; localized?: LocalizedText }>; studentLevels: string[] }
const topClassIcons: Record<TopClass, LucideIcon> = { HSC: GraduationCap, SSC: BookOpenCheck, Honours: Landmark, Masters: Award }
type Translate = ReturnType<typeof useLanguage>["t"]
type CatalogMessageKey = Parameters<Translate>[0]
const termKeys: Record<string, CatalogMessageKey> = {
  Economics: "catalog.subject.economics", Microeconomics: "catalog.subject.microeconomics", Macroeconomics: "catalog.subject.macroeconomics",
  "International Economics": "catalog.subject.international", "Development Economics": "catalog.subject.development", "Research Methods": "catalog.subject.research", "Public Finance & Policy": "catalog.subject.publicFinance",
  SSC: "catalog.class.ssc", HSC: "catalog.class.hsc", Honours: "catalog.class.honours", Masters: "catalog.class.masters",
  Beginner: "catalog.level.beginner", Intermediate: "catalog.level.intermediate", Advanced: "catalog.level.advanced",
}
function formatBatchStart(course: Pick<ManagedCourse, "kickoffAt" | "batch">, language: "en" | "bn", t: Translate) {
  let startDate = course.kickoffAt ? new Date(course.kickoffAt) : null
  if (!startDate || Number.isNaN(startDate.getTime())) {
    const batchDate = course.batch.match(/^starts?\s+(.+)$/i)?.[1]
    startDate = batchDate ? new Date(batchDate) : null
  }
  if (!startDate || Number.isNaN(startDate.getTime())) return t("catalog.upcomingBatch")
  const options: Intl.DateTimeFormatOptions = { timeZone: "Asia/Dhaka", day: "numeric", month: "long" }
  return new Intl.DateTimeFormat(language === "bn" ? "bn-BD" : "en-BD", options).format(startDate)
}
function formatCourseCount(count: number, language: "en" | "bn", t: Translate) {
  const amount = new Intl.NumberFormat(language === "bn" ? "bn-BD" : "en-BD").format(count)
  return amount + " " + t(count === 1 ? "catalog.courseCount.one" : "catalog.courseCount.other")
}
function formatNumber(value: number, language: "en" | "bn") {
  return value.toLocaleString(language === "bn" ? "bn-BD" : "en-BD")
}
function formatStudentCount(value: number, language: "en" | "bn", t: Translate) {
  return formatNumber(value, language) + " " + t("catalog.studentsEnrolled")
}
function localizedTerm(term: string, language: "en" | "bn", t: Translate) {
  const key = termKeys[term]
  return language === "bn" && key ? t(key) : term
}
function localizedDuration(value: string, language: "en" | "bn", t: Translate) {
  const weeks = value.match(/^(\d+)\s+weeks?$/i)
  if (!weeks) return value
  const amount = new Intl.NumberFormat(language === "bn" ? "bn-BD" : "en-BD").format(Number(weeks[1]))
  return amount + " " + t("catalog.weeks")
}
export default function CoursesPage() {
  const { language, t } = useLanguage()
  const [courseItems, setCourseItems] = useState<ManagedCourse[]>([])
  const [visibleCourseCount, setVisibleCourseCount] = useState(0)
  const [courseTotal, setCourseTotal] = useState(0)
  const [classCounts, setClassCounts] = useState<Record<TopClass, number>>({ HSC: 0, SSC: 0, Honours: 0, Masters: 0 })
  const [categoryOptions, setCategoryOptions] = useState<CourseCatalogResponse["categories"]>([])
  const [studentLevels, setStudentLevels] = useState<string[]>([])
  const [query, setQuery] = useState("")
  const [selectedClass, setSelectedClass] = useState<TopClass | null>(null)
  const [contentMode, setContentMode] = useState<CatalogContentMode>("all")
  const [category, setCategory] = useState("All")
  const [studentLevel, setStudentLevel] = useState("All")
  const [level, setLevel] = useState("All")
  const [sort, setSort] = useState<CourseSort>("recommended")
  const [pageSize, setPageSize] = useState(8)
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [catalogError, setCatalogError] = useState("")
  const [loadingMore, setLoadingMore] = useState(false)
  const [loadMoreError, setLoadMoreError] = useState(false)
  const [viewportRevision, setViewportRevision] = useState(0)
  const [retryKey, setRetryKey] = useState(0)
  const [catalogFilterVisibility, setCatalogFilterVisibility] = useState<CatalogFilterVisibility>({ showClassFilter: true, showLevelFilter: true })
  const [landingCopy, setLandingCopy] = useState<Record<string, LocalizedText>>({})
  const [heroShowcase, setHeroShowcase] = useState(defaultLandingPageSettings.heroShowcase)
  const [books, setBooks] = useState<CatalogBook[]>([])
  const catalogRef = useRef<HTMLDivElement>(null)
  const initialUrlFiltersApplied = useRef(false)
  const loadingMoreRef = useRef(false)
  const loadingMoreController = useRef<AbortController | null>(null)

  useEffect(() => {
    try {
      window.localStorage.removeItem("saved-courses")
    } catch {
      // Storage can be disabled; the catalog does not depend on saved courses.
    }
    fetch("/api/catalog-settings", { cache: "no-store" })
      .then(async (response) => response.ok ? await response.json() as CatalogSettings : null)
      .catch(() => null)
      .then((settings) => {
        if (settings) {
          setCatalogFilterVisibility(settings)
          setLandingCopy(settings.localizedContent ?? {})
          setBooks(settings.books ?? [])
          if (settings.heroShowcase?.items?.length) setHeroShowcase(settings.heroShowcase)
        }
      })
  }, [t])

  useEffect(() => {
    const query = window.matchMedia("(max-width: 639px)")
    const updateViewport = () => setViewportRevision((revision) => revision + 1)
    query.addEventListener("change", updateViewport)
    return () => query.removeEventListener("change", updateViewport)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const limit = window.matchMedia("(max-width: 639px)").matches ? 4 : 8
    setPageSize(limit)
    setCourseItems([])
    setVisibleCourseCount(0)
    setCourseTotal(0)
    setCatalogLoading(true)
    setCatalogError("")
    setLoadMoreError(false)
    loadingMoreRef.current = false
    loadingMoreController.current?.abort()
    setLoadingMore(false)
    const params = new URLSearchParams({ limit: String(limit), offset: "0", q: query, category, studentLevel, level, sort })
    if (selectedClass) params.set("class", selectedClass)
    const timeout = window.setTimeout(() => {
      fetch(`/api/catalog/courses?${params}`, { cache: "no-store", signal: controller.signal })
        .then(async (response) => {
          if (!response.ok) throw new Error(t("catalog.loadError"))
          return await response.json() as CourseCatalogResponse
        })
        .then((result) => {
          setCourseItems(result.items)
          setVisibleCourseCount(result.items.length)
          setCourseTotal(result.total)
          setClassCounts(result.classCounts)
          setCategoryOptions(result.categories)
          setStudentLevels(result.studentLevels)
          if (!initialUrlFiltersApplied.current) {
            initialUrlFiltersApplied.current = true
            const url = new URL(window.location.href)
            const requestedCategory = url.searchParams.get("category")
            const requestedStudentLevel = url.searchParams.get("studentLevel")
            if (requestedCategory && result.categories.some((item) => item.value === requestedCategory)) setCategory(requestedCategory)
            if (requestedStudentLevel && result.studentLevels.includes(requestedStudentLevel)) {
              setStudentLevel(requestedStudentLevel)
              setSelectedClass(topStudentClassForLevel(requestedStudentLevel))
            }
          }
        })
        .catch((cause: unknown) => {
          if (!controller.signal.aborted) setCatalogError(cause instanceof Error ? cause.message : t("catalog.loadError"))
        })
        .finally(() => { if (!controller.signal.aborted) setCatalogLoading(false) })
    }, query.trim() ? 250 : 0)
    return () => {
      window.clearTimeout(timeout)
      controller.abort()
      loadingMoreController.current?.abort()
    }
  }, [category, level, query, retryKey, selectedClass, sort, studentLevel, t, viewportRevision])

  useEffect(() => {
    if (catalogLoading || (!query.trim() && !selectedClass)) return
    const timer = window.setTimeout(() => {
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      catalogRef.current?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" })
    }, 450)
    return () => window.clearTimeout(timer)
  }, [catalogLoading, query, selectedClass])

  const categories = useMemo(() => ["All", ...categoryOptions.map((item) => item.value)], [categoryOptions])
  function localizedCategory(categoryName: string) {
    const option = categoryOptions.find((item) => item.value === categoryName)
    return resolveLocalizedField(option?.localized, language, categoryName, categoryName || "General")
  }
  function landingText(key: string, fallback: string) {
    return resolveLocalizedField(landingCopy[key], language, fallback, fallback)
  }
  const importantUpdate = useMemo<HeroShowcaseItem | null>(() => {
    const items = [
      ...getVisibleShowcaseItems(heroShowcase.items, "left"),
      ...getVisibleShowcaseItems(heroShowcase.items, "right"),
    ]
    return [...new Map(items.map((item) => [item.id, item])).values()]
      .filter((item) => item.category === "important-update" && item.type === "text" && !item.id.startsWith("default-"))
      .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id))[0] ?? null
  }, [heroShowcase])

  function selectTopClass(topClass: TopClass) {
    setSelectedClass((current) => current === topClass && contentMode === "all" ? null : topClass)
    setContentMode("all")
    setStudentLevel("All")
    const url = new URL(window.location.href)
    url.searchParams.delete("studentLevel")
    window.history.replaceState(null, "", url)
  }

  function updateStudentLevel(value: string) {
    setStudentLevel(value)
    const url = new URL(window.location.href)
    if (value === "All") url.searchParams.delete("studentLevel")
    else url.searchParams.set("studentLevel", value)
    window.history.replaceState(null, "", url)
  }

  function showAllCourses() {
    setQuery("")
    setCategory("All")
    setSelectedClass(null)
    setContentMode("all")
    updateStudentLevel("All")
    setLevel("All")
    catalogRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  async function loadMoreCourses() {
    if (loadingMoreRef.current || visibleCourseCount >= courseTotal) return
    if (visibleCourseCount < courseItems.length) {
      setVisibleCourseCount((current) => Math.min(current + pageSize, courseItems.length))
      return
    }
    loadingMoreRef.current = true
    const controller = new AbortController()
    loadingMoreController.current = controller
    setLoadingMore(true)
    setLoadMoreError(false)
    const params = new URLSearchParams({ limit: String(pageSize), offset: String(courseItems.length), q: query, category, studentLevel, level, sort })
    if (selectedClass) params.set("class", selectedClass)
    try {
      const response = await fetch(`/api/catalog/courses?${params}`, { cache: "no-store", signal: controller.signal })
      if (!response.ok) throw new Error("Catalog request failed")
      const result = await response.json() as CourseCatalogResponse
      setCourseTotal(result.total)
      setCourseItems((current) => {
        const existingIds = new Set(current.map((course) => course.id))
        return [...current, ...result.items.filter((course) => !existingIds.has(course.id))]
      })
      const existingIds = new Set(courseItems.map((course) => course.id))
      setVisibleCourseCount((current) => current + result.items.filter((course) => !existingIds.has(course.id)).length)
    } catch {
      if (!controller.signal.aborted) setLoadMoreError(true)
    } finally {
      if (!controller.signal.aborted) {
        loadingMoreRef.current = false
        loadingMoreController.current = null
        setLoadingMore(false)
      }
    }
  }

  function showInitialCourses() {
    setVisibleCourseCount(pageSize)
  }

  return (
      <div className="site-catalog-page min-h-screen bg-[#F8F7F4] dark:bg-slate-950">
      <div className="site-catalog mx-auto w-full max-w-screen-2xl px-3 py-5 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
      <RevealSection className="rounded-2xl border border-slate-200 bg-white px-4 py-4 text-slate-950 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 sm:px-6 sm:py-5">
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(260px,360px)] md:items-center md:gap-8">
          <div className="min-w-0">
            <Badge className="border border-[#D4AF57]/50 bg-[#D4AF57]/10 text-[#73530C] dark:text-[#F1D58C]">{landingText("hero.eyebrow", t("catalog.heroBadge"))}</Badge>
            <h1 className="mt-2 max-w-3xl text-2xl font-black tracking-tight text-[#0B1929] dark:text-white sm:text-3xl">{landingText("hero.headline", t("catalog.heroTitle"))}</h1>
            <p className="mt-1.5 max-w-3xl text-sm leading-6 text-slate-600 dark:text-slate-300 sm:text-base">{landingText("hero.description", t("catalog.heroDescription"))}</p>
          </div>
          <div className="relative min-w-0">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-500 dark:text-slate-400" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("catalog.search")}
              aria-label={t("catalog.search")}
              className="h-10 rounded-xl border-slate-300 bg-[#F8F7F4] pl-10 pr-24 text-slate-950 placeholder:text-slate-500 focus-visible:ring-[#D4AF57] dark:border-slate-600 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-400"
            />
            {query ? (
              <button type="button" onClick={() => setQuery("")} className="absolute right-2 top-2 rounded-lg px-2 py-1 text-xs font-bold text-slate-600 hover:bg-slate-200 dark:text-slate-200 dark:hover:bg-slate-700" aria-label={t("catalog.clearSearch")}>{t("catalog.clearSearch")}</button>
            ) : null}
          </div>
        </div>
        {query ? (
          <p role="status" aria-live="polite" className="mt-3 rounded-lg border border-[#D4AF57]/40 bg-[#D4AF57]/10 px-3 py-2 text-sm text-slate-700 dark:text-slate-200">
            {t("catalog.searching")}: <strong className="text-slate-950 dark:text-white">{query}</strong> · {catalogLoading ? t("catalog.finding") : `${formatCourseCount(courseTotal, language, t)} ${t("catalog.found")}`}
          </p>
        ) : null}
      </RevealSection>

      {importantUpdate ? <aside aria-label={language === "bn" ? "গুরুত্বপূর্ণ আপডেট" : "Important Updates"} className="mt-3 flex min-w-0 items-start gap-2.5 rounded-xl border border-[#D4AF57]/40 bg-[#D4AF57]/10 px-3 py-2.5 text-slate-800 dark:text-slate-100 sm:items-center sm:px-4">
        <Sparkles aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#A77B18] dark:text-[#D4AF57] sm:mt-0" />
        <div className="min-w-0 sm:flex sm:flex-wrap sm:items-baseline sm:gap-x-2">
          <span className="text-xs font-extrabold uppercase tracking-wide text-[#73530C] dark:text-[#F1D58C]">{language === "bn" ? "গুরুত্বপূর্ণ আপডেট" : "Important Updates"}</span>
          <strong className="block break-words text-sm sm:inline">{importantUpdate.title[language]}</strong>
          <span className="block break-words text-xs text-slate-600 dark:text-slate-300 sm:inline sm:text-sm">{importantUpdate.description[language]}</span>
        </div>
      </aside> : null}

      <YoutubeCommunitySection />

      <section aria-labelledby="quick-select-heading" className="mt-5">
        <h2 id="quick-select-heading" className="mb-3 flex items-center gap-2 text-lg font-extrabold tracking-tight text-slate-900">
          <Sparkles aria-hidden="true" className="h-5 w-5 text-amber-500" /> {t("catalog.quickSelect")}
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {topStudentClasses.map((name) => {
            const ClassIcon = topClassIcons[name]
            const count = classCounts[name]
            const isSelected = selectedClass === name
            return (
              <button key={name} type="button" onClick={() => selectTopClass(name)} aria-pressed={isSelected} className={`quick-select-card quick-select-card--${name.toLowerCase()} ${isSelected ? "is-selected" : ""} flex min-h-[76px] items-center gap-2.5 rounded-xl p-2.5 text-left text-[#071B36] sm:min-h-[84px] sm:gap-3 sm:p-3`}>
                <span className={`quick-select-icon quick-select-icon--${name.toLowerCase()}`}><ClassIcon aria-hidden="true" className="h-5 w-5 sm:h-6 sm:w-6" /></span>
                <span className="min-w-0 flex-1"><span className="quick-select-title block text-sm font-extrabold sm:text-base">{localizedTerm(name, language, t)}</span><span className="quick-select-count mt-0.5 block text-xs font-medium">{formatCourseCount(count, language, t)}</span></span>
                <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 opacity-90" />
              </button>
            )
          })}
        </div>
        {selectedClass ? (
          <p role="status" aria-live="polite" className="mt-3 rounded-xl border border-cyan-200 bg-cyan-50 px-4 py-2.5 text-sm font-medium text-cyan-950">
            {t("catalog.showing")} <strong>{localizedTerm(selectedClass, language, t)}</strong> · {catalogLoading ? t("catalog.loading") : `${formatCourseCount(courseTotal, language, t)} ${t("catalog.matching")}`}
          </p>
        ) : null}
      </section>

      {contentMode !== "books" ? <RevealSection className="course-filter-glass mt-6 flex flex-col gap-4 rounded-3xl border border-slate-200/80 bg-white/90 p-4 shadow-sm backdrop-blur-sm dark:border-slate-700 dark:bg-slate-900/90 sm:flex-row sm:items-center sm:p-5">
        <div className="flex shrink-0 items-center gap-2 font-semibold text-slate-800">
          <Filter className="h-4 w-4" /> {t("catalog.filter")}
        </div>
        <div className={`grid flex-1 gap-3 sm:grid-cols-2 lg:justify-end ${catalogFilterVisibility.showClassFilter && catalogFilterVisibility.showLevelFilter ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
          {catalogFilterVisibility.showClassFilter ? <label className="text-xs font-semibold text-slate-600">
            {t("catalog.class")}
            <select aria-label={t("catalog.filterClass")} value={studentLevel} onChange={(event) => updateStudentLevel(event.target.value)} className="mt-1.5 block h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-900 outline-none transition focus:border-cyan-500 focus:bg-white focus:ring-2 focus:ring-cyan-100">
              <option value="All">{t("catalog.allClasses")}</option>
              {studentLevels.map((item) => <option key={item} value={item}>{localizedTerm(item, language, t)}</option>)}
            </select>
          </label> : null}
          <label className="text-xs font-semibold text-slate-600">
            {t("catalog.subject")}
            <select aria-label={t("catalog.filterSubject")} value={category} onChange={(event) => setCategory(event.target.value)} className="mt-1.5 block h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-900 outline-none transition focus:border-cyan-500 focus:bg-white focus:ring-2 focus:ring-cyan-100">
              {categories.map((item) => <option key={item} value={item}>{item === "All" ? t("catalog.allSubjects") : localizedCategory(item)}</option>)}
            </select>
          </label>
          {catalogFilterVisibility.showLevelFilter ? <label className="text-xs font-semibold text-slate-600">
            {t("catalog.level")}
            <select aria-label={t("catalog.filterLevel")} value={level} onChange={(event) => setLevel(event.target.value)} className="mt-1.5 block h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-900 outline-none transition focus:border-cyan-500 focus:bg-white focus:ring-2 focus:ring-cyan-100">
              {levels.map((item) => <option key={item} value={item}>{item === "All" ? t("catalog.allLevels") : localizedTerm(item, language, t)}</option>)}
            </select>
          </label> : null}
          <label className="text-xs font-semibold text-slate-600">
            {t("catalog.sort")}
            <select aria-label={t("catalog.sortCourses")} value={sort} onChange={(event) => setSort(event.target.value as CourseSort)} className="mt-1.5 block h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-900 outline-none transition focus:border-cyan-500 focus:bg-white focus:ring-2 focus:ring-cyan-100">
              <option value="recommended">{t("catalog.recommended")}</option>
              <option value="popular">{t("catalog.popular")}</option>
              <option value="rating">{t("catalog.highestRated")}</option>
              <option value="price-low">{t("catalog.priceLow")}</option>
            </select>
          </label>
        </div>
      </RevealSection> : null}

      {contentMode !== "books" ? <div ref={catalogRef} id="course-catalog" className="scroll-mt-28">
      <RevealSection className="mt-9">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-700">{landingText("courses.eyebrow", t("catalog.catalog"))}</p>
            <h2 className="mt-1 text-2xl font-black tracking-tight text-slate-950">{catalogLoading ? t("catalog.finding") : `${selectedClass ? `${selectedClass} \u00b7 ` : studentLevel === "All" ? "" : `${studentLevel} \u00b7 `}${formatCourseCount(courseTotal, language, t)}`}</h2>
          </div>
          {query || category !== "All" || studentLevel !== "All" || selectedClass || level !== "All" ? (
            <button type="button" onClick={() => { setQuery(""); setCategory("All"); setSelectedClass(null); updateStudentLevel("All"); setLevel("All") }} className="text-sm font-semibold text-cyan-800 transition hover:text-cyan-950">
              {t("catalog.clearFilters")}
            </button>
          ) : null}
        </div>
        {catalogLoading ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-2 xl:grid-cols-3" aria-label={t("catalog.loading")}>
            {Array.from({ length: 3 }, (_, index) => (
              <div key={index} className="overflow-hidden rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="h-44 animate-pulse rounded-2xl bg-slate-100" />
                <div className="mt-5 h-4 w-1/3 animate-pulse rounded bg-slate-100" />
                <div className="mt-3 h-6 w-3/4 animate-pulse rounded bg-slate-100" />
                <div className="mt-3 h-4 w-full animate-pulse rounded bg-slate-100" />
                <div className="mt-2 h-4 w-2/3 animate-pulse rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : catalogError ? (
          <div role="alert" className="rounded-3xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
            <p className="font-semibold">{t("catalog.unavailable")}</p>
            <p className="mt-1">{catalogError}</p>
            <button type="button" onClick={() => setRetryKey((value) => value + 1)} className="mt-3 rounded-full bg-rose-800 px-4 py-2 font-semibold text-white transition hover:bg-rose-900">{t("catalog.tryAgain")}</button>
          </div>
        ) : courseItems.length ? (
          <>
          <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-2 xl:grid-cols-3">
            {courseItems.slice(0, visibleCourseCount).map((course) => {
              const localizedTitle = resolveLocalizedField(course.localized?.title, language, course.title, "Course")
              const localizedCourseCategory = resolveLocalizedField(course.localized?.category, language, course.category, "General")
              const localizedDescription = resolveLocalizedField(course.localized?.shortDescription, language, course.shortDescription)
              return (
              <Card key={course.id} className="course-card group flex h-full w-full min-w-0 flex-col overflow-hidden rounded-2xl border-slate-200/80 bg-white shadow-sm sm:rounded-3xl">
                <div className="relative overflow-hidden bg-slate-100">
                  <CourseArtwork compact course={{ title: localizedTitle, category: localizedCourseCategory, image: course.image, artworkVersion: course.artworkVersion }} className="w-full" />
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-2 p-2 sm:gap-3 sm:p-4">
                  <div className="flex min-w-0 flex-wrap items-center justify-between gap-1 text-[11px] text-slate-500 sm:grid sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-2 sm:text-sm">
                    <span className="flex min-w-0 flex-wrap items-center gap-1.5 sm:flex-nowrap sm:gap-2"><Badge className="max-w-full shrink-0 whitespace-nowrap border-teal-200 bg-teal-50 text-teal-900 dark:border-teal-700 dark:bg-teal-950 dark:text-teal-100">{localizedTerm(course.studentLevel, language, t)}</Badge><span className="min-w-0 truncate font-semibold text-cyan-800 dark:text-cyan-300">{localizedCourseCategory}</span></span>
                    {(course.reviewCount ?? 0) > 0 ? <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-amber-50 px-1.5 py-1 text-[10px] font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-200 sm:px-2.5 sm:text-xs">
                      <Star className="h-3 w-3 fill-current" /> {course.reviewCount ? `${course.rating.toFixed(1)} \u00b7 ${course.reviewCount}` : t("catalog.noRatings")}
                    </span> : null}
                  </div>
                  <div>
                    <h3 className="break-words text-sm font-bold leading-5 tracking-tight text-slate-950 sm:text-lg sm:leading-6">{localizedTitle}</h3>
                    {localizedDescription ? <p className="mt-1 hidden line-clamp-3 break-words text-xs leading-4 text-slate-600 sm:block sm:text-sm sm:leading-5">{localizedDescription}</p> : null}
                  </div>
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-medium leading-4 text-slate-500 dark:text-slate-300 sm:text-xs">
                    <CalendarDays aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-cyan-700 dark:text-cyan-300" />
                    <span>{t("catalog.courseStarts")}: <time dateTime={course.kickoffAt || undefined}>{formatBatchStart(course, language, t)}</time></span>
                  </p>
                  <div className="grid min-w-0 grid-cols-2 gap-x-2 gap-y-1 text-[10px] leading-4 text-slate-600 dark:text-slate-300 sm:flex sm:flex-wrap sm:gap-x-2 sm:text-xs">
                    <span className="inline-flex min-w-0 items-center gap-1"><Clock3 aria-hidden="true" className="h-3 w-3 shrink-0" />{localizedDuration(course.duration, language, t)}</span>
                    <span className="inline-flex min-w-0 items-center gap-1"><Radio aria-hidden="true" className="h-3 w-3 shrink-0" />{course.type === "Live" ? t("catalog.live") : course.type === "Recorded" ? t("catalog.recorded") : course.type === "Hybrid" ? t("catalog.hybrid") : course.type}</span>
                    <span className="col-span-2 inline-flex min-w-0 items-center gap-1 sm:col-span-1"><Users aria-hidden="true" className="h-3 w-3 shrink-0" />{formatStudentCount(course.students, language, t)}</span>
                  </div>
                  <div className="mt-auto flex min-w-0 flex-col gap-1.5 border-t border-slate-100 pt-2 sm:flex-row sm:items-center sm:justify-between sm:pt-3">
                    <div>
                      <p className="hidden text-[10px] font-bold uppercase tracking-[0.15em] text-slate-500 sm:block">{t("catalog.courseFee")}</p>
                      <div className="flex flex-wrap items-baseline gap-x-1.5"><p className="text-base font-black text-slate-950 dark:text-white sm:text-lg">{"\u09F3"} {formatNumber(course.finalPrice, language)}</p>{course.discount > 0 ? <><span className="rounded bg-emerald-100 px-1 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{formatNumber(course.discount, language)}% {t("catalog.discountOff")}</span><span className="text-[10px] text-slate-400 line-through">{"\u09F3"} {formatNumber(course.price, language)}</span></> : null}</div>
                    </div>
                    <Button asChild className="h-10 w-full rounded-full bg-slate-950 px-2 text-xs text-white transition group-hover:bg-cyan-700 sm:h-9 sm:w-auto sm:px-3 sm:text-sm">
                      <Link data-ripple href={`/courses/${course.id}`}>{t("catalog.viewCourse")}<ArrowRight className="ml-2 h-4 w-4" /></Link>
                    </Button>
                  </div>
                </div>
              </Card>
              )
            })}
          </div>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
            <p className="w-full text-center text-sm text-slate-600 dark:text-slate-300" role="status" aria-live="polite">{t("catalog.showingCourseCount", { shown: new Intl.NumberFormat(language === "bn" ? "bn-BD" : "en-BD").format(visibleCourseCount), total: new Intl.NumberFormat(language === "bn" ? "bn-BD" : "en-BD").format(courseTotal) })}</p>
            {loadMoreError ? <p role="alert" className="w-full text-center text-sm text-rose-700 dark:text-rose-300">{t("catalog.loadMoreError")}</p> : null}
            {visibleCourseCount < courseTotal && !loadMoreError ? <button type="button" onClick={() => void loadMoreCourses()} disabled={loadingMore} className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#D4AF57] px-5 py-2.5 text-sm font-bold text-[#071B36] transition hover:bg-[#e2bf68] disabled:cursor-wait disabled:opacity-70">{loadingMore ? t("catalog.loadingMore") : t("catalog.viewMoreCourses")}</button> : null}
            <button type="button" onClick={showAllCourses} className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#A77B18] px-5 py-2.5 text-sm font-semibold text-[#73530C] transition hover:bg-[#D4AF57]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF57] dark:border-[#D4AF57] dark:text-[#F1D58C] dark:hover:bg-[#D4AF57]/10">{t("catalog.exploreAllCourses")}</button>
            {loadMoreError ? <button type="button" onClick={() => void loadMoreCourses()} className="inline-flex min-h-11 items-center justify-center rounded-full border border-rose-300 px-5 py-2.5 text-sm font-semibold text-rose-800 dark:border-rose-800 dark:text-rose-200">{t("catalog.retry")}</button> : null}
          </div>
          {visibleCourseCount > pageSize ? <div className="mt-2 flex justify-center"><button type="button" onClick={showInitialCourses} className="inline-flex min-h-9 items-center justify-center rounded-full px-4 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white">{t("catalog.showLess")}</button></div> : null}
          </>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-600">
            {selectedClass
              ? classCounts[selectedClass] > 0
                ? t("catalog.noClassMatches", { class: localizedTerm(selectedClass, language, t) })
                : t("catalog.noClassCourses", { class: localizedTerm(selectedClass, language, t) })
              : t("catalog.noMatches")}
          </div>
        )}
      </RevealSection>
      </div> : null}
      {contentMode !== "courses" && (books.length > 0 || contentMode === "books") ? <RevealSection className="mt-12 border-t border-slate-200 pt-10 dark:border-slate-800">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-700 dark:text-cyan-300">{language === "bn" ? "বইয়ের সংগ্রহ" : "From our bookshelf"}</p>
            <h2 className="mt-1 text-2xl font-black tracking-tight text-slate-950 dark:text-white">{language === "bn" ? "পড়াশোনার জন্য বই" : "Books for your studies"}</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{language === "bn" ? "কোর্সের পাশাপাশি বইও দেখে নিন।" : "Explore books alongside your courses."}</p>
          </div>
          <Button asChild variant="outline" className="rounded-full dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
            <Link href="/books">{language === "bn" ? "সব বই দেখুন" : "View all books"}<ArrowRight className="ml-2 h-4 w-4" /></Link>
          </Button>
        </div>
        <div className="grid justify-items-center grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
          {books.filter((book) => !selectedClass || matchesTopStudentClass(book.level, selectedClass)).slice(0, 4).map((book) => <BookProductCard key={book.id} id={book.id} title={book.title} author={book.author} category={book.category} level={book.level} edition={book.edition} image={book.image} price={Math.round(book.price * (100 - book.discount) / 100)} language={language} />)}
        </div>
        {books.filter((book) => !selectedClass || matchesTopStudentClass(book.level, selectedClass)).length === 0 ? <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-600 dark:border-slate-700 dark:text-slate-300">{selectedClass ? language === "bn" ? `${localizedTerm(selectedClass, language, t)}-এর জন্য এখনো কোনো বই নেই।` : `No books are listed for ${localizedTerm(selectedClass, language, t)} yet.` : language === "bn" ? "এখনো কোনো বই প্রকাশিত হয়নি।" : "No books have been published yet."}</p> : null}
      </RevealSection> : null}
      </div>
    </div>
  )
}
