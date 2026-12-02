const dhakaTimeZone = "Asia/Dhaka"
const dateOnlyPattern = /^\d{4}-\d{2}-\d{2}$/
const dateTimePattern = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})$/

function dhakaDateParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: dhakaTimeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date)
  return Object.fromEntries(parts.map(({ type, value }) => [type, value]))
}

export function getDeadlineTimestamp(value?: string) {
  if (!value) return null
  if (dateOnlyPattern.test(value)) {
    const startOfDay = Date.parse(`${value}T00:00:00+06:00`)
    if (!Number.isFinite(startOfDay) || dhakaDateString(new Date(startOfDay)) !== value) return null
    return startOfDay + 86_400_000 - 1
  }
  const localDateTime = dateTimePattern.exec(value)
  if (localDateTime) {
    const timestamp = Date.parse(`${value}:00+06:00`)
    if (!Number.isFinite(timestamp)) return null
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: dhakaTimeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(timestamp))
    const formatted = Object.fromEntries(parts.map(({ type, value: partValue }) => [type, partValue]))
    if (`${formatted.year}-${formatted.month}-${formatted.day}` !== localDateTime[1] ||
      formatted.hour !== localDateTime[2] || formatted.minute !== localDateTime[3]) return null
    return timestamp
  }
  const timestamp = Date.parse(value)
  return Number.isFinite(timestamp) ? timestamp : null
}

function dhakaDateString(date: Date) {
  const parts = dhakaDateParts(date)
  return `${parts.year}-${parts.month}-${parts.day}`
}

export function toDhakaDateTimeInput(value?: string) {
  const timestamp = getDeadlineTimestamp(value)
  if (timestamp === null) return ""
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: dhakaTimeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(timestamp))
  const formatted = Object.fromEntries(parts.map(({ type, value: partValue }) => [type, partValue]))
  return `${formatted.year}-${formatted.month}-${formatted.day}T${formatted.hour}:${formatted.minute}`
}

export function fromDhakaDateTimeInput(value: string) {
  return getDeadlineTimestamp(value) === null ? "" : new Date(`${value}:00+06:00`).toISOString()
}

export function formatDhakaDateTime(value?: string) {
  const timestamp = getDeadlineTimestamp(value)
  return timestamp === null
    ? value || "No deadline"
    : new Intl.DateTimeFormat("en-BD", {
      timeZone: dhakaTimeZone,
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(timestamp))
}

export function isSubmittedLate(submittedAt: string, deadline?: string) {
  const deadlineTimestamp = getDeadlineTimestamp(deadline)
  const submissionTimestamp = Date.parse(submittedAt)
  return deadlineTimestamp !== null && Number.isFinite(submissionTimestamp) && submissionTimestamp > deadlineTimestamp
}

export function getQuizDeadline(quiz: { deadlineAt?: string; availableOn: string; practice?: boolean }) {
  if (getDeadlineTimestamp(quiz.deadlineAt) !== null) return quiz.deadlineAt ?? ""
  return quiz.practice ? "" : quiz.availableOn
}

export function applyLatePenalty(marks: number, penaltyPercent: number) {
  const safeMarks = Number.isFinite(marks) ? Math.max(0, marks) : 0
  const safePenalty = Number.isFinite(penaltyPercent) ? Math.min(100, Math.max(0, penaltyPercent)) : 0
  return Math.round((safeMarks * (1 - safePenalty / 100) + Number.EPSILON) * 100) / 100
}
