export type ScheduledLiveClass = {
  title?: string
  startAt?: string
  durationMinutes?: number
}

type CourseSchedule = {
  id: string
  title?: string
  schedule?: string
  kickoffAt?: string
  courseEndAt?: string
  liveClassDays?: number[]
  content?: Array<{ liveClasses?: ScheduledLiveClass[] }>
}

type EventSlot = {
  courseId: string
  courseTitle: string
  title: string
  start: number
  end: number
}

const DEFAULT_LIVE_CLASS_DURATION_MINUTES = 60

function dhakaDateKey(value?: string) {
  if (!value) return ""
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value
  const timestamp = Date.parse(value)
  if (!Number.isFinite(timestamp)) return ""
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date(timestamp))
  const date = Object.fromEntries(parts.map(({ type, value: part }) => [type, part]))
  return `${date.year}-${date.month}-${date.day}`
}

export function parseRoutineTimeRange(value?: string) {
  if (!value) return null
  const normalized = value.replace(/[০-৯]/g, (digit) => String("০১২৩৪৫৬৭৮৯".indexOf(digit)))
  const match = normalized.match(/(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?\s*(?:-|–|—|\bto\b)\s*(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?/i)
  if (!match) return null
  const [, startHourRaw, startMinuteRaw = "0", startPeriodRaw, endHourRaw, endMinuteRaw = "0", endPeriodRaw] = match
  let startHour = Number(startHourRaw)
  let endHour = Number(endHourRaw)
  const startMinute = Number(startMinuteRaw)
  const endMinute = Number(endMinuteRaw)
  let startPeriod = startPeriodRaw?.replaceAll(".", "").toLowerCase()
  let endPeriod = endPeriodRaw?.replaceAll(".", "").toLowerCase()
  const localizedPeriod = /দুপুর|বিকাল|সন্ধ্যা|রাত/.test(normalized)
    ? "pm"
    : /সকাল|ভোর/.test(normalized) ? "am" : undefined
  if (!startPeriod && localizedPeriod) startPeriod = localizedPeriod
  if (!endPeriod && localizedPeriod) endPeriod = localizedPeriod
  if (!startPeriod && endPeriod) startPeriod = endPeriod
  if (!endPeriod && startPeriod) endPeriod = startPeriod
  if ((!startPeriod && (startHour > 12 || endHour > 12)) || (!startPeriod && startHour === 0)) {
    if (startHour > 23 || endHour > 23) return null
  } else {
    if (!startPeriod || !endPeriod || startHour < 1 || startHour > 12 || endHour < 1 || endHour > 12) return null
    startHour = (startHour % 12) + (startPeriod === "pm" ? 12 : 0)
    endHour = (endHour % 12) + (endPeriod === "pm" ? 12 : 0)
  }
  if (startMinute > 59 || endMinute > 59) return null
  const startMinutes = startHour * 60 + startMinute
  let endMinutes = endHour * 60 + endMinute
  if (endMinutes <= startMinutes) endMinutes += 24 * 60
  const durationMinutes = endMinutes - startMinutes
  if (durationMinutes > 480) return null
  return { startMinutes: startMinutes % (24 * 60), durationMinutes }
}

export function hasParseableRoutineTimeRange(value?: string) {
  return parseRoutineTimeRange(value) !== null
}

function formatRoutineClockTime(totalMinutes: number) {
  const hour24 = Math.floor(totalMinutes / 60) % 24
  const minute = totalMinutes % 60
  const period = hour24 >= 12 ? "PM" : "AM"
  const hour12 = hour24 % 12 || 12
  return `${hour12}:${String(minute).padStart(2, "0")} ${period}`
}

/** Normalize newly entered ranges; callers should preserve unchanged legacy values. */
export function normalizeRoutineTimeRange(value?: string) {
  const parsed = parseRoutineTimeRange(value)
  if (!parsed) return null
  const endMinutes = (parsed.startMinutes + parsed.durationMinutes) % (24 * 60)
  return `${formatRoutineClockTime(parsed.startMinutes)}–${formatRoutineClockTime(endMinutes)}`
}

export function routineScheduleChanged(
  existingSchedule: string | undefined,
  submittedSchedule: string | undefined,
  existingDays: number[] | undefined,
  submittedDays: number[],
) {
  const scheduleChanged = submittedSchedule !== undefined && submittedSchedule.trim() !== (existingSchedule ?? "").trim()
  const previousDays = existingDays ?? []
  const previousSet = new Set(previousDays)
  const liveDaysChanged = previousSet.size !== new Set(submittedDays).size || submittedDays.some((day) => !previousSet.has(day))
  return scheduleChanged || liveDaysChanged
}

export function shouldValidateRoutineTimeRange(liveDays: number[], isCreate: boolean, routineChanged = true) {
  return liveDays.length > 0 && (isCreate || routineChanged)
}

function weeklyRoutineSlots(course: CourseSchedule): EventSlot[] {
  const routine = parseRoutineTimeRange(course.schedule)
  const startDay = dhakaDateKey(course.kickoffAt)
  const endDay = dhakaDateKey(course.courseEndAt)
  const days = new Set((course.liveClassDays ?? []).filter((day) => Number.isInteger(day) && day >= 0 && day <= 6))
  if (!routine || !startDay || !endDay || startDay > endDay || !days.size) return []
  const cursor = new Date(`${startDay}T00:00:00.000Z`)
  const lastDay = new Date(`${endDay}T00:00:00.000Z`)
  const slots: EventSlot[] = []
  while (cursor <= lastDay) {
    const dateKey = cursor.toISOString().slice(0, 10)
    const weekday = new Date(`${dateKey}T12:00:00+06:00`).getUTCDay()
    if (days.has(weekday)) {
      const startHour = Math.floor(routine.startMinutes / 60)
      const startMinute = routine.startMinutes % 60
      const start = Date.parse(`${dateKey}T${String(startHour).padStart(2, "0")}:${String(startMinute).padStart(2, "0")}:00+06:00`)
      slots.push({
        courseId: course.id,
        courseTitle: course.title || "Course",
        title: "Weekly live class",
        start,
        end: start + routine.durationMinutes * 60_000,
      })
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }
  return slots
}

function slotsForCourse(course: CourseSchedule): EventSlot[] {
  const datedSlots = (course.content ?? []).flatMap((module) => (module.liveClasses ?? []).flatMap((event) => {
    const start = event.startAt ? Date.parse(event.startAt) : Number.NaN
    if (!Number.isFinite(start)) return []
    const duration = Number.isInteger(event.durationMinutes) && (event.durationMinutes ?? 0) > 0
      ? event.durationMinutes as number
      : DEFAULT_LIVE_CLASS_DURATION_MINUTES
    return [{
      courseId: course.id,
      courseTitle: course.title || "Course",
      title: event.title?.trim() || "Live class",
      start,
      end: start + duration * 60_000,
    }]
  }))
  return [...datedSlots, ...weeklyRoutineSlots(course)]
}

/** Returns a pair when two dated live classes overlap. Missing durations use the legacy-safe 60 minute default. */
export function findLiveClassConflict(
  candidate: CourseSchedule,
  otherCourses: CourseSchedule[],
): { candidate: EventSlot; existing: EventSlot } | null {
  const events = [candidate, ...otherCourses.filter((course) => course.id !== candidate.id)].flatMap(slotsForCourse)
    .sort((left, right) => left.start - right.start)

  for (let leftIndex = 0; leftIndex < events.length; leftIndex += 1) {
    const left = events[leftIndex]
    for (let rightIndex = leftIndex + 1; rightIndex < events.length; rightIndex += 1) {
      const right = events[rightIndex]
      if (right.start >= left.end) break
      const involvesCandidate = left.courseId === candidate.id || right.courseId === candidate.id
      if (involvesCandidate && left.courseId !== right.courseId && left.start < right.end && right.start < left.end) {
        return left.courseId === candidate.id
          ? { candidate: left, existing: right }
          : { candidate: right, existing: left }
      }
    }
  }
  return null
}

export function formatLiveClassConflict(conflict: NonNullable<ReturnType<typeof findLiveClassConflict>>) {
  const date = new Intl.DateTimeFormat("en-BD", {
    timeZone: "Asia/Dhaka",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(conflict.candidate.start))
  return `This instructor already has “${conflict.existing.title}” in “${conflict.existing.courseTitle}” at ${date}. Choose a non-overlapping time.`
}
