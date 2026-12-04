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
const levels = ["All", "Beginner", "Intermediate", "Advanced"]
type CourseSort = "recommended" | "popular" | "rating" | "price-low"
type TopClass = TopStudentClass
type CatalogFilterVisibility = { showClassFilter: boolean; showLevelFilter: boolean }
const topClassStyles = {
  HSC: { colors: "from-blue-500 via-blue-600 to-indigo-700", active: "ring-blue-300" },
  SSC: { colors: "from-emerald-500 via-green-600 to-emerald-700", active: "ring-emerald-300" },
  Honours: { colors: "from-violet-500 via-purple-600 to-indigo-700", active: "ring-violet-300" },
  Masters: { colors: "from-amber-500 via-orange-500 to-orange-600", active: "ring-orange-300" },
} satisfies Record<TopClass, { colors: string; active: string }>

function formatBatchStart(course: Pick<ManagedCourse, "kickoffAt" | "batch">) {
  let startDate = course.kickoffAt ? new Date(course.kickoffAt) : null
  if (!startDate || Number.isNaN(startDate.getTime())) {
    const batchDate = course.batch.match(/^starts?\s+(.+)$/i)?.[1]
    startDate = batchDate ? new Date(batchDate) : null
  }
  if (!startDate || Number.isNaN(startDate.getTime())) return "Upcoming Batch – Coming Soon"

  const options: Intl.DateTimeFormatOptions = { timeZone: "Asia/Dhaka", dateStyle: "long", timeStyle: "short" }
  return `${startDate.toLocaleString("en-BD", options)} / ${startDate.toLocaleString("bn-BD", options)} (Dhaka)`
}

function bilingualCourseCount(count: number) {
  const banglaCount = new Intl.NumberFormat("bn-BD").format(count)
  return `${count} ${count === 1 ? "course" : "courses"} / ${banglaCount}টি কোর্স`
}

function bilingualNumber(value: number) {
  return `${value.toLocaleString("en-BD")} / ${value.toLocaleString("bn-BD")}`
}

function bilingualStudentCount(value: number) {
  return `${value.toLocaleString("en-BD")} students enrolled / ${value.toLocaleString("bn-BD")} জন শিক্ষার্থী ভর্তি`
}

const subjectTranslations: Record<string, string> = {
  Economics: "অর্থনীতি",
  Microeconomics: "ব্যষ্টিক অর্থনীতি",
  Macroeconomics: "সামষ্টিক অর্থনীতি",
  "International Economics": "আন্তর্জাতিক অর্থনীতি",
  "Development Economics": "উন্নয়ন অর্থনীতি",
  "Research Methods": "গবেষণা পদ্ধতি",
  "Public Finance & Policy": "সরকারি অর্থব্যবস্থা ও নীতি",
}

const classTranslations: Record<string, string> = {
  SSC: "মাধ্যমিক",
  HSC: "উচ্চমাধ্যমিক",
  Honours: "সম্মান",
  Masters: "স্নাতকোত্তর",
}

const levelTranslations: Record<string, string> = {
  Beginner: "প্রারম্ভিক",
  Intermediate: "মধ্যবর্তী",
  Advanced: "উন্নত",
}

function bilingualTerm(term: string, translations: Record<string, string>) {
  const translation = translations[term]
  return translation ? `${term} / ${translation}` : term
}

function bilingualDuration(value: string) {
  const weeks = value.match(/^(\d+)\s+weeks?$/i)
  if (weeks) return `${value} / ${new Intl.NumberFormat("bn-BD").format(Number(weeks[1]))} সপ্তাহ`
  return value
}

function bilingualSchedule(value: string) {
  const dayTranslations: Record<string, string> = {
    Mon: "সোমবার", Monday: "সোমবার", Tue: "মঙ্গলবার", Tuesday: "মঙ্গলবার",
    Wed: "বুধবার", Wednesday: "বুধবার", Thu: "বৃহস্পতিবার", Thursday: "বৃহস্পতিবার",
    Fri: "শুক্রবার", Friday: "শুক্রবার", Sat: "শনিবার", Saturday: "শনিবার",
    Sun: "রবিবার", Sunday: "রবিবার",
  }
  return value.replace(/\b(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b/g, (day) => bilingualTerm(day, dayTranslations))
}

function bilingualBatchMode(value: string) {
  if (/^starts?\s+/i.test(value)) return "Scheduled batch / নির্ধারিত ব্যাচ"
  if (/^self-paced$/i.test(value)) return "Self-paced / নিজের সুবিধামতো"
  return value
}

export default function CoursesPage() {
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
  const catalogRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    try {
      setSavedCourseIds(JSON.parse(window.localStorage.getItem("saved-courses") || "[]") as string[])
    } catch {
      setSavedError("Saved courses could not be loaded from this browser. / এই ব্রাউজার থেকে সংরক্ষিত কোর্স লোড করা যায়নি।")
    }
    const requestedCategory = new URLSearchParams(window.location.search).get("category")
    const requestedStudentLevel = new URLSearchParams(window.location.search).get("studentLevel")
    const settingsRequest = fetch("/api/catalog-settings")
      .then(async (response) => response.ok ? await response.json() as CatalogFilterVisibility : null)
      .catch(() => null)
    Promise.all([
      fetch("/api/courses").then(async (response) => {
        if (!response.ok) throw new Error("Unable to load the course catalog. / কোর্স ক্যাটালগ লোড করা যায়নি।")
        return await response.json() as ManagedCourse[]
      }),
      settingsRequest,
    ])
      .then(([courses, filterVisibility]) => {
        setCatalog(courses)
        if (filterVisibility) setCatalogFilterVisibility(filterVisibility)
        if (requestedCategory && courses.some((course) => course.category === requestedCategory)) {
          setCategory(requestedCategory)
        }
        if (requestedStudentLevel && courses.some((course) => course.studentLevel === requestedStudentLevel)) {
          setStudentLevel(requestedStudentLevel)
          setSelectedClass(topStudentClassForLevel(requestedStudentLevel))
        }
      })
      .catch((cause: unknown) => {
        setCatalogError(cause instanceof Error ? cause.message : "Unable to load the course catalog. / কোর্স ক্যাটালগ লোড করা যায়নি।")
      })
      .finally(() => setCatalogLoading(false))
  }, [])

  useEffect(() => {
    if (catalogLoading || (!query.trim() && !selectedClass)) return
    const timer = window.setTimeout(() => {
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      catalogRef.current?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" })
    }, 450)
    return () => window.clearTimeout(timer)
  }, [catalogLoading, query, selectedClass])

  const categories = useMemo(() => ["All", ...new Set(catalog.map((course) => course.category))], [catalog])
  const studentLevels = useMemo(() => sortStudentLevels(catalog.map((course) => course.studentLevel)), [catalog])
  const filteredCourses = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    const filtered = catalog.filter((course) => {
      const matchesQuery =
        !normalizedQuery ||
        [course.title, course.description, course.shortDescription, course.category, course.studentLevel, course.level]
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

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <RevealSection className="relative isolate overflow-hidden rounded-[2rem] bg-[#07111f] px-6 py-8 text-white shadow-xl shadow-slate-950/10 sm:px-10 sm:py-10">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_90%_10%,_rgba(34,211,238,0.22),_transparent_36%),radial-gradient(ellipse_at_72%_100%,_rgba(99,102,241,0.16),_transparent_40%)]" />
        <div aria-hidden="true" className="particle-field" />
        <div className="relative z-10">
          <Badge className="border border-cyan-200/20 bg-cyan-300/10 text-cyan-100">Courses by class / শ্রেণি অনুযায়ী কোর্স</Badge>
          <h1 className="mt-4 max-w-2xl text-3xl font-black tracking-tight sm:text-4xl lg:text-5xl">Find the right course for your class / আপনার শ্রেণির উপযোগী কোর্স বেছে নিন</h1>
          <p className="mt-3 max-w-2xl leading-6 text-slate-300">Explore courses for SSC, HSC, Honours, Masters, and more. / SSC, HSC, Honours, Mastersসহ বিভিন্ন শ্রেণির উপযোগী কোর্স খুঁজে নিন।</p>
          <div className="relative mt-6 max-w-xl">
            <Search className="pointer-events-none absolute left-4 top-3.5 h-4 w-4 text-slate-400" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search courses or subjects / কোর্স বা বিষয় খুঁজুন"
              aria-label="Search courses or subjects / কোর্স বা বিষয় খুঁজুন"
              className="h-12 rounded-2xl border-white/15 bg-white/10 pl-11 text-white placeholder:text-slate-400 focus-visible:ring-cyan-300"
            />
            {query ? (
              <button type="button" onClick={() => setQuery("")} className="absolute right-3 top-2.5 rounded-lg px-2 py-1 text-xs font-bold text-cyan-100 hover:bg-white/10" aria-label="Clear search / অনুসন্ধান মুছুন">Clear / মুছুন</button>
            ) : null}
          </div>
          {query ? (
            <p role="status" aria-live="polite" className="mt-3 max-w-xl rounded-xl border border-cyan-300/20 bg-cyan-300/10 px-3 py-2 text-sm text-cyan-100">
              Searching / খোঁজা হচ্ছে: <strong className="text-white">{query}</strong> · {catalogLoading ? "Finding courses / কোর্স খোঁজা হচ্ছে…" : `${bilingualCourseCount(filteredCourses.length)} found / পাওয়া গেছে`}
            </p>
          ) : null}
        </div>
      </RevealSection>

      <section aria-labelledby="quick-select-heading" className="mt-5">
        <h2 id="quick-select-heading" className="mb-3 flex items-center gap-2 text-lg font-extrabold tracking-tight text-slate-900">
          <Sparkles aria-hidden="true" className="h-5 w-5 text-amber-500" /> Quick Select: Top Classes / দ্রুত বাছাই: জনপ্রিয় শ্রেণি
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
                    <span className="block text-base font-extrabold sm:text-xl">{bilingualTerm(name, classTranslations)}</span>
                    <span className="block text-[11px] font-medium text-white/85 sm:text-xs">{bilingualCourseCount(count)}</span>
                  </span>
                </span>
                <ArrowRight aria-hidden="true" className="h-5 w-5 shrink-0 transition-transform group-hover:translate-x-1" />
              </button>
            )
          })}
        </div>
        {selectedClass ? (
          <p role="status" aria-live="polite" className="mt-3 rounded-xl border border-cyan-200 bg-cyan-50 px-4 py-2.5 text-sm font-medium text-cyan-950">
            Showing / দেখানো হচ্ছে <strong>{selectedClass}</strong> · {catalogLoading ? "Loading / লোড হচ্ছে…" : `${bilingualCourseCount(filteredCourses.length)} matching / মিলেছে`}
          </p>
        ) : null}
      </section>

      <RevealSection className="mt-6 flex flex-col gap-4 rounded-3xl border border-slate-200/80 bg-white/90 p-4 shadow-sm backdrop-blur-sm sm:flex-row sm:items-center sm:p-5">
        <div className="flex shrink-0 items-center gap-2 font-semibold text-slate-800">
          <Filter className="h-4 w-4" /> Filter courses / কোর্স বাছাই করুন
        </div>
        <div className={`grid flex-1 gap-3 sm:grid-cols-2 lg:justify-end ${catalogFilterVisibility.showClassFilter && catalogFilterVisibility.showLevelFilter ? "lg:grid-cols-5" : "lg:grid-cols-4"}`}>
          {catalogFilterVisibility.showClassFilter ? <label className="text-xs font-semibold text-slate-600">
            Class / শ্রেণি
            <select aria-label="Filter by class / শ্রেণি অনুযায়ী বাছুন" value={studentLevel} onChange={(event) => updateStudentLevel(event.target.value)} className="mt-1.5 block h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-900 outline-none transition focus:border-cyan-500 focus:bg-white focus:ring-2 focus:ring-cyan-100">
              <option value="All">All classes / সব শ্রেণি</option>
              {studentLevels.map((item) => <option key={item} value={item}>{bilingualTerm(item, classTranslations)}</option>)}
            </select>
          </label> : null}
          <label className="text-xs font-semibold text-slate-600">
            Subject / বিষয়
            <select aria-label="Filter by subject / বিষয় অনুযায়ী বাছুন" value={category} onChange={(event) => setCategory(event.target.value)} className="mt-1.5 block h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-900 outline-none transition focus:border-cyan-500 focus:bg-white focus:ring-2 focus:ring-cyan-100">
              {categories.map((item) => <option key={item} value={item}>{item === "All" ? "All subjects / সব বিষয়" : bilingualTerm(item, subjectTranslations)}</option>)}
            </select>
          </label>
          {catalogFilterVisibility.showLevelFilter ? <label className="text-xs font-semibold text-slate-600">
            Level / দক্ষতার স্তর
            <select aria-label="Filter by level / দক্ষতার স্তর অনুযায়ী বাছুন" value={level} onChange={(event) => setLevel(event.target.value)} className="mt-1.5 block h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-900 outline-none transition focus:border-cyan-500 focus:bg-white focus:ring-2 focus:ring-cyan-100">
              {levels.map((item) => <option key={item} value={item}>{item === "All" ? "All levels / সব স্তর" : bilingualTerm(item, levelTranslations)}</option>)}
            </select>
          </label> : null}
          <label className="text-xs font-semibold text-slate-600">
            Sort by / সাজান
            <select aria-label="Sort courses / কোর্স সাজান" value={sort} onChange={(event) => setSort(event.target.value as CourseSort)} className="mt-1.5 block h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-900 outline-none transition focus:border-cyan-500 focus:bg-white focus:ring-2 focus:ring-cyan-100">
              <option value="recommended">Recommended / প্রস্তাবিত</option>
              <option value="popular">Most popular / জনপ্রিয়</option>
              <option value="rating">Top rated / সর্বোচ্চ রেটিং</option>
              <option value="price-low">Price: low to high / কম দাম আগে</option>
            </select>
          </label>
          <label className="flex items-end">
            <span className="flex h-10 w-full items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-medium text-slate-700 transition hover:border-cyan-200 hover:bg-cyan-50/50">
              <input type="checkbox" checked={savedOnly} onChange={(event) => setSavedOnly(event.target.checked)} className="h-4 w-4 accent-cyan-700" />
              Saved courses only / শুধু সংরক্ষিত কোর্স ({savedCourseIds.length})
            </span>
          </label>
        </div>
      </RevealSection>
      {savedError ? <p role="status" className="mt-3 text-sm text-amber-800">{savedError}</p> : null}

      <div ref={catalogRef} id="course-catalog" className="scroll-mt-28">
      <RevealSection className="mt-9">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-700">Course catalog / কোর্স ক্যাটালগ</p>
            <h2 className="mt-1 text-2xl font-black tracking-tight text-slate-950">{catalogLoading ? "Finding courses / কোর্স খোঁজা হচ্ছে…" : `${selectedClass ? `${selectedClass} · ` : studentLevel === "All" ? "" : `${studentLevel} · `}${bilingualCourseCount(filteredCourses.length)}`}</h2>
          </div>
          {query || category !== "All" || studentLevel !== "All" || selectedClass || level !== "All" || savedOnly ? (
            <button type="button" onClick={() => { setQuery(""); setCategory("All"); setSelectedClass(null); updateStudentLevel("All"); setLevel("All"); setSavedOnly(false) }} className="text-sm font-semibold text-cyan-800 transition hover:text-cyan-950">
              Clear filters / ফিল্টার মুছুন
            </button>
          ) : null}
        </div>
        {catalogLoading ? (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3" aria-label="Loading courses / কোর্স লোড হচ্ছে">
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
            <p className="font-semibold">Course catalog unavailable / কোর্স ক্যাটালগ এখন দেখা যাচ্ছে না</p>
            <p className="mt-1">{catalogError}</p>
            <button type="button" onClick={() => window.location.reload()} className="mt-3 rounded-full bg-rose-800 px-4 py-2 font-semibold text-white transition hover:bg-rose-900">Try again / আবার চেষ্টা করুন</button>
          </div>
        ) : filteredCourses.length ? (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {filteredCourses.map((course) => (
              <Card key={course.id} className="course-card group overflow-hidden rounded-3xl border-slate-200/80 bg-white shadow-sm">
                <div className="flex items-center gap-2 border-b border-cyan-100 bg-cyan-50 px-4 py-2.5 text-xs font-semibold text-cyan-950 sm:text-sm">
                  <CalendarDays aria-hidden="true" className="h-4 w-4 shrink-0 text-cyan-700" />
                  <span>Batch starts / ব্যাচ শুরু: <time dateTime={course.kickoffAt || undefined}>{formatBatchStart(course)}</time></span>
                </div>
                <div className="relative overflow-hidden bg-slate-100">
                  <CourseArtwork course={{ title: course.title, category: course.category, image: course.image }} className="w-full transition duration-500 group-hover:scale-[1.02]" />
                  <div className="absolute left-3 top-3 flex flex-wrap items-center gap-2">
                    <Badge className="rounded-full border border-white/70 bg-white/90 text-slate-900 shadow-sm backdrop-blur">{bilingualTerm(course.level, levelTranslations)}</Badge>
                    {(course.content ?? []).some((module) => module.lessons.some((lesson) => lesson.isPreview && lesson.videoUrl)) ? (
                      <Badge className="rounded-full border border-emerald-200 bg-emerald-500 px-3 text-white shadow-md"><PlayCircle className="mr-1 h-3 w-3" />Free demo / ফ্রি ডেমো</Badge>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleSaved(course.id)}
                    aria-label={savedCourseIds.includes(course.id) ? `Remove ${course.title} from saved courses / সংরক্ষিত তালিকা থেকে সরান` : `Save ${course.title} / সংরক্ষণ করুন`}
                    aria-pressed={savedCourseIds.includes(course.id)}
                    className={`absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full shadow-sm transition ${savedCourseIds.includes(course.id) ? "bg-cyan-300 text-slate-950" : "bg-white/95 text-slate-700 hover:bg-white"}`}
                  >
                    <Bookmark className={`h-4 w-4 ${savedCourseIds.includes(course.id) ? "fill-current" : ""}`} />
                  </button>
                </div>
                <div className="space-y-4 p-5">
                  <div className="flex items-center justify-between gap-3 text-sm text-slate-500">
                    <span className="flex flex-wrap items-center gap-2"><Badge className="bg-teal-50 text-teal-900">{bilingualTerm(course.studentLevel, classTranslations)}</Badge><span className="font-semibold text-cyan-800">{bilingualTerm(course.category, subjectTranslations)}</span></span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800">
                      <Star className="h-3 w-3 fill-current" /> {course.reviewCount ? `${course.rating.toFixed(1)} · ${course.reviewCount}` : "No ratings / রেটিং নেই"}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-lg font-bold tracking-tight text-slate-950">{course.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-600">{course.shortDescription}</p>
                  </div>
                  {course.latestReviewComment ? <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-slate-600">Latest student review / শিক্ষার্থীর সাম্প্রতিক মতামত</p>
                    <blockquote className="mt-1 line-clamp-3 break-words text-sm leading-6 text-slate-700">“{course.latestReviewComment}”</blockquote>
                  </div> : null}
                  <div className="flex justify-between text-sm text-slate-600">
                    <span>Duration / মেয়াদ: {bilingualDuration(course.duration)} · {course.type === "Live" ? "Live / লাইভ" : course.type === "Recorded" ? "Recorded / রেকর্ডেড" : course.type === "Hybrid" ? "Hybrid / হাইব্রিড" : course.type}</span>
                    <span>{bilingualStudentCount(course.students)}</span>
                  </div>
                  <div className="text-xs leading-5 text-slate-500">Batch / ব্যাচ: {bilingualBatchMode(course.batch)} · Schedule / সময়সূচি: {bilingualSchedule(course.schedule)}</div>
                  <div className="flex items-center justify-between border-t border-slate-100 pt-4">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-slate-500">Course fee / কোর্স ফি</p>
                      <div className="flex flex-wrap items-baseline gap-2"><p className="text-xl font-black text-slate-950">৳ {bilingualNumber(course.finalPrice)}</p>{course.discount > 0 ? <span className="text-xs text-slate-400 line-through">৳ {bilingualNumber(course.price)}</span> : null}</div>
                      {course.discount > 0 ? <p className="text-xs font-semibold text-emerald-700">{bilingualNumber(course.discount)}% off / ছাড়</p> : null}
                    </div>
                    <Button asChild className="rounded-full bg-slate-950 text-white transition group-hover:bg-cyan-700">
                      <Link data-ripple href={`/courses/${course.id}`}>View course / বিস্তারিত দেখুন <ArrowRight className="ml-2 h-4 w-4" /></Link>
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-600">
            {selectedClass && !catalog.some((course) => matchesTopStudentClass(course.studentLevel, selectedClass))
              ? `No ${selectedClass} courses are available right now / এই মুহূর্তে ${selectedClass} শ্রেণির কোনো কোর্স নেই।`
              : selectedClass
                ? `No ${selectedClass} courses match your filters. Try changing your search or filters. / ${selectedClass} শ্রেণির কোনো কোর্স মেলেনি। অনুসন্ধান বা ফিল্টার পরিবর্তন করুন।`
                : "No courses match those filters. Try a different search. / এই ফিল্টারে কোনো কোর্স মেলেনি। অন্যভাবে খুঁজে দেখুন।"}
          </div>
        )}
      </RevealSection>
      </div>
    </div>
  )
}
