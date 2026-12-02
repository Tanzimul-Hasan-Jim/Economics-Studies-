"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { ArrowUpRight, CalendarClock, CalendarDays, ChevronLeft, ChevronRight, ClipboardList, Clock3, PlayCircle, RefreshCw, Video } from "lucide-react"

import type { CourseLearningWeek, CourseLesson } from "@/lib/learning"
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

function getEventLabel(kind: ScheduleEvent["kind"]) {
  return kind === "lesson" ? "Video release" : kind === "live" ? "Live class" : kind === "support" ? "Support class" : kind === "quiz" ? "Quiz" : "Assignment"
}

function getEventIcon(kind: ScheduleEvent["kind"]) {
  return kind === "lesson" ? Video : kind === "live" ? PlayCircle : kind === "support" ? CalendarClock : kind === "quiz" ? ClipboardList : CalendarDays
}

function getEventColor(kind: ScheduleEvent["kind"]) {
  return kind === "lesson" ? "bg-[#0891b2]" : kind === "live" ? "bg-[#7c3aed]" : kind === "support" ? "bg-[#e11d48]" : kind === "quiz" ? "bg-[#059669]" : "bg-[#d97706]"
}

function formatEventTime(value: string) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return "All day"
  return new Intl.DateTimeFormat("en-BD", { timeZone: "Asia/Dhaka", hour: "numeric", minute: "2-digit" }).format(new Date(value))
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
}) {
  const router = useRouter()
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
  }, [lessons, weeks, assignments, previewMode, lessonHrefBase, audience, courseId, clockNow, kickoffAt, courseEndAt, courseDuration, weeklySchedules])

  const [month, setMonth] = useState(() => {
    const parts = new Intl.DateTimeFormat("en", { timeZone: "Asia/Dhaka", year: "numeric", month: "numeric" }).formatToParts(new Date())
    return { year: Number(parts.find((part) => part.type === "year")?.value), month: Number(parts.find((part) => part.type === "month")?.value) - 1 }
  })
  const [selectedDay, setSelectedDay] = useState(() => dhakaDayKey(new Date()))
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
  const monthLabel = new Intl.DateTimeFormat("en-BD", { timeZone: "Asia/Dhaka", month: "long", year: "numeric" }).format(new Date(Date.UTC(month.year, month.month, 15)))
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

  return <section aria-labelledby="course-calendar-heading" className="mb-6 overflow-hidden rounded-3xl border border-slate-200 bg-[#ffffff] text-slate-950 shadow-lg shadow-slate-900/5 dark:bg-[#111827]">
    <header className="flex flex-col gap-4 border-b border-slate-200 bg-gradient-to-r from-[#eff6ff] via-[#ffffff] to-[#f5f3ff] p-4 sm:p-6 md:flex-row md:items-center md:justify-between dark:from-[#172033] dark:via-[#111827] dark:to-[#1e1b4b]">
      <div><p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.15em] text-[#155e75] dark:text-[#67e8f9]"><CalendarDays className="h-4 w-4" /> Public course routine · Dhaka time</p><h2 id="course-calendar-heading" className="mt-1 text-xl font-black text-slate-950 sm:text-2xl">Classes, videos & assessments</h2><p className="mt-1 text-sm leading-5 text-slate-700 dark:text-slate-300">Check the schedule before enrolling. Select a date to see what is planned.</p></div>
      <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
        <button type="button" onClick={goToToday} className="min-h-10 rounded-xl border border-slate-300 bg-[#ffffff] px-3 text-sm font-bold text-slate-800 transition hover:border-cyan-500 hover:bg-cyan-50 dark:bg-[#1e293b] dark:text-slate-100 dark:hover:bg-slate-700">Today</button>
        <button type="button" onClick={() => router.refresh()} aria-label="Reload course routine" title="Reload routine" className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 bg-[#ffffff] text-slate-800 transition hover:border-cyan-500 hover:bg-cyan-50 dark:bg-[#1e293b] dark:text-slate-100 dark:hover:bg-slate-700"><RefreshCw className="h-4 w-4" /></button>
        <div className="flex min-h-10 items-center gap-1 rounded-xl border border-slate-300 bg-[#ffffff] p-1 dark:bg-[#1e293b]">
          <button type="button" onClick={() => moveMonth(-1)} aria-label="Previous month" className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"><ChevronLeft className="h-4 w-4" /></button><p className="min-w-28 text-center text-sm font-bold text-slate-900 sm:min-w-32">{monthLabel}</p><button type="button" onClick={() => moveMonth(1)} aria-label="Next month" className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"><ChevronRight className="h-4 w-4" /></button>
        </div>
      </div>
    </header>
    <div className="grid gap-4 p-3 sm:p-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(280px,0.85fr)]">
      <div className="min-w-0 rounded-2xl border border-slate-200 bg-slate-50/70 p-2 dark:bg-[#0f172a] sm:p-4">
        <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300 sm:text-xs">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => <span key={day} className="py-2">{day}</span>)}</div>
        <div className="grid grid-cols-7 gap-1">{days.map(({ date, key, inMonth }) => {
          const dayEvents = eventsByDay.get(key) ?? []
          const isSelected = selectedDay === key
          const isToday = key === todayKey
          const eventKinds = new Set(dayEvents.map((event) => event.kind))
          const bubbleColor = eventKinds.size > 1 ? "bg-gradient-to-br from-cyan-600 via-violet-600 to-amber-500" : dayEvents[0] ? getEventColor(dayEvents[0].kind) : ""
          const hoverSummary = dayEvents.map((event) => `${getEventLabel(event.kind)}: ${event.title}`).join("\n")
          return <button key={key} type="button" onClick={() => { setSelectedDay(key); setRoutineOpen(true) }} title={hoverSummary || `${key} · no events scheduled`} aria-pressed={isSelected} aria-label={`${key}${dayEvents.length ? `, ${dayEvents.length} scheduled items: ${hoverSummary}` : ", no scheduled items"}`} className={`group relative flex min-h-12 flex-col items-center justify-center rounded-xl border px-0.5 py-1 text-sm transition sm:min-h-[4.25rem] ${isSelected ? "border-[#0369a1] bg-[#eff6ff] shadow-sm ring-2 ring-[#0369a1] dark:bg-[#172554]" : "border-transparent bg-[#ffffff] hover:border-slate-300 hover:bg-slate-100 dark:bg-[#1e293b] dark:hover:bg-slate-700"} ${!inMonth ? "text-[#94a3b8] dark:text-slate-500" : "text-[#334155] dark:text-slate-200"}`}>
            {isToday ? <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-[#0369a1] dark:bg-cyan-300" /> : null}<span className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold transition group-hover:scale-110 sm:h-9 sm:w-9 ${dayEvents.length ? `${bubbleColor} text-white shadow-sm` : isSelected ? "bg-[#dbeafe] text-[#0c4a6e] dark:bg-[#1e40af] dark:text-white" : inMonth ? "text-[#334155] group-hover:bg-slate-200 dark:text-slate-200 dark:group-hover:bg-slate-600" : "text-[#94a3b8] dark:text-slate-500"}`}>{date.getUTCDate()}</span><span className="mt-1 flex h-1.5 justify-center gap-0.5">{dayEvents.length > 1 ? dayEvents.slice(1, 5).map((event) => <span key={event.id} className={`h-1.5 w-1.5 rounded-full ${getEventColor(event.kind)}`} />) : null}</span>
          </button>
        })}</div>
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 border-t border-slate-200/80 pt-3 text-[11px] font-semibold text-slate-700 dark:text-slate-300 sm:text-xs"><span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#7c3aed]" />Class</span><span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#059669]" />Quiz</span><span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#d97706]" />Assignment</span><span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#0891b2]" />Video release</span></div>
      </div>
      <div className="hidden min-h-64 items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white p-6 text-center text-sm leading-6 text-slate-500 lg:flex">Select a date to see its full schedule in a popup.</div>
    </div>
    <Dialog open={routineOpen} onOpenChange={setRoutineOpen}>
      <DialogContent className="max-h-[85dvh] max-w-lg overflow-y-auto rounded-3xl border-slate-200 bg-white p-0 text-slate-950">
        <DialogHeader className="border-b border-slate-200 bg-gradient-to-r from-[#eff6ff] to-[#f5f3ff] px-5 py-5 pr-12 text-left sm:px-6 dark:from-[#172033] dark:to-[#1e1b4b]">
          <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-[#155e75] dark:text-[#67e8f9]">Course routine · Dhaka time</p>
          <DialogTitle className="mt-1 text-xl font-black">{selectedDate.toLocaleDateString("en-BD", { timeZone: "Asia/Dhaka", weekday: "long", day: "numeric", month: "long", year: "numeric" })}</DialogTitle>
          <DialogDescription>{selectedEvents.length ? `${selectedEvents.length} scheduled ${selectedEvents.length === 1 ? "item" : "items"}. Select an available item to open it.` : "No class, video release, quiz, or assignment is scheduled for this date."}</DialogDescription>
        </DialogHeader>
        <div className="space-y-2 p-4 sm:p-5">
          {selectedEvents.length ? selectedEvents.map((event) => {
            const Icon = getEventIcon(event.kind)
            const stateLabel = event.weekly ? "Weekly" : event.kind === "live" && !event.available ? "Scheduled · link may be pending" : event.available ? "Open" : "Scheduled"
            return <button key={event.id} type="button" disabled={!event.available} onClick={() => openEvent(event)} className="group flex w-full items-start gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 text-left transition hover:border-cyan-300 hover:bg-cyan-50/60 disabled:cursor-default disabled:bg-slate-50/70 disabled:opacity-80 sm:p-4">
              <span className={`mt-0.5 rounded-xl p-2.5 text-white shadow-sm ${getEventColor(event.kind)}`}><Icon className="h-4 w-4" /></span><span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2"><span className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{getEventLabel(event.kind)}</span><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${event.available ? "bg-emerald-50 text-emerald-800" : event.weekly ? "bg-violet-50 text-violet-800" : "bg-amber-50 text-amber-800"}`}>{stateLabel}</span></span><span className="mt-1 block break-words text-sm font-bold leading-5 text-slate-900">{event.title}</span><span className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-slate-500"><Clock3 className="h-3.5 w-3.5" />{event.weekly ? event.routineDetails || "Weekly schedule" : formatEventTime(event.date)} {!event.weekly ? <span className="text-slate-400">· Dhaka</span> : null}</span></span>{event.available ? <ArrowUpRight className="mt-1 h-4 w-4 shrink-0 text-slate-400 transition group-hover:text-cyan-800" /> : null}
            </button>
          }) : <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center"><CalendarDays className="mx-auto h-8 w-8 text-slate-400" /><p className="mt-3 text-sm font-bold text-slate-700">No events scheduled for this date</p><p className="mt-1 text-xs leading-5 text-slate-500">Choose a different date to check its classes, video releases, quizzes, or deadlines.</p></div>}
        </div>
      </DialogContent>
    </Dialog>
  </section>
}
