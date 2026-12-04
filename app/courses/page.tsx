"use client"

import Link from "next/link"
import { useEffect, useMemo, useRef, useState } from "react"
import { ArrowRight, Bookmark, CalendarDays, Filter, GraduationCap, PlayCircle, Search, Sparkles, Star } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { CourseArtwork } from "@/components/course-artwork"
import { Input } from "@/components/ui/input"
import { orderCoursesByFeaturedPosition } from "@/lib/course-order"
import { matchesTopStudentClass, sortStudentLevels, topStudentClassForLevel, topStudentClasses, type TopStudentClass } from "@/lib/course-audience"
import type { ManagedCourse } from "@/lib/course-store"
import { RevealSection } from "@/components/reveal-section"
import { useLanguage } from "@/components/language-provider"
import { resolveLocalizedField, type LocalizedText } from "@/lib/i18n/types"
import { defaultLandingPageSettings } from "@/lib/landing-page"
import { HeroShowcase } from "@/components/hero-showcase"
const levels = ["All", "Beginner", "Intermediate", "Advanced"]
type CourseSort = "recommended" | "popular" | "rating" | "price-low"
type TopClass = TopStudentClass
type CatalogFilterVisibility = { showClassFilter: boolean; showLevelFilter: boolean }
type CatalogSettings = CatalogFilterVisibility & { localizedContent?: Record<string, LocalizedText>; heroShowcase?: typeof defaultLandingPageSettings.heroShowcase }
const topClassStyles = {
  HSC: { colors: "from-blue-500 via-blue-600 to-indigo-700", active: "ring-blue-300" },
  SSC: { colors: "from-emerald-500 via-green-600 to-emerald-700", active: "ring-emerald-300" },
  Honours: { colors: "from-violet-500 via-purple-600 to-indigo-700", active: "ring-violet-300" },
  Masters: { colors: "from-amber-500 via-orange-500 to-orange-600", active: "ring-orange-300" },
} satisfies Record<TopClass, { colors: string; active: string }>

type Translate = ReturnType<typeof useLanguage>["t"]
type CatalogMessageKey = Parameters<Translate>[0]
const termKeys: Record<string, CatalogMessageKey> = {
  Economics: "catalog.subject.economics", Microeconomics: "catalog.subject.microeconomics", Macroeconomics: "catalog.subject.macroeconomics",
  "International Economics": "catalog.subject.international", "Development Economics": "catalog.subject.development", "Research Methods": "catalog.subject.research", "Public Finance & Policy": "catalog.subject.publicFinance",
  SSC: "catalog.class.ssc", HSC: "catalog.class.hsc", Honours: "catalog.class.honours", Masters: "catalog.class.masters",
  Beginner: "catalog.level.beginner", Intermediate: "catalog.level.intermediate", Advanced: "catalog.level.advanced",
}
const dayKeys: Record<string, CatalogMessageKey> = {
  Mon: "catalog.day.monday", Monday: "catalog.day.monday", Tue: "catalog.day.tuesday", Tuesday: "catalog.day.tuesday",
  Wed: "catalog.day.wednesday", Wednesday: "catalog.day.wednesday", Thu: "catalog.day.thursday", Thursday: "catalog.day.thursday",
  Fri: "catalog.day.friday", Friday: "catalog.day.friday", Sat: "catalog.day.saturday", Saturday: "catalog.day.saturday",
  Sun: "catalog.day.sunday", Sunday: "catalog.day.sunday",
}
function formatBatchStart(course: Pick<ManagedCourse, "kickoffAt" | "batch">, language: "en" | "bn", t: Translate) {
  let startDate = course.kickoffAt ? new Date(course.kickoffAt) : null
  if (!startDate || Number.isNaN(startDate.getTime())) {
    const batchDate = course.batch.match(/^starts?\s+(.+)$/i)?.[1]
    startDate = batchDate ? new Date(batchDate) : null
  }
  if (!startDate || Number.isNaN(startDate.getTime())) return t("catalog.upcomingBatch")
  const options: Intl.DateTimeFormatOptions = { timeZone: "Asia/Dhaka", dateStyle: "medium", timeStyle: "short" }
  return startDate.toLocaleString(language === "bn" ? "bn-BD" : "en-BD", options) + " (" + t("catalog.dhakaTime") + ")"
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
function localizedSchedule(value: string, language: "en" | "bn", t: Translate) {
  return value.replace(/\b(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b/g, (day) => language === "bn" ? t(dayKeys[day]) : day)
}
export default function CoursesPage() {
  const { language, t } = useLanguage()
  const [catalog, setCatalog] = useState<ManagedCourse[]>([])
  const [query, setQuery] = useState("")
  const [selectedClass, setSelectedClass] = useState<TopClass | null>(null)
  const [category, setCategory] = useState("All")
  const [studentLevel, setStudentLevel] = useState("All")
  const [level, setLevel] = useState("All")
  const [sort, setSort] = useState<CourseSort>("recommended")
  const [savedOnly, setSavedOnly] = useState(false)
  const [savedCourseIds, setSavedCourseIds] = useState<string[]>([])
  const [savedError, setSavedError] = useState("")
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [catalogError, setCatalogError] = useState("")
  const [catalogFilterVisibility, setCatalogFilterVisibility] = useState<CatalogFilterVisibility>({ showClassFilter: true, showLevelFilter: true })
  const [landingCopy, setLandingCopy] = useState<Record<string, LocalizedText>>({})
  const [heroShowcase, setHeroShowcase] = useState(defaultLandingPageSettings.heroShowcase)
  const catalogRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    try {
      setSavedCourseIds(JSON.parse(window.localStorage.getItem("saved-courses") || "[]") as string[])
    } catch {
      setSavedError(t("catalog.savedLoadError"))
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
        (!selectedClass || matchesTopStudentClass(course.studentLevel, selectedClass)) &&
        (studentLevel === "All" || course.studentLevel === studentLevel) &&
        (category === "All" || course.category === category) &&
        (level === "All" || course.level === level) &&
        (!savedOnly || savedCourseIds.includes(course.id))
    })
    return orderCoursesByFeaturedPosition(filtered, (a, b) => {
      if (sort === "popular") return b.students - a.students
      if (sort === "rating") return b.rating - a.rating
      if (sort === "price-low") return a.finalPrice - b.finalPrice
      return 0
    })
  }, [catalog, category, level, query, savedCourseIds, savedOnly, selectedClass, sort, studentLevel])

  function selectTopClass(topClass: TopClass) {
    setSelectedClass((current) => current === topClass ? null : topClass)
    setStudentLevel("All")
    const url = new URL(window.location.href)
    url.searchParams.delete("studentLevel")
    window.history.replaceState(null, "", url)
  }

  function toggleSaved(courseId: string) {
    const next = savedCourseIds.includes(courseId)
      ? savedCourseIds.filter((id) => id !== courseId)
      : [...savedCourseIds, courseId]
    try {
      window.localStorage.setItem("saved-courses", JSON.stringify(next))
      setSavedCourseIds(next)
      setSavedError("")
    } catch {
      setSavedError("Unable to save this course in your browser.")
    }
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
    updateStudentLevel("All")
    setLevel("All")
    setSavedOnly(false)
    catalogRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  return (
    <div className="mx-auto w-full max-w-screen-2xl px-3 py-5 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
      <RevealSection className="relative isolate overflow-hidden rounded-[2rem] bg-[#07111f] px-5 py-6 text-white shadow-xl shadow-slate-950/10 sm:px-8 sm:py-8 lg:px-10 lg:py-10">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_90%_10%,_rgba(34,211,238,0.22),_transparent_36%),radial-gradient(ellipse_at_72%_100%,_rgba(99,102,241,0.16),_transparent_40%)]" />
        <div aria-hidden="true" className="particle-field" />
        <div className="relative z-10 grid items-center gap-6 lg:grid-cols-12 lg:gap-8">
        <div className="min-w-0 lg:col-span-5">
          <div className="hidden lg:block">
            <Badge className="border border-cyan-200/20 bg-cyan-300/10 text-cyan-100">{landingText("hero.eyebrow", t("catalog.heroBadge"))}</Badge>
            <h1 className="mt-4 max-w-2xl text-3xl font-black tracking-tight sm:text-4xl lg:text-5xl">{landingText("hero.headline", t("catalog.heroTitle"))}</h1>
            <p className="mt-3 max-w-2xl leading-6 text-slate-300">{landingText("hero.description", t("catalog.heroDescription"))}</p>
          </div>
          <h1 className="max-w-2xl text-3xl font-black tracking-tight sm:text-4xl lg:hidden">{language === "bn" ? "বইয়ের গণ্ডি পেরিয়ে, সীমাহীন জ্ঞানের পথে।" : "Beyond Books, Beyond Boundaries."}</h1>
          <div className="relative mt-4 max-w-xl lg:mt-6">
            <Search className="pointer-events-none absolute left-4 top-3.5 h-4 w-4 text-slate-400" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("catalog.search")}
              aria-label={t("catalog.search")}
              className="h-12 rounded-2xl border-white/15 bg-white/10 pl-11 text-white placeholder:text-slate-400 focus-visible:ring-cyan-300"
            />
            {query ? (
              <button type="button" onClick={() => setQuery("")} className="absolute right-3 top-2.5 rounded-lg px-2 py-1 text-xs font-bold text-cyan-100 hover:bg-white/10" aria-label={t("catalog.clearSearch")}>{t("catalog.clearSearch")}</button>
            ) : null}
          </div>
          {query ? (
            <p role="status" aria-live="polite" className="mt-3 max-w-xl rounded-xl border border-cyan-300/20 bg-cyan-300/10 px-3 py-2 text-sm text-cyan-100">
              {t("catalog.searching")}: <strong className="text-white">{query}</strong> · {catalogLoading ? t("catalog.finding") : `${formatCourseCount(filteredCourses.length, language, t)} ${t("catalog.found")}`}
            </p>
          ) : null}
        </div>
        <div className="hidden min-w-0 lg:col-span-7 lg:block"><HeroShowcase showcase={heroShowcase} /></div>
        </div>
      </RevealSection>

      <section aria-labelledby="quick-select-heading" className="mt-5">
        <h2 id="quick-select-heading" className="mb-3 flex items-center gap-2 text-lg font-extrabold tracking-tight text-slate-900">
          <Sparkles aria-hidden="true" className="h-5 w-5 text-amber-500" /> {t("catalog.quickSelect")}
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {topStudentClasses.map((name) => {
            const { colors, active } = topClassStyles[name]
            const count = catalog.filter((course) => matchesTopStudentClass(course.studentLevel, name)).length
            const isSelected = selectedClass === name
            return (
              <button
                key={name}
                type="button"
                aria-pressed={isSelected}
                onClick={() => selectTopClass(name)}
                className={`group flex min-h-16 items-center justify-between gap-2 rounded-2xl bg-gradient-to-r ${colors} px-3 py-3 text-left text-white shadow-md transition duration-200 hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-offset-2 sm:min-h-[76px] sm:px-5 ${isSelected ? `ring-4 ${active} ring-offset-2` : ""}`}
              >
                <span className="flex min-w-0 items-center gap-2 sm:gap-3">
                  <GraduationCap aria-hidden="true" className="h-6 w-6 shrink-0 sm:h-8 sm:w-8" />
                  <span className="min-w-0">
                    <span className="block text-base font-extrabold sm:text-xl">{localizedTerm(name, language, t)}</span>
                    <span className="block text-[11px] font-medium text-white/85 sm:text-xs">{formatCourseCount(count, language, t)}</span>
                  </span>
                </span>
                <ArrowRight aria-hidden="true" className="h-5 w-5 shrink-0 transition-transform group-hover:translate-x-1" />
              </button>
            )
          })}
        </div>
        {selectedClass ? (
          <p role="status" aria-live="polite" className="mt-3 rounded-xl border border-cyan-200 bg-cyan-50 px-4 py-2.5 text-sm font-medium text-cyan-950">
            {t("catalog.showing")} <strong>{localizedTerm(selectedClass, language, t)}</strong> · {catalogLoading ? t("catalog.loading") : `${formatCourseCount(filteredCourses.length, language, t)} ${t("catalog.matching")}`}
          </p>
        ) : null}
      </section>

      <section aria-label={language === "bn" ? "সব কোর্স দেখুন" : "See all courses"} className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-cyan-100 bg-white px-4 py-3 shadow-sm lg:hidden">
        <div className="min-w-0">
          <h2 className="text-sm font-extrabold text-slate-900">{language === "bn" ? "সব কোর্স একসাথে দেখুন" : "Explore all courses"}</h2>
          <p className="mt-0.5 text-xs text-slate-500">{formatCourseCount(catalog.length, language, t)}</p>
        </div>
        <button type="button" onClick={showAllCourses} className="shrink-0 rounded-full bg-slate-950 px-3 py-2 text-xs font-bold text-white transition hover:bg-cyan-800">
          {language === "bn" ? "সব কোর্স দেখুন" : "See all courses"}<ArrowRight aria-hidden="true" className="ml-1 inline h-3.5 w-3.5" />
        </button>
      </section>

      <RevealSection className="mt-6 flex flex-col gap-4 rounded-3xl border border-slate-200/80 bg-white/90 p-4 shadow-sm backdrop-blur-sm sm:flex-row sm:items-center sm:p-5">
        <div className="flex shrink-0 items-center gap-2 font-semibold text-slate-800">
          <Filter className="h-4 w-4" /> {t("catalog.filter")}
        </div>
        <div className={`grid flex-1 gap-3 sm:grid-cols-2 lg:justify-end ${catalogFilterVisibility.showClassFilter && catalogFilterVisibility.showLevelFilter ? "lg:grid-cols-5" : "lg:grid-cols-4"}`}>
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
          <label className="flex items-end">
            <span className="flex h-10 w-full items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-medium text-slate-700 transition hover:border-cyan-200 hover:bg-cyan-50/50">
              <input type="checkbox" checked={savedOnly} onChange={(event) => setSavedOnly(event.target.checked)} className="h-4 w-4 accent-cyan-700" />
              {t("catalog.savedOnly")} ({savedCourseIds.length})
            </span>
          </label>
        </div>
      </RevealSection>
      {savedError ? <p role="status" className="mt-3 text-sm text-amber-800">{savedError}</p> : null}

      <div ref={catalogRef} id="course-catalog" className="scroll-mt-28">
      <RevealSection className="mt-9">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-700">{landingText("courses.eyebrow", t("catalog.catalog"))}</p>
            <h2 className="mt-1 text-2xl font-black tracking-tight text-slate-950">{catalogLoading ? t("catalog.finding") : `${selectedClass ? `${selectedClass} \u00b7 ` : studentLevel === "All" ? "" : `${studentLevel} \u00b7 `}${formatCourseCount(filteredCourses.length, language, t)}`}</h2>
          </div>
          {query || category !== "All" || studentLevel !== "All" || selectedClass || level !== "All" || savedOnly ? (
            <button type="button" onClick={() => { setQuery(""); setCategory("All"); setSelectedClass(null); updateStudentLevel("All"); setLevel("All"); setSavedOnly(false) }} className="text-sm font-semibold text-cyan-800 transition hover:text-cyan-950">
              {t("catalog.clearFilters")}
            </button>
          ) : null}
        </div>
        {catalogLoading ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-2 xl:grid-cols-3" aria-label={t("catalog.loading")}>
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
          <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-2 xl:grid-cols-3">
            {filteredCourses.map((course) => {
              const localizedTitle = resolveLocalizedField(course.localized?.title, language, course.title, "Course")
              const localizedCourseCategory = resolveLocalizedField(course.localized?.category, language, course.category, "General")
              const localizedDescription = resolveLocalizedField(course.localized?.shortDescription, language, course.shortDescription)
              return (
              <Card key={course.id} className="course-card group w-full min-w-0 overflow-hidden rounded-2xl border-slate-200/80 bg-white shadow-sm sm:rounded-3xl">
                <div className="flex min-w-0 items-start gap-1.5 border-b border-cyan-100 bg-cyan-50 px-2 py-2 text-[11px] font-semibold leading-4 text-cyan-950 sm:items-center sm:gap-2 sm:px-4 sm:py-2.5 sm:text-sm">
                  <CalendarDays aria-hidden="true" className="h-4 w-4 shrink-0 text-cyan-700" />
                  <span className="min-w-0">{t("catalog.batchStarts")}: <time dateTime={course.kickoffAt || undefined}>{formatBatchStart(course, language, t)}</time></span>
                </div>
                <div className="relative overflow-hidden bg-slate-100">
                  <CourseArtwork compact course={{ title: localizedTitle, category: localizedCourseCategory, image: course.image }} className="w-full transition duration-500 group-hover:scale-[1.02]" />
                  <div className="absolute left-3 top-3 flex flex-wrap items-center gap-2">
                    <Badge className="rounded-full border border-white/70 bg-white/90 text-slate-900 shadow-sm backdrop-blur">{localizedTerm(course.level, language, t)}</Badge>
                    {(course.content ?? []).some((module) => module.lessons.some((lesson) => lesson.isPreview && lesson.videoUrl)) ? (
                      <Badge className="rounded-full border border-emerald-200 bg-emerald-500 px-3 text-white shadow-md"><PlayCircle className="mr-1 h-3 w-3" />{t("catalog.freeDemo")}</Badge>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleSaved(course.id)}
                    aria-label={savedCourseIds.includes(course.id) ? t("catalog.removeSaved", { title: localizedTitle }) : t("catalog.saveCourse", { title: localizedTitle })}
                    aria-pressed={savedCourseIds.includes(course.id)}
                    className={`absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full shadow-sm transition ${savedCourseIds.includes(course.id) ? "bg-cyan-300 text-slate-950" : "bg-white/95 text-slate-700 hover:bg-white"}`}
                  >
                    <Bookmark className={`h-4 w-4 ${savedCourseIds.includes(course.id) ? "fill-current" : ""}`} />
                  </button>
                </div>
                <div className="min-w-0 space-y-2 p-2 sm:space-y-3 sm:p-4">
                  <div className="flex min-w-0 flex-wrap items-center justify-between gap-1 text-[11px] text-slate-500 sm:gap-2 sm:text-sm">
                    <span className="flex min-w-0 flex-wrap items-center gap-1.5"><Badge className="max-w-full bg-teal-50 text-teal-900">{localizedTerm(course.studentLevel, language, t)}</Badge><span className="break-words font-semibold text-cyan-800">{localizedCourseCategory}</span></span>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-1.5 py-1 text-[10px] font-bold text-amber-800 sm:px-2.5 sm:text-xs">
                      <Star className="h-3 w-3 fill-current" /> {course.reviewCount ? `${course.rating.toFixed(1)} \u00b7 ${course.reviewCount}` : t("catalog.noRatings")}
                    </span>
                  </div>
                  <div>
                    <h3 className="break-words text-sm font-bold leading-5 tracking-tight text-slate-950 sm:text-lg sm:leading-6">{localizedTitle}</h3>
                    <p className="mt-1 line-clamp-3 break-words text-xs leading-4 text-slate-600 sm:text-sm sm:leading-5">{localizedDescription}</p>
                  </div>
                  <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] leading-4 text-slate-600 sm:text-xs">
                    <span>{localizedDuration(course.duration, language, t)}</span>
                    <span>{course.type === "Live" ? t("catalog.live") : course.type === "Recorded" ? t("catalog.recorded") : course.type === "Hybrid" ? t("catalog.hybrid") : course.type}</span>
                    <span>{formatStudentCount(course.students, language, t)}</span>
                  </div>
                  <div className="break-words text-[11px] leading-4 text-slate-500 sm:text-xs sm:leading-5">{t("catalog.scheduleLabel")}: {localizedSchedule(course.schedule, language, t)}</div>
                  <div className="flex min-w-0 flex-col gap-1.5 border-t border-slate-100 pt-2 sm:flex-row sm:items-center sm:justify-between sm:pt-3">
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
      </div>
    </div>
  )
}
