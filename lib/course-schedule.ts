export const courseWeekdays = [
  { value: 0, label: "রবি", fullLabel: "রবিবার" },
  { value: 1, label: "সোম", fullLabel: "সোমবার" },
  { value: 2, label: "মঙ্গল", fullLabel: "মঙ্গলবার" },
  { value: 3, label: "বুধ", fullLabel: "বুধবার" },
  { value: 4, label: "বৃহঃ", fullLabel: "বৃহস্পতিবার" },
  { value: 5, label: "শুক্র", fullLabel: "শুক্রবার" },
  { value: 6, label: "শনি", fullLabel: "শনিবার" },
] as const

export type WeeklyScheduleKind = "live" | "support"
export type WeeklyCourseSchedule = {
  kind: WeeklyScheduleKind
  days: number[]
  details: string
}

function toEnglishDigits(value: string) {
  return value.replace(/[০-৯]/g, (digit) => String("০১২৩৪৫৬৭৮৯".indexOf(digit)))
}

export function getDhakaDayKey(value: Date | string) {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date)
}

function parseDuration(duration: string) {
  const match = toEnglishDigits(duration).trim().match(/(\d+)\s*(weeks?|সপ্তাহ|months?|মাস|days?|দিন|years?|বছর)/i)
  if (!match) return null
  const amount = Number(match[1])
  const unit = match[2].toLowerCase()
  if (!Number.isSafeInteger(amount) || amount <= 0) return null
  if (unit === "week" || unit === "weeks" || unit === "সপ্তাহ") return { amount: amount * 7, unit: "days" as const }
  if (unit === "day" || unit === "days" || unit === "দিন") return { amount, unit: "days" as const }
  if (unit === "month" || unit === "months" || unit === "মাস") return { amount, unit: "months" as const }
  if (unit === "year" || unit === "years" || unit === "বছর") return { amount: amount * 12, unit: "months" as const }
  return null
}

function normalizeCourseDate(value: string) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const date = new Date(`${value}T00:00:00.000Z`)
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : ""
  }
  return getDhakaDayKey(value)
}

export function getCourseDurationWeeksBetween(startAt: string, endAt: string) {
  const startDay = getDhakaDayKey(startAt)
  const endDay = normalizeCourseDate(endAt)
  if (!startDay || !endDay) return null
  const start = new Date(`${startDay}T00:00:00.000Z`).getTime()
  const end = new Date(`${endDay}T00:00:00.000Z`).getTime()
  const inclusiveDays = Math.floor((end - start) / 86_400_000) + 1
  if (inclusiveDays < 1 || inclusiveDays > 3650) return null
  return Math.ceil(inclusiveDays / 7)
}

export function getCourseCalendarDayGap(fromAt: string, toAt: string) {
  const fromDay = getDhakaDayKey(fromAt)
  const toDay = getDhakaDayKey(toAt)
  if (!fromDay || !toDay) return null
  return Math.round(
    (new Date(`${toDay}T00:00:00.000Z`).getTime() - new Date(`${fromDay}T00:00:00.000Z`).getTime()) / 86_400_000,
  )
}

export function getCourseEndDateForWeeks(startAt: string, weeks: number) {
  const startDay = getDhakaDayKey(startAt)
  if (!startDay || !Number.isInteger(weeks) || weeks < 1 || weeks > 522) return ""
  const end = new Date(`${startDay}T00:00:00.000Z`)
  end.setUTCDate(end.getUTCDate() + weeks * 7 - 1)
  return end.toISOString().slice(0, 10)
}

export function getCourseScheduleEndDay(startAt: string, duration: string, courseEndAt = "") {
  const startDay = getDhakaDayKey(startAt)
  if (!startDay) return null
  if (courseEndAt) {
    const selectedEndDay = normalizeCourseDate(courseEndAt)
    if (!selectedEndDay || selectedEndDay < startDay) return null
    const inclusiveDays = Math.floor(
      (new Date(`${selectedEndDay}T00:00:00.000Z`).getTime() - new Date(`${startDay}T00:00:00.000Z`).getTime()) / 86_400_000,
    ) + 1
    return inclusiveDays <= 3650 ? selectedEndDay : null
  }
  const parsed = parseDuration(duration)
  if (!parsed) return null

  const start = new Date(`${startDay}T00:00:00.000Z`)
  if (parsed.unit === "days") {
    if (parsed.amount > 3650) return null
    start.setUTCDate(start.getUTCDate() + parsed.amount - 1)
  } else {
    if (parsed.amount > 120) return null
    const originalDay = start.getUTCDate()
    start.setUTCDate(1)
    start.setUTCMonth(start.getUTCMonth() + parsed.amount)
    const lastDayOfTargetMonth = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate()
    start.setUTCDate(Math.min(originalDay, lastDayOfTargetMonth) - 1)
  }
  return start.toISOString().slice(0, 10)
}

export function getCourseDurationWeeks(startAt: string, duration: string, courseEndAt = "") {
  const endDay = getCourseScheduleEndDay(startAt, duration, courseEndAt)
  return endDay ? getCourseDurationWeeksBetween(startAt, endDay) : null
}

export function getWeeklyCourseScheduleDates(startAt: string, duration: string, weekdays: number[], courseEndAt = "") {
  const startDay = getDhakaDayKey(startAt)
  const endDay = getCourseScheduleEndDay(startAt, duration, courseEndAt)
  if (!startDay || !endDay) return []

  const selectedDays = new Set(weekdays.filter((day) => Number.isInteger(day) && day >= 0 && day <= 6))
  if (!selectedDays.size) return []

  const date = new Date(`${startDay}T00:00:00.000Z`)
  const end = new Date(`${endDay}T00:00:00.000Z`)
  const dates: string[] = []
  while (date <= end) {
    if (selectedDays.has(date.getUTCDay())) dates.push(date.toISOString().slice(0, 10))
    date.setUTCDate(date.getUTCDate() + 1)
  }
  return dates
}
