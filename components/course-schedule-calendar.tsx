"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { ArrowUpRight, CalendarClock, CalendarDays, ChevronLeft, ChevronRight, ClipboardList, Clock3, PlayCircle, RefreshCw, Video } from "lucide-react"
import { useLanguage } from "@/components/language-provider"

import type { CourseLearningWeek, CourseLesson } from "@/lib/learning"
import type { Language } from "@/lib/i18n/types"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { getDhakaDayKey, getWeeklyCourseScheduleDates, type WeeklyCourseSchedule } from "@/lib/course-schedule"

type AssignmentEvent = { id: string; title: string; dueDate: string }
type RoutineAudience = "student" | "admin" | "guest"
type ScheduleEvent = {
  id: string
  kind: "lesson" | "live" | "support" | "quiz" | "assignment"
  title: string
  date: string
  weekIndex?: number
  itemIndex?: number
  available: boolean
  href?: string
  weekly?: boolean
  routineDetails?: string
}

function dhakaDayKey(value: Date | string) {
  return getDhakaDayKey(value)
}

function eventDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00+06:00` : value
}

type ScheduleLabelKey = "course.schedule.legendVideo" | "course.schedule.legendClass" | "course.schedule.legendQuiz" | "course.schedule.legendAssignment"

function getEventLabel(kind: ScheduleEvent["kind"], t: (key: ScheduleLabelKey) => string) {
  const key: ScheduleLabelKey = kind === "lesson" ? "course.schedule.legendVideo" : kind === "live" || kind === "support" ? "course.schedule.legendClass" : kind === "quiz" ? "course.schedule.legendQuiz" : "course.schedule.legendAssignment"
  return t(key)
}

function getEventIcon(kind: ScheduleEvent["kind"]) {
  return kind === "lesson" ? Video : kind === "live" ? PlayCircle : kind === "support" ? CalendarClock : kind === "quiz" ? ClipboardList : CalendarDays
}

function getEventColor(kind: ScheduleEvent["kind"]) {
  return kind === "lesson" ? "bg-[#0891b2]" : kind === "live" ? "bg-[#7c3aed]" : kind === "support" ? "bg-[#e11d48]" : kind === "quiz" ? "bg-[#059669]" : "bg-[#d97706]"
}

function formatEventTime(value: string, language: Language = "en", allDayLabel = "All day") {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return allDayLabel
  return new Intl.DateTimeFormat(language === "bn" ? "bn-BD" : "en-BD", { timeZone: "Asia/Dhaka", hour: "numeric", minute: "2-digit" }).format(new Date(value))
}

export function CourseScheduleCalendar({
  courseId,
  lessons,
  availableLessons,
  weeks,
  assignments,
  previewMode,
  onOpenLesson,
  lessonHrefBase,
  kickoffAt = "",
  courseEndAt = "",
  courseDuration = "",
  weeklySchedules = [],
  audience = previewMode ? "admin" : "student",
  compactLayout = false,
}: {
  courseId: string
  lessons: CourseLesson[]
  availableLessons: CourseLesson[]
  weeks: CourseLearningWeek[]
  assignments: AssignmentEvent[]
  previewMode: boolean
  onOpenLesson?: (lesson: CourseLesson) => void
  lessonHrefBase?: string
  kickoffAt?: string
  courseEndAt?: string
  courseDuration?: string
  weeklySchedules?: WeeklyCourseSchedule[]
  audience?: RoutineAudience
  compactLayout?: boolean
}) {
  const router = useRouter()
  const { language, t } = useLanguage()
  const isBengali = language === "bn"
  const [clockNow, setClockNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setClockNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  const events = useMemo<ScheduleEvent[]>(() => {
    const now = clockNow
    const lessonEvents = lessons.flatMap((lesson) => lesson.releaseAt ? [{
      id: `lesson-${lesson.id}`, kind: "lesson" as const, title: lesson.title, date: lesson.releaseAt,
      weekIndex: lesson.weekIndex, available: new Date(lesson.releaseAt).getTime() <= now,
      href: lessonHrefBase ? `${lessonHrefBase}?lesson=${encodeURIComponent(lesson.id)}` : undefined,
    }] : [])
    const learningEvents = weeks.flatMap((week) => [
      ...week.liveClasses.filter((item) => Boolean(item.startAt)).map((item, itemIndex) => ({
        id: `live-${week.index}-${itemIndex}`, kind: "live" as const, title: item.title, date: item.startAt,
        weekIndex: week.index, itemIndex, available: item.hasLink && new Date(item.startAt).getTime() <= now,
        href: audience === "admin" ? `/admin/preview/courses/${encodeURIComponent(courseId)}#live-${week.index}-${itemIndex}` : audience === "guest" ? `/login?next=${encodeURIComponent(`/learn/${courseId}#live-${week.index}-${itemIndex}`)}` : `/learn/${encodeURIComponent(courseId)}#live-${week.index}-${itemIndex}`,
      })),
      ...(week.quiz?.availableOn ? [{
        id: `quiz-${week.index}`, kind: "quiz" as const, title: week.quiz.title, date: eventDate(week.quiz.availableOn),
        weekIndex: week.index, available: now >= new Date(eventDate(week.quiz.availableOn)).getTime(),
        href: audience === "admin" ? `/admin/preview/courses/${encodeURIComponent(courseId)}#quiz-${week.index}` : audience === "guest" ? `/login?next=${encodeURIComponent(`/quizzes/${courseId}/${week.index}`)}` : `/quizzes/${encodeURIComponent(courseId)}/${week.index}`,
      }] : []),
    ])
    const assignmentEvents = assignments.map((assignment) => ({
      id: `assignment-${assignment.id}`, kind: "assignment" as const, title: assignment.title, date: assignment.dueDate,
      available: true,
      href: audience === "admin" ? `/admin?tab=assignments#admin-assignment-${encodeURIComponent(assignment.id)}` : audience === "guest" ? `/login?next=${encodeURIComponent(`/dashboard/assignments#assignment-${assignment.id}`)}` : `/dashboard/assignments#assignment-${encodeURIComponent(assignment.id)}`,
    }))
    const weeklyEvents = weeklySchedules.flatMap((schedule) =>
      getWeeklyCourseScheduleDates(kickoffAt, courseDuration, schedule.days, courseEndAt).map((date) => ({
        id: `weekly-${schedule.kind}-${date}`,
        kind: schedule.kind,
        title: schedule.kind === "live" ? "Weekly live class" : "Weekly support class",
        date,
        available: false,
        weekly: true,
        routineDetails: schedule.details.trim(),
      })),
    )
    return [...lessonEvents, ...learningEvents, ...assignmentEvents, ...weeklyEvents]
      .filter((event) => Number.isFinite(new Date(event.date).getTime()))
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
  }, [lessons, weeks, assignments, lessonHrefBase, audience, courseId, clockNow, kickoffAt, courseEndAt, courseDuration, weeklySchedules])

  const todayDayKey = dhakaDayKey(new Date())
  const firstScheduledDay = compactLayout
    ? dhakaDayKey((events.find((event) => dhakaDayKey(event.date) >= todayDayKey) ?? events[0])?.date ?? todayDayKey)
    : todayDayKey
  const [month, setMonth] = useState(() => {
    const initialDate = new Date(`${firstScheduledDay}T12:00:00+06:00`)
    const parts = new Intl.DateTimeFormat("en", { timeZone: "Asia/Dhaka", year: "numeric", month: "numeric" }).formatToParts(initialDate)
    return { year: Number(parts.find((part) => part.type === "year")?.value), month: Number(parts.find((part) => part.type === "month")?.value) - 1 }
  })
  const [selectedDay, setSelectedDay] = useState(firstScheduledDay)
  const [routineOpen, setRoutineOpen] = useState(false)

  const days = useMemo(() => {
    const firstOfMonth = new Date(Date.UTC(month.year, month.month, 1))
    const offset = (firstOfMonth.getUTCDay() + 6) % 7
    const firstGridDay = new Date(Date.UTC(month.year, month.month, 1 - offset))
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(firstGridDay)
      date.setUTCDate(firstGridDay.getUTCDate() + index)
      return { date, key: date.toISOString().slice(0, 10), inMonth: date.getUTCMonth() === month.month }
    })
  }, [month])
  const eventsByDay = useMemo(() => {
    const map = new Map<string, ScheduleEvent[]>()
    events.forEach((event) => {
      const key = dhakaDayKey(event.date)
      if (key) map.set(key, [...(map.get(key) ?? []), event])
    })
    return map
  }, [events])
  const selectedEvents = eventsByDay.get(selectedDay) ?? []
  const selectedDate = new Date(`${selectedDay}T12:00:00+06:00`)
  const locale = isBengali ? "bn-BD" : "en-BD"
  const monthLabel = new Intl.DateTimeFormat(locale, { timeZone: "Asia/Dhaka", month: "long", year: "numeric" }).format(new Date(Date.UTC(month.year, month.month, 15)))
  const todayKey = dhakaDayKey(new Date(clockNow))

  function moveMonth(amount: number) {
    const next = new Date(Date.UTC(month.year, month.month + amount, 1))
    setMonth({ year: next.getUTCFullYear(), month: next.getUTCMonth() })
    setSelectedDay(new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth(), 1)).toISOString().slice(0, 10))
  }

  function goToToday() {
    const date = new Date(`${todayKey}T12:00:00+06:00`)
    setMonth({ year: date.getUTCFullYear(), month: date.getUTCMonth() })
    setSelectedDay(todayKey)
  }

  function openEvent(event: ScheduleEvent) {
    if (!event.available) return
    setRoutineOpen(false)
    if (event.kind === "lesson") {
      const lesson = availableLessons.find((item) => `lesson-${item.id}` === event.id)
      if (lesson && onOpenLesson) onOpenLesson(lesson)
      else if (event.href) window.location.assign(event.href)
      return
    }
    if (event.kind === "quiz" && event.weekIndex !== undefined) {
      if (previewMode) document.getElementById(event.id)?.scrollIntoView({ behavior: "smooth", block: "center" })
      else if (event.href) window.location.assign(event.href)
      return
    }
    if (event.kind === "live" && event.weekIndex !== undefined && event.itemIndex !== undefined) {
      if (previewMode) document.getElementById(event.id)?.scrollIntoView({ behavior: "smooth", block: "center" })
      else if (event.href) window.location.assign(event.href)
      return
    }
    if (event.href) window.location.assign(event.href)
  }

  return <section aria-labelledby="course-calendar-heading" className="mb-6 overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-950 shadow-sm dark:border-slate-700 dark:bg-[#111827]">
    <header className={`flex flex-col gap-3 border-b border-slate-200 bg-slate-50/80 sm:flex-row sm:items-center sm:justify-between dark:border-slate-700 dark:bg-[#172033] ${compactLayout ? "p-4" : "p-4 sm:p-6"}`}>
      <div>{compactLayout ? <><p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em] text-cyan-800 dark:text-cyan-300"><CalendarDays className="h-4 w-4" /> {isBengali ? "কোর্সের রুটিন · ঢাকা সময়" : "Course schedule · Dhaka time"}</p><h2 id="course-calendar-heading" className="mt-0.5 text-lg font-black text-slate-950 dark:text-slate-100 sm:text-xl">{isBengali ? "ক্লাস, ভিডিও ও মূল্যায়ন" : "Classes, videos & assessments"}</h2><p className="mt-0.5 text-xs leading-5 text-slate-600 dark:text-slate-300">{isBengali ? "ক্লাসের সময়সূচি দেখতে একটি তারিখ বাছুন।" : "Select a date to view its class schedule."}</p></> : <><p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.15em] text-[#155e75] dark:text-cyan-300"><CalendarDays className="h-4 w-4" /> {isBengali ? "সবার জন্য কোর্স রুটিন · ঢাকা সময়" : "Public course routine · Dhaka time"}</p><h2 id="course-calendar-heading" className="mt-1 text-xl font-black text-slate-950 dark:text-slate-100 sm:text-2xl">{isBengali ? "ক্লাস, ভিডিও ও মূল্যায়ন" : "Classes, videos & assessments"}</h2><p className="mt-1 text-sm leading-5 text-slate-700 dark:text-slate-300">{isBengali ? "ভর্তির আগে সময়সূচি দেখুন। পরিকল্পনা দেখতে একটি তারিখ বাছুন।" : "Check the schedule before enrolling. Select a date to see what is planned."}</p></>}</div>
      <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
        <button type="button" onClick={goToToday} className="min-h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-bold text-slate-800 transition hover:border-cyan-500 hover:bg-cyan-50 dark:border-slate-600 dark:bg-[#1e293b] dark:text-slate-100 dark:hover:bg-slate-700">{isBengali ? "আজ" : "Today"}</button>
        <button type="button" onClick={() => router.refresh()} aria-label={isBengali ? "কোর্সের রুটিন রিফ্রেশ করুন" : "Reload course routine"} title={isBengali ? "রুটিন রিফ্রেশ করুন" : "Reload routine"} className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-800 transition hover:border-cyan-500 hover:bg-cyan-50 dark:border-slate-600 dark:bg-[#1e293b] dark:text-slate-100 dark:hover:bg-slate-700"><RefreshCw className="h-4 w-4" /></button>
        <div className="flex min-h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white p-0.5 dark:border-slate-600 dark:bg-[#1e293b]">
          <button type="button" onClick={() => moveMonth(-1)} aria-label={t("course.schedule.previousMonth")} className="flex h-8 w-8 items-center justify-center rounded-md text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-700"><ChevronLeft className="h-4 w-4" /></button><p className="min-w-28 text-center text-sm font-bold text-slate-900 dark:text-slate-100 sm:min-w-32">{monthLabel}</p><button type="button" onClick={() => moveMonth(1)} aria-label={t("course.schedule.nextMonth")} className="flex h-8 w-8 items-center justify-center rounded-md text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-700"><ChevronRight className="h-4 w-4" /></button>
        </div>
      </div>
    </header>
    <div className={`grid gap-3 p-3 ${compactLayout ? "sm:p-4" : "sm:p-5"} lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.9fr)]`}>
      <div className={`min-w-0 rounded-xl border border-slate-200 bg-slate-50/70 dark:border-slate-700 dark:bg-[#0f172a] ${compactLayout ? "p-2 sm:p-3" : "p-2 sm:p-4"}`}>
        <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300 sm:text-xs">{(isBengali ? ["সোম", "মঙ্গল", "বুধ", "বৃহঃ", "শুক্র", "শনি", "রবি"] : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]).map((day) => <span key={day} className={compactLayout ? "py-1.5" : "py-2"}>{day}</span>)}</div>
        <div className="grid grid-cols-7 gap-1">{days.map(({ date, key, inMonth }) => {
          const dayEvents = eventsByDay.get(key) ?? []
          const isSelected = selectedDay === key
          const isToday = key === todayKey
          const eventKinds = new Set(dayEvents.map((event) => event.kind))
          const bubbleColor = eventKinds.size > 1 ? "bg-gradient-to-br from-cyan-600 via-violet-600 to-amber-500" : dayEvents[0] ? getEventColor(dayEvents[0].kind) : ""
          const hoverSummary = dayEvents.map((event) => `${getEventLabel(event.kind, t)}: ${event.title}`).join("\n")
          return <button key={key} type="button" onClick={() => { setSelectedDay(key); setRoutineOpen(true) }} title={hoverSummary || `${key} · no events scheduled`} aria-pressed={isSelected} aria-label={`${key}${dayEvents.length ? `, ${dayEvents.length} scheduled items: ${hoverSummary}` : ", no scheduled items"}`} className={`group relative flex ${compactLayout ? "min-h-9 sm:min-h-10" : "min-h-12 sm:min-h-[4.25rem]"} flex-col items-center justify-center rounded-lg border px-0.5 py-0.5 text-sm transition ${isSelected ? "border-[#0369a1] bg-[#eff6ff] shadow-sm ring-1 ring-[#0369a1] dark:bg-[#172554]" : "border-transparent bg-white hover:border-slate-300 hover:bg-slate-100 dark:bg-[#1e293b] dark:hover:bg-slate-700"} ${!inMonth ? "text-[#94a3b8] dark:text-slate-500" : "text-[#334155] dark:text-slate-200"}`}>
            {isToday ? <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-[#0369a1] dark:bg-cyan-300" /> : null}<span className={`flex items-center justify-center rounded-full font-bold transition group-hover:scale-110 ${compactLayout ? "h-7 w-7 text-xs sm:h-8 sm:w-8" : "h-8 w-8 text-sm sm:h-9 sm:w-9"} ${dayEvents.length ? `${bubbleColor} text-white shadow-sm` : isSelected ? "bg-[#dbeafe] text-[#0c4a6e] dark:bg-[#1e40af] dark:text-white" : inMonth ? "text-[#334155] group-hover:bg-slate-200 dark:text-slate-200 dark:group-hover:bg-slate-600" : "text-[#94a3b8] dark:text-slate-500"}`}>{date.getUTCDate()}</span><span className="mt-0.5 flex h-1 justify-center gap-0.5">{dayEvents.length > 1 ? dayEvents.slice(1, 5).map((event) => <span key={event.id} className={`h-1 w-1 rounded-full ${getEventColor(event.kind)}`} />) : null}</span>
          </button>
        })}</div>
        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1.5 border-t border-slate-200/80 pt-2 text-[10px] font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-300 sm:text-[11px]"><span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#7c3aed]" />{t("course.schedule.legendClass")}</span><span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#059669]" />{t("course.schedule.legendQuiz")}</span><span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#d97706]" />{t("course.schedule.legendAssignment")}</span><span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#0891b2]" />{t("course.schedule.legendVideo")}</span></div>
      </div>
      {compactLayout ? <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-[#192538] sm:p-4">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5 dark:border-slate-700"><div><p className="text-[10px] font-bold uppercase tracking-[0.12em] text-cyan-800 dark:text-cyan-300">{isBengali ? "নির্বাচিত সময়সূচি" : "Selected schedule"}</p><p className="mt-0.5 text-sm font-bold text-slate-900 dark:text-slate-100">{selectedDate.toLocaleDateString(locale, { timeZone: "Asia/Dhaka", weekday: "short", day: "numeric", month: "short", year: "numeric" })}</p></div><button type="button" onClick={() => setRoutineOpen(true)} className="shrink-0 rounded-lg px-2 py-1 text-[11px] font-bold text-cyan-800 hover:bg-cyan-50 dark:text-cyan-300 dark:hover:bg-slate-700">{isBengali ? "বিস্তারিত" : "Full details"}</button></div>
        <div className="mt-2 space-y-2">
          {selectedEvents.length ? selectedEvents.map((event) => {
            const Icon = getEventIcon(event.kind)
            const stateLabel = event.weekly ? (isBengali ? "সাপ্তাহিক" : "Weekly") : event.kind === "live" && !event.available ? (isBengali ? "নির্ধারিত · লিংক অপেক্ষমাণ" : "Scheduled · link may be pending") : event.available ? (isBengali ? "উপলভ্য" : "Available") : (isBengali ? "নির্ধারিত" : "Scheduled")
            return <button key={event.id} type="button" disabled={!event.available} onClick={() => openEvent(event)} className="group flex w-full items-start gap-2.5 rounded-lg border border-slate-100 bg-slate-50 p-2.5 text-left transition hover:border-cyan-200 hover:bg-cyan-50/70 disabled:cursor-default dark:border-slate-700 dark:bg-[#202f45] dark:hover:border-slate-600 dark:hover:bg-slate-700">
              <span className={`mt-0.5 rounded-md p-1.5 text-white ${getEventColor(event.kind)}`}><Icon className="h-3.5 w-3.5" /></span><span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-1.5"><span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{getEventLabel(event.kind, t)}</span><span className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold ${event.available ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" : event.weekly ? "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200" : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200"}`}>{stateLabel}</span></span><span className="mt-0.5 block break-words text-xs font-bold leading-4 text-slate-900 dark:text-slate-100">{event.title}</span><span className="mt-1 block text-[10px] font-medium text-slate-500 dark:text-slate-400">{event.weekly ? event.routineDetails || t("course.schedule.weeklySchedule") : `${formatEventTime(event.date, language, t("course.schedule.allDay"))} · ${isBengali ? "ঢাকা সময়" : "Dhaka time"}`}</span></span>{event.available ? <ArrowUpRight className="mt-1 h-3.5 w-3.5 shrink-0 text-slate-400 transition group-hover:text-cyan-800 dark:group-hover:text-cyan-300" /> : null}
            </button>
          }) : <div className="flex min-h-36 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 px-3 py-5 text-center dark:border-slate-700"><CalendarDays className="h-6 w-6 text-slate-400" /><p className="mt-2 text-xs font-bold text-slate-700 dark:text-slate-200">{isBengali ? "এই তারিখে কোনো সময়সূচি নেই" : "No schedule for this date"}</p><p className="mt-1 text-[11px] leading-4 text-slate-500 dark:text-slate-400">{isBengali ? "সময়সূচি দেখতে চিহ্নিত তারিখ বাছুন।" : "Choose a highlighted date to see its classes, videos, or deadlines."}</p></div>}
        </div>
      </div> : <div className="hidden min-h-64 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white p-6 text-center text-sm leading-6 text-slate-500 lg:flex dark:border-slate-700 dark:bg-[#192538] dark:text-slate-400">{t("course.schedule.selectDatePopup")}</div>}
    </div>
    <Dialog open={routineOpen} onOpenChange={setRoutineOpen}>
      <DialogContent className="max-h-[85dvh] max-w-lg overflow-y-auto rounded-2xl border-slate-200 bg-white p-0 text-slate-950 dark:border-slate-700 dark:bg-[#192538] dark:text-slate-100">
        <DialogHeader className="border-b border-slate-200 bg-gradient-to-r from-[#eff6ff] to-[#f5f3ff] px-5 py-5 pr-12 text-left sm:px-6 dark:border-slate-700 dark:from-[#172033] dark:to-[#1e1b4b]">
          <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-[#155e75] dark:text-[#67e8f9]">{isBengali ? "কোর্স রুটিন · ঢাকা সময়" : "Course routine · Dhaka time"}</p>
          <DialogTitle className="mt-1 text-xl font-black">{selectedDate.toLocaleDateString(locale, { timeZone: "Asia/Dhaka", weekday: "long", day: "numeric", month: "long", year: "numeric" })}</DialogTitle>
          <DialogDescription>{selectedEvents.length ? (isBengali ? `${selectedEvents.length}টি নির্ধারিত ইভেন্ট। চালু কোনো ইভেন্ট খুলতে সেটিতে চাপ দিন।` : `${selectedEvents.length} scheduled ${selectedEvents.length === 1 ? "item" : "items"}. Select an available item to open it.`) : (isBengali ? "এই তারিখে কোনো ক্লাস, ভিডিও, কুইজ বা অ্যাসাইনমেন্ট নির্ধারিত নেই।" : "No class, video release, quiz, or assignment is scheduled for this date.")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-2 p-4 sm:p-5">
          {selectedEvents.length ? selectedEvents.map((event) => {
            const Icon = getEventIcon(event.kind)
            const stateLabel = event.weekly ? t("course.schedule.weekly") : event.kind === "live" && !event.available ? t("course.schedule.scheduledLinkPending") : event.available ? t("course.schedule.open") : t("course.schedule.scheduled")
            return <button key={event.id} type="button" disabled={!event.available} onClick={() => openEvent(event)} className="group flex w-full items-start gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left transition hover:border-cyan-300 hover:bg-cyan-50/60 disabled:cursor-default disabled:bg-slate-50/70 disabled:opacity-80 dark:border-slate-700 dark:bg-[#202f45] dark:hover:border-slate-600 dark:hover:bg-slate-700 sm:p-3.5">
              <span className={`mt-0.5 rounded-lg p-2 text-white shadow-sm ${getEventColor(event.kind)}`}><Icon className="h-4 w-4" /></span><span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2"><span className="text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">{getEventLabel(event.kind, t)}</span><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${event.available ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" : event.weekly ? "bg-violet-50 text-violet-800 dark:bg-violet-950 dark:text-violet-200" : "bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-200"}`}>{stateLabel}</span></span><span className="mt-1 block break-words text-sm font-bold leading-5 text-slate-900 dark:text-slate-100">{event.title}</span><span className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400"><Clock3 className="h-3.5 w-3.5" />{event.weekly ? event.routineDetails || t("course.schedule.weeklySchedule") : formatEventTime(event.date, language, t("course.schedule.allDay"))} {!event.weekly ? <span className="text-slate-400">· {isBengali ? "ঢাকা" : "Dhaka"}</span> : null}</span></span>{event.available ? <ArrowUpRight className="mt-1 h-4 w-4 shrink-0 text-slate-400 transition group-hover:text-cyan-800 dark:group-hover:text-cyan-300" /> : null}
            </button>
          }) : <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center dark:border-slate-700 dark:bg-[#202f45]"><CalendarDays className="mx-auto h-7 w-7 text-slate-400" /><p className="mt-2 text-sm font-bold text-slate-700 dark:text-slate-200">{t("course.schedule.noEventsTitle")}</p><p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">{t("course.schedule.noEventsHelp")}</p></div>}
        </div>
      </DialogContent>
    </Dialog>
  </section>
}
