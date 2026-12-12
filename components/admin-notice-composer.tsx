"use client"

import { FormEvent, useEffect, useMemo, useState } from "react"
import { BellRing, LoaderCircle, Megaphone, Send } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { useLanguage } from "@/components/language-provider"
import { useOperationFeedback } from "@/components/operation-feedback"
import { apiOperationError } from "@/lib/api-error"

type CourseOption = { id: string; title: string; students: Array<{ id: string; name: string; email: string }> }
type NoticeForm = { courseId: string; audience: "course" | "student"; studentId: string; titleEn: string; titleBn: string; messageEn: string; messageBn: string }

const inputClass = "mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-400"
const emptyForm: NoticeForm = { courseId: "", audience: "course", studentId: "", titleEn: "", titleBn: "", messageEn: "", messageBn: "" }

export function AdminNoticeComposer() {
  const { t, language } = useLanguage()
  const feedback = useOperationFeedback()
  const [courses, setCourses] = useState<CourseOption[]>([])
  const [form, setForm] = useState<NoticeForm>(emptyForm)
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState("")
  const [warning, setWarning] = useState("")
  const [success, setSuccess] = useState("")

  useEffect(() => {
    let active = true
    fetch("/api/admin/notices", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json()
        if (!response.ok) throw new Error(t("admin.notice.loadError"))
        if (!active) return
        const options = result.courses as CourseOption[]
        setCourses(options)
        setForm((current) => ({ ...current, courseId: current.courseId || options[0]?.id || "" }))
      })
      .catch(() => { if (active) setError(t("admin.notice.loadError")) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [t])

  const selectedCourse = useMemo(() => courses.find((course) => course.id === form.courseId), [courses, form.courseId])

  async function sendNotice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setWarning("")
    setSuccess("")
    setSending(true)
    try {
      const response = await fetch("/api/admin/notices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      })
      const result = await response.json() as { error?: string; issues?: unknown; recipients: number; emailSent: number; emailWarning?: string }
      if (!response.ok) throw apiOperationError(result.error || t("admin.notice.sendError"), { issues: result.issues })
      setSuccess(t("admin.notice.sent", { recipients: result.recipients, emails: result.emailSent }))
      setWarning(result.emailWarning || "")
      setForm((current) => ({ ...current, titleEn: "", titleBn: "", messageEn: "", messageBn: "" }))
      feedback.showSuccess()
    } catch (cause) {
      setError(t("admin.notice.sendError"))
      feedback.showError(cause, { fallback: t("admin.notice.sendError") })
    } finally {
      setSending(false)
    }
  }

  return <div className="mx-auto max-w-4xl space-y-5">
    <Card className="overflow-hidden border-amber-200 bg-gradient-to-br from-amber-50 via-white to-orange-50 p-5 shadow-sm dark:border-amber-900 dark:from-slate-900 dark:via-slate-900 dark:to-amber-950/30 sm:p-7">
      <div className="flex items-start gap-3">
        <span className="rounded-xl bg-amber-100 p-3 text-amber-800 dark:bg-amber-950 dark:text-amber-200"><Megaphone aria-hidden="true" className="h-6 w-6" /></span>
        <div><p className="text-xs font-bold uppercase tracking-[0.15em] text-amber-800 dark:text-amber-300">{t("admin.notice.eyebrow")}</p><h2 className="mt-1 text-2xl font-black text-slate-950 dark:text-white">{t("admin.notice.title")}</h2><p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">{t("admin.notice.description")}</p></div>
      </div>
    </Card>

    {error ? <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200">{error}</p> : null}
    {success ? <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">{success}</p> : null}
    {warning ? <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">{warning}</p> : null}

    <Card className="p-5 dark:text-slate-100 sm:p-7">
      {loading ? <div className="flex justify-center py-10 text-slate-500"><LoaderCircle className="mr-2 h-5 w-5 animate-spin" />{t("admin.notice.loading")}</div> : courses.length ? <form onSubmit={sendNotice} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-semibold">{t("admin.notice.course")}<select required className={inputClass} value={form.courseId} onChange={(event) => setForm((current) => ({ ...current, courseId: event.target.value, studentId: "" }))}><option value="">{t("admin.notice.chooseCourse")}</option>{courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}</select></label>
          <label className="block text-sm font-semibold">{t("admin.notice.audience")}<select required className={inputClass} value={form.audience} onChange={(event) => setForm((current) => ({ ...current, audience: event.target.value as NoticeForm["audience"], studentId: "" }))}><option value="course">{t("admin.notice.allStudents")}</option><option value="student">{t("admin.notice.oneStudent")}</option></select></label>
          {form.audience === "student" ? <label className="block text-sm font-semibold sm:col-span-2">{t("admin.notice.student")}<select required className={inputClass} value={form.studentId} onChange={(event) => setForm((current) => ({ ...current, studentId: event.target.value }))}><option value="">{t("admin.notice.chooseStudent")}</option>{selectedCourse?.students.map((student) => <option key={student.id} value={student.id}>{student.name} · {student.email}</option>)}</select></label> : null}
        </div>

        <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700 sm:p-5">
          <h3 className="flex items-center gap-2 font-bold"><BellRing aria-hidden="true" className="h-4 w-4 text-amber-600" />{t("admin.notice.content")}</h3>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-semibold">{t("admin.notice.titleEnglish")}<input maxLength={200} className={inputClass} value={form.titleEn} onChange={(event) => setForm((current) => ({ ...current, titleEn: event.target.value }))} placeholder={language === "bn" ? "আগামীকালের লাইভ ক্লাস স্থগিত" : "Tomorrow’s live class is cancelled"} /></label>
            <label className="block text-sm font-semibold">শিরোনাম · বাংলা<input maxLength={200} className={inputClass} value={form.titleBn} onChange={(event) => setForm((current) => ({ ...current, titleBn: event.target.value }))} placeholder="আগামীকালের লাইভ ক্লাস স্থগিত" /></label>
            <label className="block text-sm font-semibold">{t("admin.notice.messageEnglish")}<textarea rows={4} maxLength={2000} className={inputClass} value={form.messageEn} onChange={(event) => setForm((current) => ({ ...current, messageEn: event.target.value }))} placeholder="Explain the notice and any next steps." /></label>
            <label className="block text-sm font-semibold">বিস্তারিত · বাংলা<textarea rows={4} maxLength={2000} className={inputClass} value={form.messageBn} onChange={(event) => setForm((current) => ({ ...current, messageBn: event.target.value }))} placeholder="নোটিশের কারণ ও পরবর্তী নির্দেশনা লিখুন।" /></label>
          </div>
          <p className="mt-3 text-xs leading-5 text-slate-500 dark:text-slate-400">{t("admin.notice.help")}</p>
        </div>

        <Button type="submit" disabled={sending || !selectedCourse || selectedCourse.students.length === 0} className="bg-amber-700 text-white hover:bg-amber-800"><Send aria-hidden="true" className="h-4 w-4" />{sending ? t("admin.notice.sending") : t("admin.notice.send")}</Button>
        {!selectedCourse?.students.length ? <p className="text-sm text-slate-500">{t("admin.notice.noRecipients")}</p> : null}
      </form> : <div className="py-10 text-center"><Megaphone className="mx-auto h-8 w-8 text-slate-400" /><p className="mt-3 font-semibold">{t("admin.notice.noCourses")}</p></div>}
    </Card>
  </div>
}
