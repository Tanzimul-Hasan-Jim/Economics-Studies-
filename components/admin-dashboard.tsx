"use client"

import { FormEvent, useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import Image from "next/image"
import { BellRing, BookOpen, Check, CheckCircle, ClipboardList, Copy, CreditCard, GraduationCap, LayoutDashboard, LoaderCircle, Megaphone, MessageCircle, Plus, ShieldAlert, ShieldCheck, Trash2, Upload, UserRound, Users, XCircle } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { CatalogPageEditor } from "@/components/catalog-page-editor"
import { AdminBooksEditor } from "@/components/admin-books-editor"
import { AdminBookOrders } from "@/components/admin-book-orders"
import { LandingPageEditor } from "@/components/landing-page-editor"
import { AdminModuleErrorBoundary } from "@/components/admin-module-error-boundary"
import { AdminAboutEditor } from "@/components/admin-about-editor"
import { ProfileEditor } from "@/components/admin-profile-editor"
import { CourseScheduleEditor } from "@/components/course-schedule-editor"
import { PaymentAdminPanel } from "@/components/payment-admin-panel"
import { SessionPolicyPanel } from "@/components/session-policy-panel"
import { AdminLessonQuestions } from "@/components/admin-lesson-questions"
import { AdminNoticeComposer } from "@/components/admin-notice-composer"
import { AdminGeneralNoticeBoard } from "@/components/admin-general-notice-board"
import type { LocalizedCourseContent, ManagedCourse, ManagedLesson, ManagedModule } from "@/lib/course-store"
import { getCoursePaymentCode } from "@/lib/course-payment"
import { omitKeys } from "@/lib/utils"
import { formatDhakaDateTime, fromDhakaDateTimeInput, toDhakaDateTimeInput } from "@/lib/grading"
import { googleDriveImageUrlFromShareLink } from "@/lib/google-drive"
import { versionCourseArtworkUrl } from "@/lib/course-artwork-url"
import { normalizeRoutineTimeRange, parseRoutineTimeRange } from "@/lib/instructor-schedule"
import { useLanguage } from "@/components/language-provider"
import { useOperationFeedback } from "@/components/operation-feedback"
import { POLLING_INTERVAL_MS } from "@/lib/polling-policy"
import {
  courseWeekdays,
  getCourseCalendarDayGap,
  getCourseDurationWeeks,
  getCourseDurationWeeksBetween,
  getCourseEndDateForWeeks,
  getCourseScheduleEndDay,
  getDhakaDayKey,
} from "@/lib/course-schedule"

type Student = { id: string; name: string; email: string; createdAt: string; profileImage?: string | null; accountStatus: "PENDING" | "APPROVED" | "REJECTED" }
type Assignment = { id: string; title: string; description: string; courseId: string; courseTitle: string; dueDate: string; maxMarks: number; latePenaltyPercent: number; maxFileSizeMb: number }
type Submission = { id: string; assignmentId: string; assignmentTitle: string; studentName: string; answer?: string; fileName?: string; fileSize?: number; fileUrl?: string; submittedAt: string; marks: number | null; rawMarks?: number | null; isLate?: boolean; latePenaltyPercent?: number; feedback: string }
type Enrollment = { userId: string; courseId: string; studentName: string; studentEmail: string; courseTitle: string; completedLessonCount: number; totalLessonCount: number; progressPercent: number }
type EnrollmentRemoval = { id: string; userId: string; studentName: string; studentEmail: string; courseId: string; courseTitle: string; removedByName: string; message: string; removedAt: string }
type Instructor = { id: string; name: string; email: string; createdAt: string; accountStatus: "PENDING" | "APPROVED" | "REJECTED" }
type AdminAccountResponse = { accounts: Instructor[]; mainAdminUserId: string; activeAdminCount: number; activeInstructorProfileCount: number }
type DashboardData = { courses: ManagedCourse[]; students: Student[]; instructors: Instructor[]; mainAdminUserId: string; activeAdminCount: number; activeInstructorProfileCount: number; assignments: Assignment[]; submissions: Submission[]; enrollments: Enrollment[]; enrollmentRemovals: EnrollmentRemoval[] }
type CourseDraft = {
  title: string; studentLevel: string; whatsappGroupUrl: string; category: string; level: "Beginner" | "Intermediate" | "Advanced"
  type: "Live" | "Hybrid" | "Recorded"; language: string; description: string
  shortDescription: string; instructor: string; duration: string; batch: string; schedule: string; supportClassSchedule: string
  liveClassDays: number[]; supportClassDays: number[]; seatCapacity: number | null
  kickoffAt: string; courseEndAt: string; publishAt: string; reviewOpenAt: string; price: number; discount: number
  featuredOrder: number; image: string; learningOutcomes: string; published: boolean; enrollmentOpen: boolean; content: string
  localized: LocalizedCourseContent
}

const inputClass = "mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-cyan-400 dark:focus:ring-cyan-900"
const emptyCourse: CourseDraft = {
  title: "", studentLevel: "", whatsappGroupUrl: "", category: "Economics", level: "Beginner", type: "Recorded", language: "বাংলা",
  description: "", shortDescription: "", instructor: "", duration: "", batch: "Self-paced",
  schedule: "On-demand", supportClassSchedule: "", liveClassDays: [], supportClassDays: [], seatCapacity: null, kickoffAt: "", courseEndAt: "", publishAt: "", reviewOpenAt: "", price: 0, discount: 0,
  featuredOrder: 0, image: "/placeholder.jpg", learningOutcomes: "", published: false, enrollmentOpen: true,
  localized: { version: 1 },
  content: JSON.stringify(Array.from({ length: 6 }, (_, index) => ({
    title: `Week ${index + 1}`,
    duration: "",
    startAt: "",
    lessons: [{ title: "", videoUrl: "", releaseAt: "", thumbnail: "", materials: [], submodules: [] }],
    liveClasses: [],
  })), null, 2),
}

function WeekdayPicker({ label, selectedDays, onChange }: { label: string; selectedDays: number[]; onChange: (days: number[]) => void }) {
  const { t } = useLanguage()
  const weekdayKeys = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] as const
  return (
    <fieldset className="rounded-xl border border-slate-200 bg-white p-3 sm:col-span-2 dark:border-slate-700 dark:bg-slate-900">
      <legend className="px-1 text-sm font-semibold text-slate-800 dark:text-slate-100">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {courseWeekdays.map((day) => {
          const checked = selectedDays.includes(day.value)
          return (
            <button
              key={day.value}
              type="button"
              aria-label={t(`catalog.day.${weekdayKeys[day.value]}`)}
              aria-pressed={checked}
              onClick={() => onChange(
                checked
                  ? selectedDays.filter((selectedDay) => selectedDay !== day.value)
                  : [...selectedDays, day.value].sort((a, b) => a - b),
              )}
              className={`inline-flex min-h-11 min-w-14 items-center justify-center gap-1.5 rounded-lg border-2 px-3 text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-600 focus-visible:ring-offset-2 ${checked ? "border-cyan-700 bg-cyan-700 text-white shadow-sm dark:border-cyan-400 dark:bg-cyan-700 dark:text-white" : "border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"}`}
            >
              {checked ? <Check aria-hidden="true" className="h-4 w-4" /> : null}
              {t(`catalog.day.${weekdayKeys[day.value]}`).slice(0, 3)}
            </button>
          )
        })}
      </div>
      <p className="mt-2 text-xs text-slate-500 dark:text-slate-300">{t("admin.weekdayPickerHelp")}</p>
    </fieldset>
  )
}

function dateTimeInput(value?: string) {
  if (!value) return ""
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 16)
}

function getCourseModuleCount(content: string) {
  try {
    const parsed: unknown = JSON.parse(content)
    return Array.isArray(parsed) ? parsed.length : 0
  } catch {
    return 0
  }
}

function shiftCourseDateByDays(value: string | undefined, dayGap: number) {
  if (!value || !dayGap) return value ?? ""
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value)
  const dhakaDateTime = dateOnly ? "" : toDhakaDateTimeInput(value)
  const sourceDay = dateOnly ? value : dhakaDateTime.slice(0, 10)
  if (!sourceDay) return value
  const date = new Date(`${sourceDay}T00:00:00.000Z`)
  if (Number.isNaN(date.getTime())) return value
  date.setUTCDate(date.getUTCDate() + dayGap)
  const shiftedDay = date.toISOString().slice(0, 10)
  if (dateOnly) return shiftedDay
  return fromDhakaDateTimeInput(`${shiftedDay}${dhakaDateTime.slice(10)}`) || value
}

function shiftLessonScheduleDates(lesson: ManagedLesson, dayGap: number): ManagedLesson {
  return {
    ...lesson,
    ...(lesson.releaseAt ? { releaseAt: shiftCourseDateByDays(lesson.releaseAt, dayGap) } : {}),
    ...(lesson.submodules ? { submodules: lesson.submodules.map((submodule) => shiftLessonScheduleDates(submodule, dayGap)) } : {}),
  }
}

function shiftCourseContentDates(content: string, dayGap: number) {
  if (!dayGap) return content
  try {
    const modules = JSON.parse(content) as ManagedModule[]
    if (!Array.isArray(modules)) return content
    return JSON.stringify(modules.map((module) => ({
      ...module,
      ...(module.startAt ? { startAt: shiftCourseDateByDays(module.startAt, dayGap) } : {}),
      lessons: module.lessons.map((lesson) => shiftLessonScheduleDates(lesson, dayGap)),
      ...(module.liveClasses ? {
        liveClasses: module.liveClasses.map((liveClass) => ({
          ...liveClass,
          startAt: shiftCourseDateByDays(liveClass.startAt, dayGap),
        })),
      } : {}),
      ...(module.quiz ? {
        quiz: {
          ...module.quiz,
          ...(module.quiz.availableOn ? { availableOn: shiftCourseDateByDays(module.quiz.availableOn, dayGap) } : {}),
          ...(module.quiz.deadlineAt ? { deadlineAt: shiftCourseDateByDays(module.quiz.deadlineAt, dayGap) } : {}),
        },
      } : {}),
    })), null, 2)
  } catch {
    return content
  }
}

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, cache: "no-store" })
  const raw = await response.text()
  let result: { error?: string; code?: string; issues?: Array<{ path?: Array<string | number>; field?: string; message?: string }> } | null = null
  if (raw) {
    try {
      result = JSON.parse(raw) as { error?: string; code?: string; issues?: Array<{ path?: Array<string | number>; field?: string; message?: string }> }
    } catch {
      result = null
    }
  }
  if (!response.ok) {
    const requestError = new Error(
      result?.error ||
        (response.status === 413
          ? "The uploaded file is too large for the server limit."
          : `The request could not be completed (${response.status}).`),
    ) as Error & { code?: string; issues?: Array<{ path?: Array<string | number>; field?: string; message?: string }> }
    requestError.code = result?.code
    requestError.issues = result?.issues
    throw requestError
  }
  return (result ?? {}) as T
}

function timeInputValue(totalMinutes: number) {
  return `${String(Math.floor(totalMinutes / 60) % 24).padStart(2, "0")}:${String(totalMinutes % 60).padStart(2, "0")}`
}

function timeInputLabel(value: string) {
  if (!value) return ""
  const [hourText, minute] = value.split(":")
  const hour = Number(hourText)
  return `${hour % 12 || 12}:${minute} ${hour >= 12 ? "PM" : "AM"}`
}

function RoutineTimeRangeFields({ value, onChange, label, help, startLabel, endLabel, inputRef, error }: {
  value: string; onChange: (value: string) => void; label: string; help: string; startLabel: string; endLabel: string
  inputRef: { current: HTMLInputElement | null }; error?: string
}) {
  const parsed = parseRoutineTimeRange(value)
  const initialStart = parsed ? timeInputValue(parsed.startMinutes) : ""
  const initialEnd = parsed ? timeInputValue((parsed.startMinutes + parsed.durationMinutes) % 1440) : ""
  const [start, setStart] = useState(initialStart)
  const [end, setEnd] = useState(initialEnd)
  const lastEmitted = useRef(value)

  useEffect(() => {
    if (value === lastEmitted.current) return
    const next = parseRoutineTimeRange(value)
    setStart(next ? timeInputValue(next.startMinutes) : "")
    setEnd(next ? timeInputValue((next.startMinutes + next.durationMinutes) % 1440) : "")
    lastEmitted.current = value
  }, [value])

  function updateRange(nextStart: string, nextEnd: string) {
    setStart(nextStart)
    setEnd(nextEnd)
    const next = nextStart && nextEnd ? normalizeRoutineTimeRange(`${timeInputLabel(nextStart)}–${timeInputLabel(nextEnd)}`) ?? "" : ""
    lastEmitted.current = next
    onChange(next)
  }

  return <fieldset className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
    <legend className="px-1 text-sm font-medium text-slate-900 dark:text-slate-100">{label}</legend>
    <div className="grid grid-cols-2 gap-3">
      <label className="text-xs font-medium">{startLabel}<input id="schedule" data-field="schedule" ref={inputRef} type="time" className={inputClass} value={start} aria-invalid={Boolean(error)} aria-describedby={error ? "course-live-time-error" : undefined} onChange={(event) => updateRange(event.target.value, end)} /></label>
      <label className="text-xs font-medium">{endLabel}<input type="time" className={inputClass} value={end} aria-invalid={Boolean(error)} aria-describedby={error ? "course-live-time-error" : undefined} onChange={(event) => updateRange(start, event.target.value)} /></label>
    </div>
    <p className="mt-2 text-xs text-slate-500">{help}</p>
    {error ? <p id="course-live-time-error" role="alert" className="mt-2 text-sm font-semibold text-red-700">{error}</p> : null}
  </fieldset>
}

export function AdminDashboard({ adminName, isMainAdmin }: { adminName: string; isMainAdmin: boolean }) {
  const { language, t } = useLanguage()
  const ui = (english: string, bengali: string) => language === "bn" ? bengali : english
  const feedback = useOperationFeedback()
  const [tab, setTab] = useState<"courses" | "books" | "catalog" | "showcase" | "about" | "assignments" | "questions" | "students" | "instructors" | "payments" | "security" | "notices" | "generalNotices" | "profile">("courses")
  const [data, setData] = useState<DashboardData>({ courses: [], students: [], instructors: [], mainAdminUserId: "", activeAdminCount: 0, activeInstructorProfileCount: 0, assignments: [], submissions: [], enrollments: [], enrollmentRemovals: [] })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [courseFormError, setCourseFormError] = useState("")
  const [scheduleFieldError, setScheduleFieldError] = useState("")
  const [notice, setNotice] = useState("")
  const [editingId, setEditingId] = useState<string | null>(null)
  const [copyAssignmentsFromId, setCopyAssignmentsFromId] = useState<string | null>(null)
  const [courseEditorOpen, setCourseEditorOpen] = useState(false)
  const dashboardRef = useRef<HTMLDivElement>(null)
  const courseEditorRef = useRef<HTMLDivElement>(null)
  const scheduleInputRef = useRef<HTMLInputElement>(null)
  const assignmentFormRef = useRef<HTMLDivElement>(null)
  const assignmentTitleRef = useRef<HTMLInputElement>(null)
  const [courseDraft, setCourseDraft] = useState<CourseDraft>(emptyCourse)
  const [studentDraft, setStudentDraft] = useState({ name: "", email: "", phoneNumber: "", password: "", profilePicture: null as File | null })
  const [instructorDraft, setInstructorDraft] = useState({ name: "", email: "", phoneNumber: "", password: "" })
  const [enrollmentDraft, setEnrollmentDraft] = useState({ userId: "", courseId: "" })
  const [removingEnrollment, setRemovingEnrollment] = useState<{ userId: string; courseId: string; studentName: string; courseTitle: string; password: string; error: string } | null>(null)
  const [deletingStudent, setDeletingStudent] = useState<{ id: string; name: string; password: string; error: string } | null>(null)
  const [assignmentDraft, setAssignmentDraft] = useState({ title: "", description: "", courseId: "", dueDate: "", maxMarks: 100, latePenaltyPercent: 10, maxFileSizeMb: 10 })
  const [editingAssignmentId, setEditingAssignmentId] = useState<string | null>(null)
  const [grades, setGrades] = useState<Record<string, { marks: string; feedback: string }>>({})
  const [pendingWork, setPendingWork] = useState<Record<string, number>>({})
  const [thumbnailUploadProgress, setThumbnailUploadProgress] = useState<number | null>(null)
  const [thumbnailPreviewVersion, setThumbnailPreviewVersion] = useState<string | undefined>()

  useEffect(() => {
    const requestedTab = new URLSearchParams(window.location.search).get("tab")
    if (requestedTab === "instructors" && isMainAdmin) setTab(requestedTab)
    else if (requestedTab === "questions" || requestedTab === "payments" || requestedTab === "books" || requestedTab === "showcase" || requestedTab === "about" || requestedTab === "security" || requestedTab === "notices" || requestedTab === "generalNotices") setTab(requestedTab)
  }, [isMainAdmin])

  const load = useCallback(async () => {
    setError("")
    const [courses, students, accounts, assignmentData, enrollmentData] = await Promise.all([
      api<ManagedCourse[]>("/api/admin/courses"),
      api<Student[]>("/api/admin/students"),
      isMainAdmin ? api<AdminAccountResponse>("/api/admin/instructors") : Promise.resolve({ accounts: [], mainAdminUserId: "", activeAdminCount: 0, activeInstructorProfileCount: 0 }),
      api<{ assignments: Assignment[]; submissions: Submission[] }>("/api/assignments"),
      api<{ enrollments: Enrollment[]; removals: EnrollmentRemoval[] }>("/api/admin/enrollments?include=removals"),
    ])
    setData({ courses, students, instructors: accounts.accounts, mainAdminUserId: accounts.mainAdminUserId, activeAdminCount: accounts.activeAdminCount, activeInstructorProfileCount: accounts.activeInstructorProfileCount, assignments: assignmentData.assignments, submissions: assignmentData.submissions, enrollments: enrollmentData.enrollments, enrollmentRemovals: enrollmentData.removals })
    setGrades(Object.fromEntries(assignmentData.submissions.map((item) => [item.id, { marks: item.rawMarks == null ? item.marks === null ? "" : String(item.marks) : String(item.rawMarks), feedback: item.feedback }])))
    if (courses[0]) {
      setAssignmentDraft((current) => current.courseId ? current : { ...current, courseId: courses[0].id })
      setEnrollmentDraft((current) => current.courseId ? current : { ...current, courseId: courses[0].id })
    }
    if (students[0]) setEnrollmentDraft((current) => current.userId ? current : { ...current, userId: students[0].id })
  }, [isMainAdmin])

  useEffect(() => {
    load().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Unable to load admin data."))
      .finally(() => setLoading(false))
  }, [load])

  useEffect(() => {
    let active = true
    let checking = false
    const refresh = async () => {
      if (!active || checking || document.visibilityState !== "visible" || !navigator.onLine) return
      checking = true
      try {
        const [result, pendingPayments] = await Promise.all([
          api<{ notifications: Array<{ kind: string; isRead?: boolean }> }>("/api/student/notifications"),
          api<{ bookOrders?: Array<{ id: string }> }>("/api/admin/payment-requests/notifications"),
        ])
        if (!active) return
        const counts: Record<string, number> = { payments: 0, books: pendingPayments.bookOrders?.length ?? 0, assignments: 0, questions: 0, students: 0, security: 0 }
        for (const item of result.notifications ?? []) {
          const tabId = item.kind === "payment" ? "payments"
            : item.kind === "submission" ? "assignments"
              : item.kind === "lesson_question" ? "questions"
                : item.kind === "approval" ? "students"
                  : item.kind === "security" ? "security" : ""
          if (tabId) counts[tabId] += 1
        }
        setPendingWork(counts)
      } catch {
        // Notification status is supplemental; keep the dashboard usable if this poll fails.
      } finally {
        checking = false
      }
    }
    void refresh()
    const refreshWhenVisible = () => { if (document.visibilityState === "visible") void refresh() }
    const timer = window.setInterval(() => void refresh(), POLLING_INTERVAL_MS.adminDashboard)
    document.addEventListener("visibilitychange", refreshWhenVisible)
    window.addEventListener("online", refreshWhenVisible)
    return () => { active = false; window.clearInterval(timer); document.removeEventListener("visibilitychange", refreshWhenVisible); window.removeEventListener("online", refreshWhenVisible) }
  }, [])

  useEffect(() => {
    const requestedTab = new URLSearchParams(window.location.search).get("tab")
    if (requestedTab === "assignments" || requestedTab === "payments" || requestedTab === "books") setTab(requestedTab)
  }, [])

  useEffect(() => {
    const saveFocusedForm = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "s") return
      const target = event.target
      if (!(target instanceof Element)) return
      const form = target.closest("form")
      if (!(form instanceof HTMLFormElement) || !dashboardRef.current?.contains(form)) return
      event.preventDefault()
      form.requestSubmit()
    }

    window.addEventListener("keydown", saveFocusedForm)
    return () => window.removeEventListener("keydown", saveFocusedForm)
  }, [])

  useEffect(() => {
    if (tab !== "assignments" || !window.location.hash) return
    const frame = window.requestAnimationFrame(() => document.getElementById(decodeURIComponent(window.location.hash.slice(1)))?.scrollIntoView({ behavior: "smooth", block: "center" }))
    return () => window.cancelAnimationFrame(frame)
  }, [tab, data.assignments.length])

  useEffect(() => {
    if (!courseEditorOpen) return
    const frame = window.requestAnimationFrame(() => {
      courseEditorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [courseEditorOpen])

  function showError(cause: unknown) {
    setError(cause instanceof Error ? cause.message : "The request could not be completed.")
    setNotice("")
    feedback.showError(cause)
  }

  async function runAction(action: () => Promise<unknown>, message: string, onError?: (cause: unknown) => void) {
    setBusy(true)
    setError("")
    setNotice("")
    try {
      const result = await action()
      await load()
      const notificationWarning = result && typeof result === "object" && "notificationWarning" in result && typeof result.notificationWarning === "string"
        ? result.notificationWarning
        : ""
      setNotice(notificationWarning ? `${message} ${notificationWarning}` : message)
      feedback.showSuccess()
    } catch (cause) {
      if (onError) onError(cause)
      else showError(cause)
    } finally {
      setBusy(false)
    }
  }

  async function uploadCourseThumbnail(file?: File) {
    if (!file) return
    setBusy(true)
    setError("")
    setNotice("")
    setThumbnailUploadProgress(0)
    try {
      const formData = new FormData()
      formData.set("purpose", "course-thumbnail")
      formData.set("file", file)
      const uploaded = await new Promise<{ url: string }>((resolve, reject) => {
        const request = new XMLHttpRequest()
        request.open("POST", "/api/admin/site-images")
        request.timeout = 60_000
        request.upload.onprogress = (event) => {
          if (event.lengthComputable) setThumbnailUploadProgress(Math.min(100, Math.round(event.loaded / event.total * 100)))
        }
        request.onload = () => {
          let result: { error?: string; url?: string } = {}
          try { result = JSON.parse(request.responseText) as typeof result } catch { /* handled as a generic upload error */ }
          if (request.status >= 200 && request.status < 300 && result.url) resolve({ url: result.url })
          else reject(new Error(result.error || t("admin.thumbnailUploadFailed")))
        }
        request.onerror = () => reject(new Error(t("admin.thumbnailUploadFailed")))
        request.ontimeout = () => reject(new Error(t("admin.thumbnailUploadFailed")))
        request.onabort = () => reject(new Error(t("admin.thumbnailUploadFailed")))
        request.send(formData)
      })
      setCourseDraft((current) => ({ ...current, image: uploaded.url }))
      setThumbnailPreviewVersion(Date.now().toString())
      setThumbnailUploadProgress(100)
      setNotice(t("admin.thumbnailUploadReady"))
    } catch (cause) {
      showError(cause)
    } finally {
      setBusy(false)
      window.setTimeout(() => setThumbnailUploadProgress(null), 700)
    }
  }

  function editCourse(course: ManagedCourse) {
    setCourseFormError("")
    setScheduleFieldError("")
    const courseEndAt = course.courseEndAt || (course.kickoffAt ? getCourseScheduleEndDay(course.kickoffAt, course.duration) ?? "" : "")
    const durationWeeks = course.kickoffAt && courseEndAt
      ? getCourseDurationWeeksBetween(course.kickoffAt, courseEndAt)
      : null
    setEditingId(course.id)
    setThumbnailPreviewVersion(course.artworkVersion)
    setCopyAssignmentsFromId(null)
    setCourseEditorOpen(true)
    setCourseDraft({
      title: course.title, studentLevel: course.studentLevel || "Honours", whatsappGroupUrl: course.whatsappGroupUrl ?? "", category: course.category, level: course.level as CourseDraft["level"],
      type: course.type as CourseDraft["type"], language: course.language ?? "English",
      description: course.localized?.description?.en ?? course.description, shortDescription: course.localized?.shortDescription?.en ?? course.shortDescription, instructor: course.instructor,
      duration: durationWeeks ? `${durationWeeks} weeks` : "", batch: course.batch ?? "Self-paced", schedule: course.schedule ?? "On-demand",
      supportClassSchedule: course.supportClassSchedule ?? "", seatCapacity: course.seatCapacity ?? null,
      liveClassDays: course.liveClassDays ?? [], supportClassDays: course.supportClassDays ?? [],
      kickoffAt: dateTimeInput(course.kickoffAt),
      courseEndAt,
      publishAt: dateTimeInput(course.publishAt), reviewOpenAt: dateTimeInput(course.reviewOpenAt),
      price: course.price, discount: course.discount, featuredOrder: course.featuredOrder ?? 0, image: course.image,
      enrollmentOpen: course.enrollmentOpen !== false,
      learningOutcomes: (course.learningOutcomes ?? []).join("\n"),
      published: course.published !== false,
      localized: course.localized ?? { version: 1 },
      content: JSON.stringify(course.content ?? course.curriculum.map((module) => ({
        title: module.title,
        duration: module.duration,
        startAt: "",
        lessons: module.items.map((title) => ({ title, videoUrl: "", materials: [], submodules: [] })),
      })), null, 2),
    })
    setTab("courses")
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  function duplicateCourse(course: ManagedCourse) {
    editCourse(course)
    setEditingId(null)
    setCopyAssignmentsFromId(course.id)
    setCourseDraft((current) => ({
      ...current,
      title: `${course.title.slice(0, 113)} (Copy)`,
      publishAt: "",
      published: false,
      featuredOrder: 0,
    }))
    setError("")
    setNotice("")
  }

  function startCourseCreation() {
    setCourseFormError("")
    setScheduleFieldError("")
    setEditingId(null)
    setCopyAssignmentsFromId(null)
    setCourseDraft(emptyCourse)
    setTab("courses")
    setCourseEditorOpen(true)
  }

  function updateCourseStart(value: string) {
    setCourseDraft((current) => {
      if (!value) return { ...current, kickoffAt: "", courseEndAt: "", duration: "" }
      const dayGap = getCourseCalendarDayGap(current.kickoffAt, value)
      if (dayGap === null) {
        const weeks = current.courseEndAt ? getCourseDurationWeeksBetween(value, current.courseEndAt) : null
        return {
          ...current,
          kickoffAt: value,
          courseEndAt: weeks ? current.courseEndAt : "",
          duration: weeks ? `${weeks} weeks` : "",
        }
      }
      if (!dayGap) {
        const weeks = current.courseEndAt ? getCourseDurationWeeksBetween(value, current.courseEndAt) : null
        return { ...current, kickoffAt: value, duration: weeks ? `${weeks} weeks` : "" }
      }
      const courseEndAt = current.courseEndAt
        ? copyAssignmentsFromId
          ? shiftCourseDateByDays(current.courseEndAt, dayGap)
          : current.courseEndAt
        : ""
      const weeks = courseEndAt ? getCourseDurationWeeksBetween(value, courseEndAt) : null
      return {
        ...current,
        kickoffAt: value,
        courseEndAt: courseEndAt && weeks ? courseEndAt : "",
        duration: weeks ? `${weeks} weeks` : "",
        reviewOpenAt: shiftCourseDateByDays(current.reviewOpenAt, dayGap),
        content: shiftCourseContentDates(current.content, dayGap),
      }
    })
  }

  function updateCourseEnd(value: string) {
    setCourseDraft((current) => {
      const weeks = value && current.kickoffAt ? getCourseDurationWeeksBetween(current.kickoffAt, value) : null
      return {
        ...current,
        courseEndAt: value,
        duration: weeks ? `${weeks} weeks` : "",
      }
    })
  }

  function updateCourseContent(content: string) {
    const moduleCount = getCourseModuleCount(content)
    setCourseDraft((current) => {
      const next = { ...current, content }
      if (moduleCount <= getCourseModuleCount(current.content) || !current.kickoffAt) return next
      const currentDurationWeeks = getCourseDurationWeeks(current.kickoffAt, current.duration, current.courseEndAt)
      if (currentDurationWeeks === null || moduleCount <= currentDurationWeeks) return next
      const extendedEndDate = getCourseEndDateForWeeks(current.kickoffAt, moduleCount)
      return extendedEndDate
        ? { ...next, courseEndAt: extendedEndDate, duration: `${moduleCount} weeks` }
        : next
    })
  }

  async function saveCourse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setCourseFormError("")
    setScheduleFieldError("")
    let content: unknown
    try {
      content = JSON.parse(courseDraft.content)
      if (!Array.isArray(content)) throw new Error("Curriculum must be a JSON array.")
    } catch (cause) {
      showError(cause)
      return
    }
    const fields = omitKeys(courseDraft, ["content", "learningOutcomes"])
    const { learningOutcomes } = courseDraft
    const courseFields = {
      ...fields,
      kickoffAt: fields.kickoffAt ? new Date(fields.kickoffAt).toISOString() : "",
      publishAt: fields.publishAt ? new Date(fields.publishAt).toISOString() : "",
      reviewOpenAt: fields.reviewOpenAt ? new Date(fields.reviewOpenAt).toISOString() : "",
      learningOutcomes: learningOutcomes.split("\n").map((item) => item.trim()).filter(Boolean),
      localized: {
        ...courseDraft.localized,
        version: 1 as const,
        title: { ...courseDraft.localized.title, en: courseDraft.title },
        category: { ...courseDraft.localized.category, en: courseDraft.category },
        shortDescription: { ...courseDraft.localized.shortDescription, en: courseDraft.shortDescription },
        description: { ...courseDraft.localized.description, en: courseDraft.description },
        batchName: { ...courseDraft.localized.batchName, en: courseDraft.batch },
      },
    }
    const copiedAssignmentCount = copyAssignmentsFromId
      ? data.assignments.filter((assignment) => assignment.courseId === copyAssignmentsFromId).length
      : 0
    const successMessage = editingId
      ? "Course updated."
      : copyAssignmentsFromId
        ? `Course duplicated${copiedAssignmentCount ? ` with ${copiedAssignmentCount} assignments` : ""}. Review it before publishing.`
        : courseDraft.published
          ? "Course created and published."
          : "Course created as a draft. Publish it to display publicly."
    await runAction(async () => {
      const saved = await api<{ notificationWarning?: string }>("/api/admin/courses", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingId
          ? { id: editingId, course: { ...courseFields, content } }
          : { ...courseFields, content, ...(copyAssignmentsFromId ? { copyAssignmentsFromId } : {}) }),
      })
      if (editingId) {
        const refreshedCourses = await api<ManagedCourse[]>("/api/admin/courses")
        const persisted = refreshedCourses.find((course) => course.id === editingId)
        if (!persisted || persisted.image !== courseFields.image || persisted.enrollmentOpen !== courseFields.enrollmentOpen) {
          throw new Error("The server did not confirm the saved thumbnail and enrollment setting. Your changes are still open; please try saving again.")
        }
      }
      setEditingId(null)
      setCopyAssignmentsFromId(null)
      setCourseDraft(emptyCourse)
      setCourseEditorOpen(false)
      return saved
    }, successMessage, (cause) => {
      const code = cause && typeof cause === "object" && "code" in cause ? cause.code : undefined
      const localizedMessage = code === "INVALID_LIVE_CLASS_SCHEDULE"
        ? t("admin.invalidLiveSchedule")
        : cause instanceof Error ? cause.message : t("admin.saveFailed")
      setCourseFormError(localizedMessage)
      setScheduleFieldError(code === "INVALID_LIVE_CLASS_SCHEDULE" ? t("admin.invalidLiveSchedule") : "")
      setError("")
      setNotice("")
      feedback.showError(code === "INVALID_LIVE_CLASS_SCHEDULE" ? localizedMessage : cause, code === "INVALID_LIVE_CLASS_SCHEDULE" ? { issues: [{ field: "schedule", message: localizedMessage }] } : undefined)
      window.requestAnimationFrame(() => {
        courseEditorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
        if (code === "INVALID_LIVE_CLASS_SCHEDULE") scheduleInputRef.current?.focus({ preventScroll: true })
      })
    })
  }

  async function uploadMaterial(file?: File, rethrow = false, onProgress?: (percent: number) => void) {
    if (!file) return
    setBusy(true)
    setError("")
    let pendingFilename = ""
    try {
      const upload = await api<{
        filename: string
        upload: { method: "PUT"; url: string; headers?: Record<string, string> } | { method: "POST"; url: string; fields: Record<string, string> }
      }>("/api/admin/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: file.name, type: file.type, size: file.size }),
      })
      pendingFilename = upload.filename
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest()
        xhr.open(upload.upload.method, upload.upload.url)
        if (upload.upload.method === "PUT") {
          for (const [key, value] of Object.entries(upload.upload.headers ?? {})) xhr.setRequestHeader(key, value)
        }
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable) onProgress?.(Math.min(100, Math.round(event.loaded / event.total * 100)))
        }
        xhr.onload = () => xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error("The storage provider rejected the upload."))
        xhr.onerror = () => reject(new Error("The storage provider could not be reached."))
        xhr.onabort = () => reject(new Error("The upload was interrupted."))
        if (upload.upload.method === "POST") {
          const form = new FormData()
          for (const [key, value] of Object.entries(upload.upload.fields)) form.append(key, value)
          form.append("file", file)
          xhr.send(form)
        } else {
          xhr.send(file)
        }
      })
      const completeUpload = () => api<{ name: string; url: string; type: string }>("/api/admin/upload/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filename: upload.filename }),
      })
      let material: { name: string; url: string; type: string }
      try { material = await completeUpload() } catch { material = await completeUpload() }
      onProgress?.(100)
      return material
    } catch (cause) {
      if (pendingFilename) await fetch(`/api/admin/upload?filename=${encodeURIComponent(pendingFilename)}`, { method: "DELETE" }).catch(() => undefined)
      showError(cause)
      if (rethrow) throw cause
      return undefined
    } finally {
      setBusy(false)
    }
  }

  async function createStudent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await runAction(async () => {
      if (studentDraft.profilePicture) {
        const form = new FormData()
        form.set("name", studentDraft.name)
        form.set("email", studentDraft.email)
        form.set("phoneNumber", studentDraft.phoneNumber)
        form.set("password", studentDraft.password)
        form.set("profileImage", studentDraft.profilePicture)
        await api("/api/admin/students", { method: "POST", body: form })
      } else {
        await api("/api/admin/students", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: studentDraft.name, email: studentDraft.email, phoneNumber: studentDraft.phoneNumber, password: studentDraft.password }) })
      }
      setStudentDraft({ name: "", email: "", phoneNumber: "", password: "", profilePicture: null })
    }, t("admin.students.created"))
  }

  async function createInstructor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await runAction(async () => {
      const instructor = await api<Instructor>("/api/admin/instructors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(instructorDraft),
      })
      setInstructorDraft({ name: "", email: "", phoneNumber: "", password: "" })
      return instructor
    }, t("admin.instructors.created"))
  }

  async function setAdminStatus(instructor: Instructor, accountStatus: "APPROVED" | "REJECTED") {
    const action = accountStatus === "REJECTED" ? ui("Deactivate this administrator? Their courses will be transferred to you and their sessions revoked.", "এই অ্যাডমিনকে নিষ্ক্রিয় করবেন? তাঁর কোর্স আপনার কাছে যাবে এবং সব সেশন বাতিল হবে।") : ui("Approve this administrator account?", "এই অ্যাডমিন অ্যাকাউন্ট অনুমোদন করবেন?")
    if (!window.confirm(action)) return
    await runAction(() => api("/api/admin/instructors", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: instructor.id, accountStatus }) }), accountStatus === "REJECTED" ? ui("Administrator access revoked.", "অ্যাডমিনের প্রবেশাধিকার বাতিল হয়েছে।") : ui("Administrator approved.", "অ্যাডমিন অনুমোদিত হয়েছে।"))
  }

  async function removeInstructor(instructor: Instructor) {
    if (!window.confirm(ui(`Remove access for ${instructor.name}? Their account will be retained for history, courses transferred, and credentials revoked.`, `${instructor.name}-এর প্রবেশাধিকার সরাবেন? ইতিহাসের জন্য অ্যাকাউন্ট থাকবে, কোর্স স্থানান্তর হবে এবং সেশন/রিসেট টোকেন বাতিল হবে।`))) return
    await runAction(() => api("/api/admin/instructors", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: instructor.id }) }), ui("Administrator access removed safely.", "অ্যাডমিনের প্রবেশাধিকার নিরাপদে সরানো হয়েছে।"))
  }

  async function uploadStudentPicture(studentId: string, file?: File) {
    if (!file) return
    const form = new FormData()
    form.set("profileImage", file)
    await runAction(async () => {
      const result = await api<{ profileImage: string }>(`/api/admin/students/${studentId}`, { method: "PATCH", body: form })
      setData((current) => ({ ...current, students: current.students.map((student) => student.id === studentId ? { ...student, profileImage: result.profileImage } : student) }))
    }, t("admin.students.profileUpdated"))
  }

  async function createAssignment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const dueDate = fromDhakaDateTimeInput(assignmentDraft.dueDate)
    if (!dueDate) {
      showError(new Error(t("admin.assignment.invalidDeadline")))
      return
    }
    const wasEditing = Boolean(editingAssignmentId)
    await runAction(async () => {
      await api("/api/assignments", {
        method: editingAssignmentId ? "PUT" : "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingAssignmentId ? { id: editingAssignmentId } : {}),
          ...assignmentDraft,
          dueDate,
          maxMarks: Number(assignmentDraft.maxMarks),
          latePenaltyPercent: Number(assignmentDraft.latePenaltyPercent),
          maxFileSizeMb: Number(assignmentDraft.maxFileSizeMb),
        }),
      })
      setEditingAssignmentId(null)
      setAssignmentDraft({
        title: "",
        description: "",
        courseId: data.courses[0]?.id ?? "",
        dueDate: "",
        maxMarks: 100,
        latePenaltyPercent: 10,
        maxFileSizeMb: 10,
      })
    }, wasEditing ? t("admin.assignment.updated") : t("admin.assignment.created"))
  }

  function editAssignment(item: Assignment) {
    setEditingAssignmentId(item.id)
    setAssignmentDraft({
      title: item.title,
      description: item.description,
      courseId: item.courseId,
      dueDate: toDhakaDateTimeInput(item.dueDate),
      maxMarks: item.maxMarks,
      latePenaltyPercent: item.latePenaltyPercent ?? 10,
      maxFileSizeMb: item.maxFileSizeMb ?? 10,
    })
    setError("")
    setNotice("")
    window.requestAnimationFrame(() => {
      assignmentFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
      assignmentTitleRef.current?.focus({ preventScroll: true })
    })
  }

  async function createEnrollment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await runAction(() => api("/api/admin/enrollments", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(enrollmentDraft),
    }), t("admin.students.enrolledSuccess"))
  }

  async function confirmRemoveEnrollment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!removingEnrollment) return
    if (!removingEnrollment.password) {
      setRemovingEnrollment({ ...removingEnrollment, error: t("admin.students.enterInstructorPassword") })
      return
    }
    setBusy(true)
    setError("")
    setNotice("")
    setRemovingEnrollment((current) => current ? { ...current, error: "" } : null)
    try {
      const result = await api<{ success: boolean; message: string }>("/api/admin/enrollments", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: removingEnrollment.userId,
          courseId: removingEnrollment.courseId,
          password: removingEnrollment.password,
        }),
      })
      setRemovingEnrollment(null)
      await load()
      setNotice(`Student removed from course (${result.message}).`)
      feedback.showSuccess()
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Could not remove this enrollment."
      setRemovingEnrollment((current) => current ? { ...current, error: message } : null)
      feedback.showError(cause)
    } finally {
      setBusy(false)
    }
  }

  async function confirmDeleteStudent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!deletingStudent) return
    setBusy(true)
    setError("")
    setNotice("")
    try {
      await api(`/api/admin/students/${deletingStudent.id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: deletingStudent.password }),
      })
      setDeletingStudent(null)
      await load()
      setNotice("Student account and related records deleted.")
      feedback.showSuccess()
    } catch (cause) {
      setDeletingStudent((current) => current ? { ...current, error: cause instanceof Error ? cause.message : "Could not delete this student." } : null)
      feedback.showError(cause)
    } finally {
      setBusy(false)
    }
  }

  async function gradeSubmission(event: FormEvent<HTMLFormElement>, submission: Submission) {
    event.preventDefault()
    const grade = grades[submission.id]
    await runAction(() => api("/api/assignments/submissions", {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ submissionId: submission.id, marks: Number(grade?.marks), feedback: grade?.feedback ?? "" }),
    }), "Evaluation saved.")
  }

  const tabs = [
    { id: "courses" as const, label: t("admin.tab.courses"), icon: BookOpen },
    { id: "books" as const, label: t("admin.tab.books"), icon: BookOpen },
    { id: "catalog" as const, label: t("admin.tab.catalog"), icon: LayoutDashboard },
    { id: "showcase" as const, label: t("admin.tab.showcase"), icon: GraduationCap },
    { id: "about" as const, label: t("nav.aboutUs"), icon: Users },
    { id: "assignments" as const, label: t("admin.tab.assignments"), icon: ClipboardList },
    { id: "questions" as const, label: t("admin.tab.questions"), icon: MessageCircle },
    { id: "students" as const, label: t("admin.tab.students"), icon: Users },
    ...(isMainAdmin ? [{ id: "instructors" as const, label: t("admin.tab.instructors"), icon: GraduationCap }] : []),
    { id: "payments" as const, label: t("admin.tab.payments"), icon: CreditCard },
    { id: "security" as const, label: t("admin.tab.security"), icon: ShieldAlert },
    { id: "notices" as const, label: t("admin.tab.notices"), icon: Megaphone },
    { id: "generalNotices" as const, label: t("admin.tab.generalNoticeBoard"), icon: BellRing },
    { id: "profile" as const, label: t("admin.tab.profile"), icon: UserRound },
  ]

  return (
    <div ref={dashboardRef} className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-7 flex flex-wrap items-end justify-between gap-4 rounded-[2rem] border border-slate-200/80 bg-white p-5 shadow-sm sm:p-7">
        <div>
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-cyan-800"><ShieldCheck className="h-4 w-4" /> {t("admin.secureWorkspace")}</p>
          <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-950">{t("admin.welcome", { name: adminName })}</h1>
          {isMainAdmin ? <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-amber-400 bg-amber-50 px-3 py-1 text-xs font-extrabold text-[#071b36]"><ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />{ui("Main Instructor · Super Admin", "প্রধান শিক্ষক · সুপার অ্যাডমিন")}</span> : null}
          <p className="mt-1 text-slate-600">{t("admin.description")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 font-medium text-slate-700"><BookOpen className="mr-2 inline h-4 w-4 text-cyan-700" />{data.courses.length} {t("admin.coursesCount")}</span>
          <span className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 font-medium text-slate-700"><Users className="mr-2 inline h-4 w-4 text-indigo-700" />{data.students.length} {t("admin.studentsCount")}</span>
          {tab === "courses" ? <Button onClick={startCourseCreation} className="rounded-full bg-slate-950 text-white hover:bg-cyan-800"><Plus className="mr-2 h-4 w-4" />{t("admin.createCourse")}</Button> : null}
        </div>
      </header>

      {error ? <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : null}
      {notice ? <div role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{notice}</div> : null}
      <nav className="mb-6 flex gap-2 overflow-x-auto rounded-2xl border border-slate-200/80 bg-white p-2 shadow-sm" aria-label={t("admin.navLabel")}>
        {tabs.map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => setTab(id)} aria-current={tab === id ? "page" : undefined} aria-label={pendingWork[id] ? `${label}, ${pendingWork[id]} pending` : label} className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${tab === id ? "bg-slate-950 text-white shadow-sm" : pendingWork[id] ? "animate-pulse border border-amber-300 bg-amber-100 text-amber-950 shadow-[0_0_14px_rgba(245,158,11,0.35)]" : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"}`}>
            <Icon className="h-4 w-4" />{label}{pendingWork[id] ? <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-black leading-none text-white">{pendingWork[id]}</span> : null}
          </button>
        ))}
      </nav>

          {loading ? <div className="flex items-center justify-center py-20 text-slate-500"><LoaderCircle className="mr-2 h-5 w-5 animate-spin" />{t("admin.loading")}</div> : (
        <>
          {tab === "courses" ? (
            <div className="space-y-6">
              {courseEditorOpen ? <div ref={courseEditorRef} className="scroll-mt-24">
              <Card className="mx-auto max-w-4xl p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div><h2 className="text-xl font-bold">{editingId ? t("admin.editCourse") : t("admin.createCourseTitle")}</h2><p className="mt-1 text-sm text-slate-500">{t("admin.courseSaveHelp")}</p></div>
                  <div className="flex gap-2">{editingId ? <Button asChild type="button" variant="outline"><Link href={`/admin/preview/courses/${encodeURIComponent(editingId)}`}>{t("admin.previewRoutine")}</Link></Button> : null}<Button type="button" variant="outline" onClick={() => { setCourseEditorOpen(false); setEditingId(null); setError(""); setNotice(""); setCourseFormError(""); setScheduleFieldError("") }}>{t("admin.close")}</Button></div>
                </div>
                <form className="mt-4 space-y-3" onSubmit={saveCourse}>
                  <nav aria-label="Course editor sections" className="sticky top-16 z-20 flex gap-2 overflow-x-auto rounded-xl border border-slate-200 bg-white/95 p-2 shadow-sm backdrop-blur">
                    <a href="#course-overview" className="shrink-0 rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100">{t("admin.courseOverview")}</a>
                    <a href="#course-curriculum" className="shrink-0 rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100">{t("admin.curriculumNotes")}</a>
                  </nav>
                  <section id="course-overview" className="scroll-mt-36 space-y-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5">
                    <div className="mb-1">
                      <p className="text-xs font-bold uppercase tracking-[0.14em] text-cyan-800">01 · {t("admin.courseSetup")}</p>
                      <h3 className="mt-1 text-lg font-bold text-slate-950">{t("admin.courseOverview")}</h3>
                      <p className="mt-1 text-sm text-slate-600">{t("admin.courseSetupHelp")}</p>
                    </div>
                  <div className="grid gap-3 sm:grid-cols-2"><label className="block text-sm font-medium">{t("admin.courseTitle")} · {t("admin.enLabel")}<input name="title" required={!courseDraft.localized.title?.bn} maxLength={120} className={inputClass} value={courseDraft.title} onChange={(e) => setCourseDraft((current) => ({ ...current, title: e.target.value }))} /></label><label className="block text-sm font-medium">{t("admin.courseTitle")} · {t("admin.bnLabel")}<input name="localized.title.bn" required={!courseDraft.title} maxLength={120} className={inputClass} value={courseDraft.localized.title?.bn ?? ""} onChange={(e) => setCourseDraft((current) => ({ ...current, localized: { ...current.localized, title: { ...current.localized.title, bn: e.target.value } } }))} /></label></div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block text-sm font-medium">{t("admin.studentGroup")}
                      <input name="studentLevel" required list="student-level-options" maxLength={80} className={inputClass} value={courseDraft.studentLevel} onChange={(e) => setCourseDraft({ ...courseDraft, studentLevel: e.target.value })} placeholder="SSC, HSC, Honours, Masters..." />
                      <datalist id="student-level-options">{[...new Set(data.courses.map((course) => course.studentLevel).filter(Boolean))].map((studentLevel) => <option key={studentLevel} value={studentLevel} />)}</datalist>
                      <span className="mt-1 block text-xs font-normal text-slate-500">{t("admin.studentGroupHelp")}</span>
                    </label>
                    <label className="block text-sm font-medium">{t("admin.courseCategory")} · {t("admin.enLabel")}<input name="category" required={!courseDraft.localized.category?.bn} className={inputClass} value={courseDraft.category} onChange={(e) => setCourseDraft((current) => ({ ...current, category: e.target.value }))} /></label><label className="block text-sm font-medium">{t("admin.courseCategory")} · {t("admin.bnLabel")}<input name="localized.category.bn" required={!courseDraft.category} className={inputClass} value={courseDraft.localized.category?.bn ?? ""} onChange={(e) => setCourseDraft((current) => ({ ...current, localized: { ...current.localized, category: { ...current.localized.category, bn: e.target.value } } }))} /></label>
                  </div>
                  <label className="block text-sm font-medium">{t("admin.whatsappLink")}<input type="url" maxLength={500} className={inputClass} value={courseDraft.whatsappGroupUrl} onChange={(e) => setCourseDraft({ ...courseDraft, whatsappGroupUrl: e.target.value })} placeholder="https://chat.whatsapp.com/your-group-invite" /><span className="mt-1 block text-xs font-normal text-slate-500">{t("admin.whatsappHelp")}</span></label>
                  {editingId ? <p className="rounded-lg bg-cyan-50 p-3 text-sm text-cyan-950">{t("admin.paymentReference")}: <strong className="font-mono">{getCoursePaymentCode(editingId)}</strong>. {t("admin.paymentReferenceHelp")}</p> : null}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block text-sm font-medium">{t("admin.courseDifficulty")}<select className={inputClass} value={courseDraft.level} onChange={(e) => setCourseDraft({ ...courseDraft, level: e.target.value as CourseDraft["level"] })}><option value="Beginner">{t("catalog.level.beginner")}</option><option value="Intermediate">{t("catalog.level.intermediate")}</option><option value="Advanced">{t("catalog.level.advanced")}</option></select></label>
                    <label className="block text-sm font-medium">{t("admin.courseFormat")}<select className={inputClass} value={courseDraft.type} onChange={(e) => setCourseDraft({ ...courseDraft, type: e.target.value as CourseDraft["type"] })}><option value="Live">{t("catalog.live")}</option><option value="Hybrid">{t("catalog.hybrid")}</option><option value="Recorded">{t("catalog.recorded")}</option></select></label>
                    <label className="block text-sm font-medium">{t("admin.books.language")}<input required className={inputClass} value={courseDraft.language} onChange={(e) => setCourseDraft({ ...courseDraft, language: e.target.value })} /></label>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2"><label className="block text-sm font-medium">{t("admin.shortDescription")} · {t("admin.enLabel")}<input name="shortDescription" required={!courseDraft.localized.shortDescription?.bn} className={inputClass} value={courseDraft.shortDescription} onChange={(e) => setCourseDraft((current) => ({ ...current, shortDescription: e.target.value }))} /></label><label className="block text-sm font-medium">{t("admin.shortDescription")} · {t("admin.bnLabel")}<input name="localized.shortDescription.bn" required={!courseDraft.shortDescription} className={inputClass} value={courseDraft.localized.shortDescription?.bn ?? ""} onChange={(e) => setCourseDraft((current) => ({ ...current, localized: { ...current.localized, shortDescription: { ...current.localized.shortDescription, bn: e.target.value } } }))} /></label></div>
                  <div className="grid gap-3 sm:grid-cols-2"><label className="block text-sm font-medium">{t("admin.fullDescription")} · {t("admin.enLabel")}<textarea name="description" required={!courseDraft.localized.description?.bn} rows={3} className={inputClass} value={courseDraft.description} onChange={(e) => setCourseDraft((current) => ({ ...current, description: e.target.value }))} /></label><label className="block text-sm font-medium">{t("admin.fullDescription")} · {t("admin.bnLabel")}<textarea name="localized.description.bn" required={!courseDraft.description} rows={3} className={inputClass} value={courseDraft.localized.description?.bn ?? ""} onChange={(e) => setCourseDraft((current) => ({ ...current, localized: { ...current.localized, description: { ...current.localized.description, bn: e.target.value } } }))} /></label></div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block text-sm font-medium">{t("admin.instructor")}<input name="instructor" required className={inputClass} value={courseDraft.instructor} onChange={(e) => setCourseDraft({ ...courseDraft, instructor: e.target.value })} /></label>
                    <label className="block text-sm font-medium">{t("admin.durationAuto")}<input readOnly aria-readonly="true" className={`${inputClass} cursor-not-allowed bg-slate-100 dark:bg-slate-800`} value={courseDraft.duration} placeholder={t("admin.durationHelp")} /><span className="mt-1 block text-xs font-normal text-slate-500">{t("admin.durationHelp")}</span></label>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block text-sm font-medium">{t("admin.batchName")} · {t("admin.enLabel")}<input required={!courseDraft.localized.batchName?.bn} className={inputClass} value={courseDraft.batch} onChange={(e) => setCourseDraft((current) => ({ ...current, batch: e.target.value }))} placeholder="e.g. November 2026 batch" /></label><label className="block text-sm font-medium">{t("admin.batchName")} · {t("admin.bnLabel")}<input required={!courseDraft.batch} className={inputClass} value={courseDraft.localized.batchName?.bn ?? ""} onChange={(e) => setCourseDraft((current) => ({ ...current, localized: { ...current.localized, batchName: { ...current.localized.batchName, bn: e.target.value } } }))} /></label>
                    <RoutineTimeRangeFields
                      label={t("admin.liveSchedule")}
                      value={courseDraft.schedule}
                      startLabel={t("admin.liveTimeStart")}
                      endLabel={t("admin.liveTimeEnd")}
                      help={t("admin.liveTimeOptionalHelp")}
                      inputRef={scheduleInputRef}
                      error={scheduleFieldError}
                      onChange={(schedule) => { setScheduleFieldError(""); setCourseDraft((current) => ({ ...current, schedule })) }}
                    />
                    <label className="block text-sm font-medium">{t("admin.supportSchedule")}<input className={inputClass} value={courseDraft.supportClassSchedule} onChange={(e) => setCourseDraft({ ...courseDraft, supportClassSchedule: e.target.value })} placeholder="e.g. 10:00–11:00 PM" /><span className="mt-1 block text-xs font-normal text-slate-500">{t("admin.liveTimeHelp")}</span></label>
                    <WeekdayPicker label={t("admin.liveDays")} selectedDays={courseDraft.liveClassDays} onChange={(days) => { setScheduleFieldError(""); setCourseDraft((current) => ({ ...current, liveClassDays: days })) }} />
                    <WeekdayPicker label={t("admin.supportDays")} selectedDays={courseDraft.supportClassDays} onChange={(days) => setCourseDraft((current) => ({ ...current, supportClassDays: days }))} />
                    <label className="block text-sm font-medium">{t("admin.seatCapacity")}<input type="number" min="0" max="10000" step="1" className={inputClass} value={courseDraft.seatCapacity ?? ""} onChange={(e) => setCourseDraft({ ...courseDraft, seatCapacity: e.target.value === "" ? null : Number(e.target.value) })} placeholder="e.g. 30" /><span className="mt-1 block text-xs font-normal text-slate-500">{t("admin.seatCapacityHelp")}</span></label>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block text-sm font-medium">{t("admin.batchStart")}<input name="kickoffAt" required type="datetime-local" className={inputClass} value={courseDraft.kickoffAt} onChange={(e) => updateCourseStart(e.target.value)} /><span className="mt-1 block text-xs font-normal text-slate-500">{copyAssignmentsFromId ? t("admin.scheduleShiftHelp") : t("admin.scheduleDurationHelp")}</span></label>
                    <label className="block text-sm font-medium">{t("admin.courseEnd")}<input name="courseEndAt" required type="date" min={courseDraft.kickoffAt ? getDhakaDayKey(courseDraft.kickoffAt) : undefined} className={inputClass} value={courseDraft.courseEndAt} onChange={(e) => updateCourseEnd(e.target.value)} /><span className="mt-1 block text-xs font-normal text-slate-500">{t("admin.courseEndHelp")}</span></label>
                    <label className="block text-sm font-medium">{t("admin.schedulePublication")}<input type="datetime-local" className={inputClass} value={courseDraft.publishAt} onChange={(e) => setCourseDraft({ ...courseDraft, publishAt: e.target.value })} /><span className="mt-1 block text-xs font-normal text-slate-500">{t("admin.publishImmediatelyHelp")}</span></label>
                    <label className="block text-sm font-medium">{t("admin.reviewOpens")}<input type="datetime-local" className={inputClass} value={courseDraft.reviewOpenAt} onChange={(e) => setCourseDraft({ ...courseDraft, reviewOpenAt: e.target.value })} /><span className="mt-1 block text-xs font-normal text-slate-500">{t("admin.reviewsOpenHelp")}</span></label>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block text-sm font-medium">{t("admin.price")}<input name="price" type="number" min="0" required className={inputClass} value={courseDraft.price} onChange={(e) => setCourseDraft({ ...courseDraft, price: Number(e.target.value) })} /></label>
                    <label className="block text-sm font-medium">{t("admin.discount")}<input name="discount" type="number" min="0" max="100" required className={inputClass} value={courseDraft.discount} onChange={(e) => setCourseDraft({ ...courseDraft, discount: Number(e.target.value) })} /></label>
                  </div>
                  <label className="block text-sm font-medium">{t("admin.learningOutcomes")}<textarea rows={3} className={inputClass} value={courseDraft.learningOutcomes} onChange={(e) => setCourseDraft({ ...courseDraft, learningOutcomes: e.target.value })} placeholder={"Build a weekly training plan\nLearn safe lifting technique"} /></label>
                  <div className="space-y-2">
                    <label className="block text-sm font-medium">{t("admin.thumbnailUrl")}<input name="image" type="text" required inputMode="url" autoCapitalize="none" spellCheck={false} className={inputClass} value={courseDraft.image} onChange={(e) => { setThumbnailPreviewVersion(Date.now().toString()); setCourseDraft((current) => ({ ...current, image: e.target.value })) }} placeholder="https://drive.google.com/file/d/FILE_ID/view?usp=sharing" /></label>
                    <p className="text-xs text-slate-500">{t("admin.thumbnailUploadHelp")}</p>
                    <label className={`inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 focus-within:ring-2 focus-within:ring-cyan-600 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800 ${busy ? "cursor-not-allowed opacity-60" : ""}`}>
                      <Upload aria-hidden="true" className="h-4 w-4" />{t("admin.thumbnailUploadButton")}
                      <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={(event) => { void uploadCourseThumbnail(event.target.files?.[0]); event.currentTarget.value = "" }} />
                    </label>
                    {thumbnailUploadProgress !== null ? <div className="max-w-2xl" role="status" aria-live="polite"><p className="mb-1 text-xs text-slate-600 dark:text-slate-300">{t("admin.thumbnailUploadProgress", { percent: thumbnailUploadProgress })}</p><progress className="h-2 w-full accent-cyan-700" max={100} value={thumbnailUploadProgress} aria-label={t("admin.thumbnailUploadProgressLabel")} /></div> : null}
                  </div>
                  {courseDraft.image ? <Image key={`${courseDraft.image}:${thumbnailPreviewVersion ?? ""}`} src={googleDriveImageUrlFromShareLink(courseDraft.image) ?? versionCourseArtworkUrl(courseDraft.image, thumbnailPreviewVersion)} alt={t("admin.thumbnailPreview")} width={1280} height={720} unoptimized className="aspect-video w-full max-w-2xl rounded-xl border border-slate-200 bg-slate-950 object-cover" /> : null}
                  <label className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm font-medium"><input className="mt-1" type="checkbox" checked={courseDraft.published} onChange={(e) => setCourseDraft({ ...courseDraft, published: e.target.checked })} /><span>{t("admin.publishCoursePrompt", { date: courseDraft.publishAt ? new Date(courseDraft.publishAt).toLocaleString(language === "bn" ? "bn-BD" : "en-BD", { timeZone: "Asia/Dhaka" }) : t("admin.publishImmediately") })} {t("admin.privateDraftHelp")}</span></label>
                  <label className="flex items-start gap-2 rounded-lg border border-cyan-200 bg-cyan-50 p-3 text-sm font-medium text-cyan-950"><input className="mt-1" type="checkbox" checked={courseDraft.enrollmentOpen} onChange={(e) => setCourseDraft({ ...courseDraft, enrollmentOpen: e.target.checked })} /><span><strong>{t("admin.acceptEnrollments")}</strong> {t("admin.closeAdmissionsHelp")}</span></label>
                  </section>
                  <section id="course-curriculum" className="scroll-mt-36 space-y-3 rounded-2xl border border-cyan-200 bg-cyan-50/30 p-4 sm:p-5">
                    <div className="mb-1">
                      <p className="text-xs font-bold uppercase tracking-[0.14em] text-cyan-800">02 · {t("admin.learningContent")}</p>
                      <h3 className="mt-1 text-lg font-bold text-slate-950">{t("admin.curriculumNotes")}</h3>
                      <p className="mt-1 text-sm text-slate-600">{t("admin.curriculumHelp")}</p>
                    </div>
                    <CourseScheduleEditor
                      value={courseDraft.content}
                      kickoffAt={courseDraft.kickoffAt}
                      onChange={updateCourseContent}
                      onUpload={async (file, onProgress) => {
                        const uploaded = await uploadMaterial(file, true, onProgress)
                        if (!uploaded) throw new Error("Choose a file to upload.")
                        setNotice(`${uploaded.name} uploaded. Save the course to keep the change.`)
                        return uploaded
                      }}
                    />
                  </section>
                  {courseFormError ? <div role="alert" className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm font-semibold text-red-800">{courseFormError}</div> : null}
                  <Button disabled={busy} type="submit" className="w-full bg-cyan-300 text-slate-950 hover:bg-cyan-200 sm:w-auto">{busy ? t("admin.savingCourse") : editingId ? t("admin.saveCourseChanges") : t("admin.createCourse")}</Button>
                </form>
              </Card>
              </div> : null}
              <Card className="p-5 sm:p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-bold">{t("admin.courseCatalogTitle")}</h2><p className="mt-1 text-sm text-slate-500">{t("admin.courseCatalogDescription")}</p></div><div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => setTab("catalog")}>{t("admin.configureLanding")}</Button><Button variant="outline" onClick={() => setTab("showcase")}>{t("admin.manageShowcase")}</Button><Button onClick={startCourseCreation} className="bg-slate-900 text-white"><Plus className="mr-1 h-4 w-4" />{t("admin.newCourse")}</Button></div></div>
                <div className="space-y-3">
                  {data.courses.length ? data.courses.map((course) => <div key={course.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4">
                    <div><p className="font-semibold text-slate-900">{course.title}</p><p className="mt-1 text-xs text-slate-500">{course.studentLevel} · {course.category} · Ref: {getCoursePaymentCode(course.id)} · {course.publishAt && new Date(course.publishAt) > new Date() ? `${t("admin.scheduled")} · ${new Date(course.publishAt).toLocaleString()}` : course.published === false ? t("admin.draftNotVisible") : t("admin.published")}</p></div>
                    <div className="flex gap-2"><Button variant="outline" size="sm" onClick={() => editCourse(course)}>{t("admin.edit")}</Button><Button variant="outline" size="sm" onClick={() => duplicateCourse(course)}><Copy className="mr-1 h-4 w-4" />{t("admin.duplicate")}</Button><Button variant="outline" size="sm" disabled={busy} onClick={() => runAction(() => api(`/api/admin/courses?id=${encodeURIComponent(course.id)}`, { method: "DELETE" }), t("admin.courseDeleted"))}><Trash2 className="h-4 w-4 text-red-600" /></Button></div>
                  </div>) : <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center"><BookOpen className="mx-auto h-8 w-8 text-slate-400" /><p className="mt-3 font-semibold">{t("admin.noCourses")}</p><p className="mt-1 text-sm text-slate-500">{t("admin.createFirstCourseHelp")}</p><Button className="mt-4 bg-slate-900 text-white" onClick={startCourseCreation}><Plus className="mr-2 h-4 w-4" />{t("admin.createFirstCourse")}</Button></div>}
                </div>
              </Card>
            </div>
          ) : null}

          {tab === "assignments" ? (
            <div className="grid items-start gap-6 lg:grid-cols-[minmax(300px,0.7fr)_minmax(0,1.3fr)]">
              <Card className="p-5 text-slate-900 dark:text-slate-100 sm:p-6">
              <div ref={assignmentFormRef} className={`scroll-mt-24 ${editingAssignmentId ? "rounded-xl border border-cyan-300 bg-cyan-50/40 p-4 dark:border-cyan-700 dark:bg-slate-800/60" : ""}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-xl font-bold">{editingAssignmentId ? t("admin.assignment.edit") : t("admin.assignment.create")}</h2>
                  {editingAssignmentId ? <span className="rounded-full bg-cyan-100 px-2.5 py-0.5 text-xs font-semibold text-cyan-900 dark:bg-cyan-950 dark:text-cyan-200">{t("admin.assignment.editing")}</span> : null}
                </div>
                <form className="mt-4 space-y-3" onSubmit={createAssignment}>
                  <label className="block text-sm font-medium">{t("admin.assignment.title")}<input ref={assignmentTitleRef} required className={inputClass} value={assignmentDraft.title} onChange={(e) => setAssignmentDraft({ ...assignmentDraft, title: e.target.value })} /></label>
                  <label className="block text-sm font-medium">{t("admin.assignment.instructions")}<textarea required rows={4} className={inputClass} value={assignmentDraft.description} onChange={(e) => setAssignmentDraft({ ...assignmentDraft, description: e.target.value })} /></label>
                  <label className="block text-sm font-medium">{t("admin.assignment.course")}<select required className={inputClass} value={assignmentDraft.courseId} onChange={(e) => setAssignmentDraft({ ...assignmentDraft, courseId: e.target.value })}>{data.courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}</select></label>
                  <div className="grid gap-3 sm:grid-cols-2"><label className="block text-sm font-medium">{t("admin.assignment.deadline")}<input type="datetime-local" required className={inputClass} value={assignmentDraft.dueDate} onChange={(e) => setAssignmentDraft({ ...assignmentDraft, dueDate: e.target.value })} /></label><label className="block text-sm font-medium">{t("admin.assignment.maxMarks")}<input type="number" min="1" step="1" required className={inputClass} value={assignmentDraft.maxMarks} onChange={(e) => setAssignmentDraft({ ...assignmentDraft, maxMarks: Number(e.target.value) })} /></label><label className="block text-sm font-medium">{t("admin.assignment.latePenalty")}<input type="number" min="0" max="100" step="0.1" required className={inputClass} value={assignmentDraft.latePenaltyPercent} onChange={(e) => setAssignmentDraft({ ...assignmentDraft, latePenaltyPercent: Number(e.target.value) })} /><span className="mt-1 block text-xs font-normal text-slate-500">{t("admin.assignment.latePenaltyHelp")}</span></label></div>
                  <div className="flex gap-2"><Button type="submit" disabled={busy || !data.courses.length} className="bg-slate-900 text-white"><Plus className="mr-2 h-4 w-4" />{editingAssignmentId ? t("admin.assignment.saveChanges") : t("admin.assignment.create")}</Button>{editingAssignmentId ? <Button type="button" variant="outline" onClick={() => { setEditingAssignmentId(null); setAssignmentDraft({ title: "", description: "", courseId: data.courses[0]?.id ?? "", dueDate: "", maxMarks: 100, latePenaltyPercent: 10, maxFileSizeMb: 10 }) }}>{t("admin.assignment.cancel")}</Button> : null}</div>
                </form>
              </div>
              <div className="mt-6 border-t pt-4"><h3 className="font-semibold">{t("admin.assignment.current")}</h3><div className="mt-3 space-y-2">{data.assignments.map((item) => {
                const isEditing = editingAssignmentId === item.id
                return <div id={`admin-assignment-${item.id}`} key={item.id} className={`scroll-mt-24 flex items-center justify-between gap-2 rounded-lg bg-slate-50 p-3 ${isEditing ? "ring-2 ring-cyan-500" : ""}`}><div><p className="text-sm font-semibold">{item.title}</p><p className="text-xs text-slate-500">{item.courseTitle} · {t("admin.assignment.due")} {formatDhakaDateTime(item.dueDate)} · {item.latePenaltyPercent}% {t("admin.assignment.lateDeduction")} · {t("admin.assignment.pdfDrive")}</p></div><div className="flex gap-2"><Button type="button" variant="outline" size="sm" onClick={() => editAssignment(item)}>{isEditing ? t("admin.assignment.editing") : t("admin.assignment.editAction")}</Button><Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => runAction(() => api(`/api/assignments/${item.id}`, { method: "DELETE" }), t("admin.assignment.deleted"))}><Trash2 className="h-4 w-4 text-red-600" /></Button></div></div>
              })}</div></div>
              </Card>
              <Card className="p-5 text-slate-900 dark:text-slate-100 sm:p-6"><h2 className="text-xl font-bold">{t("admin.assignment.submissions")}</h2><p className="mt-1 text-sm text-slate-500">{t("admin.assignment.submissionsHelp")}</p><div className="mt-4 space-y-4">{data.submissions.length ? data.submissions.map((submission) => {
                const grade = grades[submission.id] ?? { marks: "", feedback: "" }
                return <form key={submission.id} onSubmit={(event) => gradeSubmission(event, submission)} className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                  <div className="flex flex-wrap justify-between gap-2"><div><p className="font-semibold">{submission.assignmentTitle}</p><p className="text-sm text-slate-500">{submission.studentName} · {new Date(submission.submittedAt).toLocaleString(language === "bn" ? "bn-BD" : "en-US")}{submission.isLate ? ` · ${t("admin.assignment.late")} (${submission.latePenaltyPercent ?? 0}% ${t("admin.assignment.penalty")})` : ` · ${t("admin.assignment.onTime")}`}</p></div>{submission.marks !== null ? <span className="h-fit rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-200">{t("admin.assignment.final")} · {submission.marks}</span> : <span className="h-fit rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700 dark:bg-amber-950 dark:text-amber-200">{t("admin.assignment.needsReview")}</span>}</div>
                  {submission.fileUrl ? <div className="my-3 overflow-hidden rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-900">
                    <div className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm"><span className="font-semibold text-slate-800">{submission.fileName} · {((submission.fileSize ?? 0) / 1024 / 1024).toFixed(2)} MB</span><a href={submission.fileUrl} target="_blank" rel="noreferrer" className="font-semibold text-cyan-800 underline dark:text-cyan-300">{t("admin.assignment.openPdf")}</a></div>
                    <iframe title={`Assignment PDF from ${submission.studentName}`} src={submission.fileUrl} className="h-[560px] w-full border-t border-slate-200 bg-white" />
                  </div> : <p className="my-3 whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{submission.answer || "No PDF file is available for this legacy submission."}</p>}
                  <div className="grid gap-3 sm:grid-cols-[120px_1fr]"><label className="text-sm font-medium">{t("admin.assignment.rawMarks")}<input required type="number" min="0" max={data.assignments.find((item) => item.id === submission.assignmentId)?.maxMarks ?? 100} step="0.01" className={inputClass} value={grade.marks} onChange={(e) => setGrades({ ...grades, [submission.id]: { ...grade, marks: e.target.value } })} /><span className="mt-1 block text-xs font-normal text-slate-500">{t("admin.assignment.beforePenalty")}</span></label><label className="text-sm font-medium">{t("admin.assignment.feedback")}<textarea rows={2} className={inputClass} value={grade.feedback} onChange={(e) => setGrades({ ...grades, [submission.id]: { ...grade, feedback: e.target.value } })} /></label></div>
                  <Button size="sm" disabled={busy} className="mt-3 bg-slate-900 text-white">{t("admin.assignment.saveEvaluation")}</Button>
                </form>
                  }) : <p className="rounded-xl bg-slate-50 p-5 text-sm text-slate-500 dark:bg-slate-800">{t("admin.students.noSubmissions")}</p>}</div></Card>
            </div>
          ) : null}

          {tab === "students" ? (
            <div className="grid items-start gap-6 lg:grid-cols-2">
              <Card className="p-5 sm:p-6"><h2 className="text-xl font-bold">{t("admin.students.manage")}</h2><form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={createStudent}>
                <label className="text-sm font-medium">{t("admin.students.fullName")}<input required className={inputClass} value={studentDraft.name} onChange={(e) => setStudentDraft({ ...studentDraft, name: e.target.value })} /></label>
                <label className="text-sm font-medium">{t("admin.students.email")}<input type="email" required className={inputClass} value={studentDraft.email} onChange={(e) => setStudentDraft({ ...studentDraft, email: e.target.value })} /></label>
                <label className="text-sm font-medium">{t("admin.students.mobile")}<input type="tel" inputMode="tel" autoComplete="tel" required minLength={7} maxLength={24} placeholder="01XXXXXXXXX" className={inputClass} value={studentDraft.phoneNumber} onChange={(e) => setStudentDraft({ ...studentDraft, phoneNumber: e.target.value })} /></label>
                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-cyan-300 bg-cyan-50 px-3 py-3 text-sm font-semibold text-cyan-900 sm:col-span-2"><Upload aria-hidden="true" className="h-4 w-4" />{studentDraft.profilePicture?.name ?? t("admin.students.profilePictureOptional")}<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => setStudentDraft({ ...studentDraft, profilePicture: event.target.files?.[0] ?? null })} /></label>
                <label className="text-sm font-medium sm:col-span-2">{t("admin.students.temporaryPassword")}<input type="password" minLength={12} required className={inputClass} value={studentDraft.password} onChange={(e) => setStudentDraft({ ...studentDraft, password: e.target.value })} /></label>
                <Button type="submit" disabled={busy} className="w-fit bg-slate-900 text-white sm:col-span-2"><Plus className="mr-2 h-4 w-4" />{t("admin.students.createAccount")}</Button>
              </form>
              <div className="mt-5 space-y-2">
                {data.students.map((student) => (
                  <div key={student.id}>
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 p-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        {student.profileImage ? <Image src={student.profileImage} alt="" width={32} height={32} unoptimized className="h-8 w-8 rounded-full object-cover" /> : null}
                        <p className="truncate text-sm font-semibold">{student.name}</p>
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${student.accountStatus === "APPROVED" ? "bg-emerald-50 text-emerald-700" : student.accountStatus === "PENDING" ? "bg-amber-50 text-amber-700" : "bg-rose-50 text-rose-700"}`}>
                          {student.accountStatus === "APPROVED" ? t("admin.students.approved") : student.accountStatus === "PENDING" ? t("admin.students.pendingApproval") : t("admin.students.rejected")}
                        </span>
                      </div>
                      <p className="truncate text-xs text-slate-500">{student.email}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <label aria-label={t("admin.students.uploadProfilePicture", { name: student.name })} className="inline-flex h-9 cursor-pointer items-center justify-center rounded-md border border-slate-200 px-2 text-xs font-medium text-slate-700 hover:bg-slate-50"><Upload aria-hidden="true" className="h-4 w-4" /><input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={(event) => { void uploadStudentPicture(student.id, event.target.files?.[0]); event.currentTarget.value = "" }} /></label>
                      {student.accountStatus !== "APPROVED" ? <Button variant="outline" size="sm" disabled={busy} onClick={() => runAction(() => api(`/api/admin/students/${student.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accountStatus: "APPROVED" }) }), t("admin.students.approveSuccess"))}><CheckCircle className="mr-1 h-4 w-4 text-emerald-600" />{t("admin.students.approve")}</Button> : null}
                      {student.accountStatus !== "REJECTED" ? <Button variant="outline" size="sm" disabled={busy} onClick={() => runAction(() => api(`/api/admin/students/${student.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accountStatus: "REJECTED" }) }), t("admin.students.rejectSuccess"))}><XCircle className="h-4 w-4 text-rose-600" /></Button> : null}
                      <Button variant="outline" size="sm" disabled={busy} onClick={() => setDeletingStudent(deletingStudent?.id === student.id ? null : { id: student.id, name: student.name, password: "", error: "" })}><Trash2 className="h-4 w-4 text-red-600" /></Button>
                    </div>
                  </div>
                  {deletingStudent?.id === student.id ? <form onSubmit={confirmDeleteStudent} className="mt-3 space-y-2 rounded-lg border border-rose-200 bg-rose-50/50 p-3 dark:border-rose-900 dark:bg-rose-950/20">
                    <p className="text-xs font-medium text-slate-700 dark:text-slate-200">{t("admin.students.confirmDelete", { name: student.name })}</p>
                    <input type="password" required autoComplete="current-password" className={inputClass} placeholder={t("admin.students.enterInstructorPassword")} value={deletingStudent.password} onChange={(event) => setDeletingStudent({ ...deletingStudent, password: event.target.value, error: "" })} />
                    {deletingStudent.error ? <p role="alert" className="text-xs font-semibold text-red-700">{deletingStudent.error}</p> : null}
                    <div className="flex gap-2"><Button type="submit" size="sm" disabled={busy} className="bg-red-600 text-white hover:bg-red-700">{t("admin.students.confirmDeleteAction")}</Button><Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => setDeletingStudent(null)}>{t("admin.assignment.cancel")}</Button></div>
                  </form> : null}
                  </div>
                ))}
              </div>
              </Card>
              <Card className="p-5 sm:p-6"><h2 className="text-xl font-bold">{t("admin.students.courseEnrollments")}</h2><form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={createEnrollment}>
                <label className="text-sm font-medium">{t("admin.students.student")}<select required className={inputClass} value={enrollmentDraft.userId} onChange={(e) => setEnrollmentDraft({ ...enrollmentDraft, userId: e.target.value })}><option value="">{t("admin.students.chooseStudent")}</option>{data.students.map((student) => <option key={student.id} value={student.id}>{student.name} · {student.email}</option>)}</select></label>
                <label className="text-sm font-medium">{t("admin.assignment.course")}<select required className={inputClass} value={enrollmentDraft.courseId} onChange={(e) => setEnrollmentDraft({ ...enrollmentDraft, courseId: e.target.value })}>{data.courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}</select></label>
                <Button type="submit" disabled={busy || !data.students.length || !data.courses.length} className="w-fit bg-slate-900 text-white sm:col-span-2"><GraduationCap className="mr-2 h-4 w-4" />{t("admin.students.enroll")}</Button>
              </form>
              <div className="mt-5 space-y-2">{data.enrollments.map((item) => {
                const isConfirming = removingEnrollment?.userId === item.userId && removingEnrollment?.courseId === item.courseId
                return (
                  <div key={`${item.userId}-${item.courseId}`} className={`rounded-lg border p-3 ${isConfirming ? "border-rose-300 bg-rose-50/50 dark:border-rose-800 dark:bg-rose-950/20" : "border-slate-100"}`}>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold">{item.studentName}</p>
                        <p className="text-xs text-slate-500">{item.courseTitle}</p>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{t("admin.students.progress")}: {item.completedLessonCount}/{item.totalLessonCount} {t("admin.students.lessons")} · {item.progressPercent}%</p>
                        <div className="mt-1 h-1.5 w-40 max-w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700"><div className="h-full rounded-full bg-cyan-600" style={{ width: `${item.progressPercent}%` }} /></div>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        aria-label={t("admin.students.removeFromCourse", { student: item.studentName, course: item.courseTitle })}
                        disabled={busy}
                        onClick={() => setRemovingEnrollment(isConfirming ? null : { userId: item.userId, courseId: item.courseId, studentName: item.studentName, courseTitle: item.courseTitle, password: "", error: "" })}
                      >
                        <Trash2 className="h-4 w-4 text-red-600" />
                      </Button>
                    </div>
                    {isConfirming && removingEnrollment ? (
                      <form onSubmit={confirmRemoveEnrollment} className="mt-3 space-y-2 border-t border-rose-200 pt-3 dark:border-rose-900">
                        <p className="text-xs font-medium text-slate-700">{t("admin.students.confirmRemove", { student: item.studentName, course: item.courseTitle })}</p>
                        <p className="text-xs font-semibold text-rose-700 dark:text-rose-300">{t("admin.students.removalRecord", { name: adminName })}</p>
                        <input
                          type="password"
                          required
                          autoFocus
                          autoComplete="current-password"
                          className={inputClass}
                          placeholder={t("admin.students.enterInstructorPassword")}
                          value={removingEnrollment.password}
                          onChange={(e) => setRemovingEnrollment({ ...removingEnrollment, password: e.target.value, error: "" })}
                        />
                        {removingEnrollment.error ? <p role="alert" className="text-xs font-semibold text-red-700">{removingEnrollment.error}</p> : null}
                        <div className="flex gap-2">
                          <Button type="submit" size="sm" disabled={busy} className="bg-red-600 text-white hover:bg-red-700">{t("admin.students.confirmRemoveAction")}</Button>
                          <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => setRemovingEnrollment(null)}>{t("admin.assignment.cancel")}</Button>
                        </div>
                      </form>
                    ) : null}
                  </div>
                )
              })}</div>
              {data.enrollmentRemovals.length ? (
                <div className="mt-6 border-t pt-4">
                  <h3 className="text-sm font-semibold">{t("admin.students.recentRemovals")}</h3>
                  <div className="mt-2 space-y-2">
                    {data.enrollmentRemovals.slice(0, 10).map((removal) => (
                      <div key={removal.id} className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs">
                        <p className="font-semibold text-slate-900">{removal.studentName} · {removal.courseTitle}</p>
                        <p className="mt-0.5 font-medium text-rose-700">{removal.message}</p>
                        <p className="mt-0.5 text-slate-500">{formatDhakaDateTime(removal.removedAt)}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
              </Card>
            </div>
          ) : null}

          {tab === "instructors" ? (
            <div className="grid items-start gap-6 lg:grid-cols-2">
              <Card className="p-5 sm:p-6">
                <h2 className="text-xl font-bold">{t("admin.instructors.manage")}</h2>
                <p className="mt-1 text-sm text-slate-600">{t("admin.instructors.help")}</p>
                <form className="mt-4 grid gap-3" onSubmit={createInstructor}>
                  <label className="text-sm font-medium">{t("admin.instructors.fullName")}<input required minLength={2} maxLength={120} className={inputClass} value={instructorDraft.name} onChange={(event) => setInstructorDraft({ ...instructorDraft, name: event.target.value })} /></label>
                  <label className="text-sm font-medium">{t("admin.instructors.email")}<input type="email" required maxLength={254} className={inputClass} value={instructorDraft.email} onChange={(event) => setInstructorDraft({ ...instructorDraft, email: event.target.value })} /></label>
                  <label className="text-sm font-medium">{t("admin.instructors.mobile")}<input type="tel" inputMode="tel" autoComplete="tel" required minLength={7} maxLength={24} placeholder="01XXXXXXXXX" className={inputClass} value={instructorDraft.phoneNumber} onChange={(event) => setInstructorDraft({ ...instructorDraft, phoneNumber: event.target.value })} /></label>
                  <label className="text-sm font-medium">{t("admin.instructors.temporaryPassword")}<input type="password" required minLength={14} maxLength={200} autoComplete="new-password" className={inputClass} value={instructorDraft.password} onChange={(event) => setInstructorDraft({ ...instructorDraft, password: event.target.value })} /></label>
                  <Button type="submit" disabled={busy} className="w-fit bg-slate-900 text-white"><Plus className="mr-2 h-4 w-4" />{t("admin.instructors.create")}</Button>
                </form>
              </Card>
              <Card className="p-5 sm:p-6">
                <h2 className="text-xl font-bold">{t("admin.instructors.accounts", { count: data.instructors.length })}</h2>
                <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
                  <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{ui(`Active admins: ${data.activeAdminCount}`, `সক্রিয় অ্যাডমিন: ${data.activeAdminCount}`)}</span>
                  <span className="rounded-full bg-cyan-50 px-3 py-1.5 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-200">{ui(`Published instructor profiles: ${data.activeInstructorProfileCount}`, `প্রকাশিত শিক্ষক প্রোফাইল: ${data.activeInstructorProfileCount}`)}</span>
                </div>
                <div className="mt-4 space-y-2">
                  {data.instructors.map((instructor) => (
                    <div key={instructor.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">{instructor.name}{instructor.id.toLowerCase() === data.mainAdminUserId.toLowerCase() ? <span className="rounded-full border border-amber-400 bg-amber-50 px-2 py-0.5 text-[10px] font-extrabold text-[#071b36]">{ui("Main Instructor · Super Admin", "প্রধান শিক্ষক · সুপার অ্যাডমিন")}</span> : null}</p>
                        <p className="truncate text-xs text-slate-500">{instructor.email}</p>
                        <p className="mt-1 text-xs font-semibold">{instructor.accountStatus === "APPROVED" ? ui("Active", "সক্রিয়") : instructor.accountStatus === "PENDING" ? ui("Pending", "অপেক্ষমাণ") : ui("Deactivated", "নিষ্ক্রিয়")}</p>
                      </div>
                      {instructor.id.toLowerCase() !== data.mainAdminUserId.toLowerCase() ? <div className="flex flex-wrap gap-2">
                        {instructor.accountStatus !== "APPROVED" ? <Button type="button" variant="outline" disabled={busy} onClick={() => void setAdminStatus(instructor, "APPROVED")}>{ui("Approve", "অনুমোদন")}</Button> : <Button type="button" variant="outline" disabled={busy} onClick={() => void setAdminStatus(instructor, "REJECTED")}>{ui("Deactivate", "নিষ্ক্রিয় করুন")}</Button>}
                        <Button type="button" variant="outline" disabled={busy} className="border-rose-300 text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-300" onClick={() => void removeInstructor(instructor)}><Trash2 className="mr-1.5 h-4 w-4" />{ui("Remove access", "প্রবেশাধিকার সরান")}</Button>
                      </div> : null}
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          ) : null}

          {tab === "payments" ? <PaymentAdminPanel onApproved={() => { void load().catch(showError) }} /> : null}
          {tab === "books" ? <><AdminBooksEditor /><AdminBookOrders /></> : null}
          {tab === "questions" ? <AdminLessonQuestions /> : null}
          {tab === "security" ? <SessionPolicyPanel /> : null}
          {tab === "notices" ? <AdminNoticeComposer /> : null}
          {tab === "generalNotices" ? <AdminGeneralNoticeBoard /> : null}

          {tab === "catalog" ? <CatalogPageEditor /> : null}
          {tab === "showcase" ? <AdminModuleErrorBoundary key={tab}><LandingPageEditor courses={data.courses} enrollments={data.enrollments} /></AdminModuleErrorBoundary> : null}
          {tab === "about" ? <AdminAboutEditor /> : null}
          {tab === "profile" ? <ProfileEditor /> : null}
        </>
      )}
    </div>
  )
}
