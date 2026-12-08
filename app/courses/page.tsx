"use client"

import Link from "next/link"
import { useEffect, useMemo, useRef, useState } from "react"
import { Award, ArrowRight, BookOpenCheck, CalendarDays, Filter, GraduationCap, Landmark, Search, Sparkles, Star, type LucideIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { CourseArtwork } from "@/components/course-artwork"
import { BookCover } from "@/components/book-cover"
import { BookTitleBox } from "@/components/book-title-box"
import { Input } from "@/components/ui/input"
import { orderCoursesByFeaturedPosition } from "@/lib/course-order"
import { matchesTopStudentClass, sortStudentLevels, topStudentClassForLevel, topStudentClasses, type TopStudentClass } from "@/lib/course-audience"
import type { ManagedCourse } from "@/lib/course-store"
import { RevealSection } from "@/components/reveal-section"
import { useLanguage } from "@/components/language-provider"
import { resolveLocalizedField, type LocalizedText } from "@/lib/i18n/types"
import { defaultLandingPageSettings, getVisibleShowcaseItems, type HeroShowcaseItem } from "@/lib/landing-page"
const levels = ["All", "Beginner", "Intermediate", "Advanced"]
type CourseSort = "recommended" | "popular" | "rating" | "price-low"
type TopClass = TopStudentClass
type CatalogContentMode = "all" | "courses" | "books"
type CatalogFilterVisibility = { showClassFilter: boolean; showLevelFilter: boolean }
type CatalogBook = { id: string; title: string; author: string; category: string; level: string; edition: string; format: "Printed" | "Digital" | "Both"; price: number; discount: number; image: string; inStock: boolean; rating: number; reviewCount: number }
type CatalogSettings = CatalogFilterVisibility & { localizedContent?: Record<string, LocalizedText>; heroShowcase?: typeof defaultLandingPageSettings.heroShowcase; books?: CatalogBook[] }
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
  const [catalog, setCatalog] = useState<ManagedCourse[]>([])
  const [query, setQuery] = useState("")
  const [selectedClass, setSelectedClass] = useState<TopClass | null>(null)
  const [contentMode, setContentMode] = useState<CatalogContentMode>("all")
  const [category, setCategory] = useState("All")
  const [studentLevel, setStudentLevel] = useState("All")
  const [level, setLevel] = useState("All")
  const [sort, setSort] = useState<CourseSort>("recommended")
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [catalogError, setCatalogError] = useState("")
  const [catalogFilterVisibility, setCatalogFilterVisibility] = useState<CatalogFilterVisibility>({ showClassFilter: true, showLevelFilter: true })
  const [landingCopy, setLandingCopy] = useState<Record<string, LocalizedText>>({})
  const [heroShowcase, setHeroShowcase] = useState(defaultLandingPageSettings.heroShowcase)
  const [books, setBooks] = useState<CatalogBook[]>([])
  const catalogRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    try {
      window.localStorage.removeItem("saved-courses")
    } catch {
      // Storage can be disabled; the catalog does not depend on saved courses.
    }
    const requestedCategory = new URLSearchParams(window.location.search).get("category")
    const requestedStudentLevel = new URLSearchParams(window.location.search).get("studentLevel")
    const settingsRequest = fetch("/api/catalog-settings")
      .then(async (response) => response.ok ? await response.json() as CatalogSettings : null)
      .catch(() => null)
    Promise.all([
      fetch("/api/courses").then(async (response) => {
        if (!response.ok) throw new Error(t("catalog.loadError"))
        return await response.json() as ManagedCourse[]
      }),
      settingsRequest,
    ])
      .then(([courses, settings]) => {
        setCatalog(courses)
        if (settings) {
          setCatalogFilterVisibility(settings)
          setLandingCopy(settings.localizedContent ?? {})
          setBooks(settings.books ?? [])
          if (settings.heroShowcase?.items?.length) setHeroShowcase(settings.heroShowcase)
        }
        if (requestedCategory && courses.some((course) => course.category === requestedCategory)) {
          setCategory(requestedCategory)
        }
        if (requestedStudentLevel && courses.some((course) => course.studentLevel === requestedStudentLevel)) {
          setStudentLevel(requestedStudentLevel)
          setSelectedClass(topStudentClassForLevel(requestedStudentLevel))
        }
      })
      .catch((cause: unknown) => {
        setCatalogError(cause instanceof Error ? cause.message : t("catalog.loadError"))
      })
      .finally(() => setCatalogLoading(false))
  }, [t])

  useEffect(() => {
    if (catalogLoading || (!query.trim() && !selectedClass)) return
    const timer = window.setTimeout(() => {
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      catalogRef.current?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" })
    }, 450)
    return () => window.clearTimeout(timer)
  }, [catalogLoading, query, selectedClass])

  const categories = useMemo(() => ["All", ...new Set(catalog.map((course) => course.category))], [catalog])
  function localizedCategory(categoryName: string) {
    const course = catalog.find((item) => item.category === categoryName && item.localized?.category)
    return resolveLocalizedField(course?.localized?.category, language, categoryName, categoryName || "General")
  }
  function landingText(key: string, fallback: string) {
    return resolveLocalizedField(landingCopy[key], language, fallback, fallback)
  }
  const studentLevels = useMemo(() => sortStudentLevels(catalog.map((course) => course.studentLevel)), [catalog])
  const filteredCourses = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    const filtered = catalog.filter((course) => {
      const matchesQuery =
        !normalizedQuery ||
        [course.title, course.description, course.shortDescription, course.category, course.studentLevel, course.level, course.localized?.title?.en, course.localized?.title?.bn, course.localized?.description?.en, course.localized?.description?.bn, course.localized?.category?.en, course.localized?.category?.bn]
          .some((value) => value?.toLowerCase().includes(normalizedQuery))
      return matchesQuery &&
        (contentMode === "books" || !selectedClass || matchesTopStudentClass(course.studentLevel, selectedClass)) &&
        (studentLevel === "All" || course.studentLevel === studentLevel) &&
        (category === "All" || course.category === category) &&
        (level === "All" || course.level === level)
    })
    return orderCoursesByFeaturedPosition(filtered, (a, b) => {
      if (sort === "popular") return b.students - a.students
      if (sort === "rating") return b.rating - a.rating
      if (sort === "price-low") return a.finalPrice - b.finalPrice
      return 0
    })
  }, [catalog, category, contentMode, level, query, selectedClass, sort, studentLevel])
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

  function selectTopClassContent(topClass: TopClass, mode: Exclude<CatalogContentMode, "all">) {
    setSelectedClass(topClass)
    setContentMode(mode)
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
            {t("catalog.searching")}: <strong className="text-slate-950 dark:text-white">{query}</strong> · {catalogLoading ? t("catalog.finding") : `${formatCourseCount(filteredCourses.length, language, t)} ${t("catalog.found")}`}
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

      <section aria-labelledby="quick-select-heading" className="mt-5">
        <h2 id="quick-select-heading" className="mb-3 flex items-center gap-2 text-lg font-extrabold tracking-tight text-slate-900">
          <Sparkles aria-hidden="true" className="h-5 w-5 text-amber-500" /> {t("catalog.quickSelect")}
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {topStudentClasses.map((name) => {
            const ClassIcon = topClassIcons[name]
            const count = catalog.filter((course) => matchesTopStudentClass(course.studentLevel, name)).length
            const bookCount = books.filter((book) => matchesTopStudentClass(book.level, name)).length
            const isSelected = selectedClass === name
            return (
              <div key={name} className={`quick-select-card quick-select-card--${name.toLowerCase()} rounded-xl border bg-white p-3 text-slate-900 transition-colors dark:bg-slate-900 dark:text-slate-100 sm:p-4 ${isSelected ? "border-[#D4AF57] bg-[#FBF8EF] ring-1 ring-[#D4AF57] dark:bg-slate-800" : "border-slate-200 dark:border-slate-700"}`}>
                <button type="button" onClick={() => selectTopClass(name)} aria-pressed={isSelected && contentMode === "all"} className="flex w-full items-center gap-2 text-left sm:gap-3"><span className={`quick-select-icon quick-select-icon--${name.toLowerCase()} grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#F8F7F4] text-[#A77B18] dark:bg-slate-800 dark:text-[#D4AF57] sm:h-10 sm:w-10`}><ClassIcon aria-hidden="true" className="h-5 w-5 sm:h-6 sm:w-6" /></span><span className="text-sm font-extrabold sm:text-lg">{localizedTerm(name, language, t)}</span></button>
                <div className="mt-2.5 grid grid-cols-2 gap-2"><button type="button" aria-pressed={isSelected && contentMode === "courses"} onClick={() => selectTopClassContent(name, "courses")} className={`rounded-lg border px-2 py-1.5 text-xs font-bold transition sm:py-2 sm:text-sm ${isSelected && contentMode === "courses" ? "border-[#D4AF57] bg-[#F8F7F4] text-[#0B1929] dark:bg-slate-700 dark:text-white" : "border-slate-200 bg-white text-slate-700 hover:border-[#D4AF57] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"}`}>{language === "bn" ? "কোর্স" : "Courses"}<span className="ml-1 text-[10px] opacity-70">{count}</span></button><button type="button" aria-pressed={isSelected && contentMode === "books"} onClick={() => selectTopClassContent(name, "books")} className={`rounded-lg border px-2 py-1.5 text-xs font-bold transition sm:py-2 sm:text-sm ${isSelected && contentMode === "books" ? "border-[#D4AF57] bg-[#F8F7F4] text-[#0B1929] dark:bg-slate-700 dark:text-white" : "border-slate-200 bg-white text-slate-700 hover:border-[#D4AF57] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"}`}>{language === "bn" ? "বই" : "Books"}<span className="ml-1 text-[10px] opacity-70">{bookCount}</span></button></div>
              </div>
            )
          })}
        </div>
        {selectedClass ? (
          <p role="status" aria-live="polite" className="mt-3 rounded-xl border border-cyan-200 bg-cyan-50 px-4 py-2.5 text-sm font-medium text-cyan-950">
            {t("catalog.showing")} <strong>{localizedTerm(selectedClass, language, t)}</strong> · {contentMode === "books" ? language === "bn" ? `${formatNumber(books.filter((book) => matchesTopStudentClass(book.level, selectedClass)).length, language)}টি বই` : `${books.filter((book) => matchesTopStudentClass(book.level, selectedClass)).length} books` : contentMode === "courses" ? catalogLoading ? t("catalog.loading") : `${formatCourseCount(filteredCourses.length, language, t)} ${t("catalog.matching")}` : catalogLoading ? t("catalog.loading") : `${formatCourseCount(filteredCourses.length, language, t)} · ${books.filter((book) => matchesTopStudentClass(book.level, selectedClass)).length} ${language === "bn" ? "টি বই" : "books"}`}
          </p>
        ) : null}
      </section>

      {contentMode !== "books" ? <section aria-label={language === "bn" ? "সব কোর্স দেখুন" : "See all courses"} className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-cyan-100 bg-white px-4 py-3 shadow-sm lg:hidden">
        <div className="min-w-0">
          <h2 className="text-sm font-extrabold text-slate-900">{language === "bn" ? "সব কোর্স একসাথে দেখুন" : "Explore all courses"}</h2>
          <p className="mt-0.5 text-xs text-slate-500">{formatCourseCount(catalog.length, language, t)}</p>
        </div>
        <button type="button" onClick={showAllCourses} className="shrink-0 rounded-full bg-slate-950 px-3 py-2 text-xs font-bold text-white transition hover:bg-cyan-800">
          {language === "bn" ? "সব কোর্স দেখুন" : "See all courses"}<ArrowRight aria-hidden="true" className="ml-1 inline h-3.5 w-3.5" />
        </button>
      </section> : null}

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
            <h2 className="mt-1 text-2xl font-black tracking-tight text-slate-950">{catalogLoading ? t("catalog.finding") : `${selectedClass ? `${selectedClass} \u00b7 ` : studentLevel === "All" ? "" : `${studentLevel} \u00b7 `}${formatCourseCount(filteredCourses.length, language, t)}`}</h2>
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
            <button type="button" onClick={() => window.location.reload()} className="mt-3 rounded-full bg-rose-800 px-4 py-2 font-semibold text-white transition hover:bg-rose-900">{t("catalog.tryAgain")}</button>
          </div>
        ) : filteredCourses.length ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-2 xl:grid-cols-3">
            {filteredCourses.map((course) => {
              const localizedTitle = resolveLocalizedField(course.localized?.title, language, course.title, "Course")
              const localizedCourseCategory = resolveLocalizedField(course.localized?.category, language, course.category, "General")
              const localizedDescription = resolveLocalizedField(course.localized?.shortDescription, language, course.shortDescription)
              return (
              <Card key={course.id} className="course-card group flex h-full w-full min-w-0 flex-col overflow-hidden rounded-2xl border-slate-200/80 bg-white shadow-sm sm:rounded-3xl">
                <div className="relative overflow-hidden bg-slate-100">
                  <CourseArtwork compact course={{ title: localizedTitle, category: localizedCourseCategory, image: course.image }} className="w-full transition duration-500 group-hover:scale-[1.02]" />
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-2 p-2 sm:gap-3 sm:p-4">
                  <div className="flex min-w-0 flex-wrap items-center justify-between gap-1 text-[11px] text-slate-500 sm:grid sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-2 sm:text-sm">
                    <span className="flex min-w-0 flex-wrap items-center gap-1.5 sm:flex-nowrap sm:gap-2"><Badge className="max-w-full shrink-0 whitespace-nowrap border-teal-200 bg-teal-50 text-teal-900 dark:border-teal-700 dark:bg-teal-950 dark:text-teal-100">{localizedTerm(course.studentLevel, language, t)}</Badge><span className="min-w-0 truncate font-semibold text-cyan-800 dark:text-cyan-300">{localizedCourseCategory}</span></span>
                    <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-amber-50 px-1.5 py-1 text-[10px] font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-200 sm:px-2.5 sm:text-xs">
                      <Star className="h-3 w-3 fill-current" /> {course.reviewCount ? `${course.rating.toFixed(1)} \u00b7 ${course.reviewCount}` : t("catalog.noRatings")}
                    </span>
                  </div>
                  <div>
                    <h3 className="break-words text-sm font-bold leading-5 tracking-tight text-slate-950 sm:text-lg sm:leading-6">{localizedTitle}</h3>
                    <p className="mt-1 line-clamp-3 break-words text-xs leading-4 text-slate-600 sm:text-sm sm:leading-5">{localizedDescription}</p>
                  </div>
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-medium leading-4 text-slate-500 dark:text-slate-300 sm:text-xs">
                    <CalendarDays aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-cyan-700 dark:text-cyan-300" />
                    <span>{t("catalog.courseStarts")}: <time dateTime={course.kickoffAt || undefined}>{formatBatchStart(course, language, t)}</time></span>
                  </p>
                  <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] leading-4 text-slate-600 sm:text-xs">
                    <span>{localizedDuration(course.duration, language, t)}</span>
                    <span>{course.type === "Live" ? t("catalog.live") : course.type === "Recorded" ? t("catalog.recorded") : course.type === "Hybrid" ? t("catalog.hybrid") : course.type}</span>
                    <span>{formatStudentCount(course.students, language, t)}</span>
                  </div>
                  <div className="mt-auto flex min-w-0 flex-col gap-1.5 border-t border-slate-100 pt-2 sm:flex-row sm:items-center sm:justify-between sm:pt-3">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-slate-500">{t("catalog.courseFee")}</p>
                      <div className="flex flex-wrap items-baseline gap-x-1.5"><p className="text-base font-black text-slate-950 sm:text-lg">৳ {formatNumber(course.finalPrice, language)}</p>{course.discount > 0 ? <><span className="text-[10px] font-semibold text-emerald-700">{formatNumber(course.discount, language)}% {t("catalog.discountOff")}</span><span className="text-[10px] text-slate-400 line-through">৳ {formatNumber(course.price, language)}</span></> : null}</div>
                    </div>
                    <Button asChild className="h-8 w-full rounded-full bg-slate-950 px-2 text-[11px] text-white transition group-hover:bg-cyan-700 sm:h-9 sm:w-auto sm:px-3 sm:text-sm">
                      <Link data-ripple href={`/courses/${course.id}`}>{t("catalog.viewCourse")}<ArrowRight className="ml-2 h-4 w-4" /></Link>
                    </Button>
                  </div>
                </div>
              </Card>
              )
            })}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-600">
            {selectedClass
              ? catalog.some((course) => matchesTopStudentClass(course.studentLevel, selectedClass))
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
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
          {books.filter((book) => !selectedClass || matchesTopStudentClass(book.level, selectedClass)).slice(0, 4).map((book) => <Card key={book.id} className="group flex h-full flex-col overflow-hidden border-slate-200 bg-white shadow-sm transition hover:-translate-y-1 hover:border-cyan-300 hover:shadow-md dark:border-slate-700 dark:bg-slate-900">
            <Link href={`/books/${encodeURIComponent(book.id)}`} aria-label={`${language === "bn" ? "বই দেখুন" : "View book"}: ${book.title}`} className="flex flex-1 flex-col">
              <div className="relative bg-[#f8f7f4] px-2 py-3 dark:bg-slate-800/70">
                <BookCover title={book.title} author={book.author} category={book.category} level={book.level} edition={book.edition} image={book.image} />
                <span className="absolute left-2 top-2 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-bold text-slate-800 shadow dark:bg-slate-950/90 dark:text-slate-100">{book.format}</span>
              </div>
              <div className="flex flex-1 flex-col p-3 sm:p-4">
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-cyan-800 dark:text-cyan-300">{book.category}{book.level ? ` · ${localizedTerm(book.level, language, t)}` : ""}</span>
                <BookTitleBox title={book.title} className="mt-2" />
                <p className="mt-1 min-h-4 truncate text-xs text-slate-500 dark:text-slate-400">{book.author || " "}</p>
                <div className="mt-auto flex items-baseline gap-2 pt-3"><p className="text-base font-black text-slate-900 dark:text-slate-100">৳{formatNumber(Math.round(book.price * (100 - book.discount) / 100), language)}</p>{book.discount > 0 ? <del className="text-xs text-slate-500 dark:text-slate-400">৳{formatNumber(book.price, language)}</del> : null}</div>
                <p className={`mt-1 min-h-4 text-xs font-semibold ${book.inStock ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"}`}>{book.inStock ? language === "bn" ? "অর্ডার করা যাবে" : "Available to order" : language === "bn" ? "এখন অর্ডার করা যাচ্ছে না" : "Currently unavailable"}</p>
              </div>
            </Link>
            <div className="px-3 pb-3 sm:px-4 sm:pb-4">{book.inStock ? <Button asChild className="w-full rounded-full bg-slate-950 text-white hover:bg-cyan-800 dark:bg-cyan-700 dark:hover:bg-cyan-600"><Link href={`/books/${encodeURIComponent(book.id)}`}>{language === "bn" ? "বই কিনুন" : "Buy book"}<ArrowRight className="ml-2 h-4 w-4" /></Link></Button> : <Button disabled className="w-full rounded-full">{language === "bn" ? "এখন পাওয়া যাচ্ছে না" : "Unavailable"}</Button>}</div>
          </Card>)}
        </div>
        {books.filter((book) => !selectedClass || matchesTopStudentClass(book.level, selectedClass)).length === 0 ? <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-600 dark:border-slate-700 dark:text-slate-300">{selectedClass ? language === "bn" ? `${localizedTerm(selectedClass, language, t)}-এর জন্য এখনো কোনো বই নেই।` : `No books are listed for ${localizedTerm(selectedClass, language, t)} yet.` : language === "bn" ? "এখনো কোনো বই প্রকাশিত হয়নি।" : "No books have been published yet."}</p> : null}
      </RevealSection> : null}
      </div>
    </div>
  )
}
