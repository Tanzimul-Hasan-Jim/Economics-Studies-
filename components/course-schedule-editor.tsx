"use client"

import { useEffect, useMemo, useState } from "react"
import Image from "next/image"
import { ArrowDown, ArrowUp, CalendarClock, ChevronDown, ChevronUp, FileText, GripVertical, LoaderCircle, Plus, Sparkles, Trash2, Upload, Video } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useLanguage } from "@/components/language-provider"
import type { CourseLiveClass, CourseQuiz, ManagedLesson, ManagedModule, QuizQuestion } from "@/lib/course-store"
import { fromDhakaDateTimeInput, toDhakaDateTimeInput } from "@/lib/grading"
import { googleDriveImageUrlFromShareLink, parseGoogleDriveFileId } from "@/lib/google-drive"

const inputClass = "mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"

function createClientId(prefix: string) {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

const blankLesson = (): ManagedLesson => ({ id: createClientId("les"), title: "", videoUrl: "", releaseAt: "", thumbnail: "", isPreview: false, materials: [], submodules: [] })
const blankWeek = (title: string): ManagedModule => ({ id: createClientId("mod"), title, duration: "", startAt: "", lessons: [blankLesson()], liveClasses: [] })
const blankQuizQuestion = () => ({ prompt: "", options: ["", "", "", ""], correctOption: 0, explanation: "" })
const blankQuiz = (): CourseQuiz => ({ title: "", availableOn: "", deadlineAt: "", latePenaltyPercent: 10, durationMinutes: 25, practice: false, questions: [blankQuizQuestion()] })

type ReusableQuestion = { id: string; weekIndex: number; weekTitle: string; question: QuizQuestion }
type AiSuggestedQuestion = QuizQuestion & { boardRelevance: string; evidence: string }
type AiQuestionDraft = { topic: string; sourceText: string; questions: AiSuggestedQuestion[]; error: string; loading: boolean }

function isCompleteQuestion(question: QuizQuestion) {
  return question.prompt.trim().length > 0 &&
    question.options.length >= 2 &&
    question.options.length <= 6 &&
    question.options.every((option) => option.trim().length > 0) &&
    Number.isInteger(question.correctOption) &&
    question.correctOption >= 0 &&
    question.correctOption < question.options.length
}

function questionFingerprint(question: QuizQuestion) {
  return JSON.stringify([question.prompt.trim(), question.options.map((option) => option.trim()), question.correctOption])
}

function toQuizQuestion(question: AiSuggestedQuestion): QuizQuestion {
  return {
    prompt: question.prompt,
    options: [...question.options],
    correctOption: question.correctOption,
    explanation: question.explanation,
  }
}

function moveItem<T>(list: T[], fromIndex: number, toIndex: number): T[] {
  if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0 || fromIndex >= list.length || toIndex >= list.length) {
    return list
  }
  const next = [...list]
  const [moved] = next.splice(fromIndex, 1)
  next.splice(toIndex, 0, moved)
  return next
}

function ensureStableIds(items: ManagedModule[]): ManagedModule[] {
  return items.map((week, weekIndex) => ({
    ...week,
    id: week.id || createClientId("mod"),
    lessons: week.lessons.map((lesson, lessonIndex) => ({
      ...lesson,
      id: lesson.id || `${weekIndex + 1}-${lessonIndex + 1}`,
    })),
  }))
}

function parseModules(value: string): ManagedModule[] {
  const parsed: unknown = JSON.parse(value)
  if (!Array.isArray(parsed)) throw new Error("Invalid course schedule")
  return parsed as ManagedModule[]
}

function localInputValue(value?: string) {
  return toDhakaDateTimeInput(value)
}

function suggestedWeekStart(kickoffAt: string, weekIndex: number) {
  if (!kickoffAt) return ""
  const kickoff = new Date(kickoffAt)
  if (Number.isNaN(kickoff.getTime())) return ""
  kickoff.setDate(kickoff.getDate() + weekIndex * 7)
  return localInputValue(kickoff.toISOString())
}

function displayDate(value: string, language: "en" | "bn") {
  if (!value) return ""
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString(language === "bn" ? "bn-BD" : "en-BD", { dateStyle: "full", timeZone: "Asia/Dhaka" })
}

export function CourseScheduleEditor({
  value,
  kickoffAt,
  onChange,
  onUpload,
}: {
  value: string
  kickoffAt: string
  onChange: (value: string) => void
  onUpload: (file: File, onProgress?: (percent: number) => void) => Promise<{ name: string; url: string; type: string }>
}) {
  const { language, t } = useLanguage()
  const [modules, setModules] = useState<ManagedModule[]>([])
  const [parseError, setParseError] = useState("")
  const [uploadError, setUploadError] = useState("")
  const [uploadingLessonKey, setUploadingLessonKey] = useState<string | null>(null)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [noteLinkDrafts, setNoteLinkDrafts] = useState<Record<string, string>>({})
  const [noteNameDrafts, setNoteNameDrafts] = useState<Record<string, string>>({})
  const [collapsedIds, setCollapsedIds] = useState<Record<string, boolean>>({})
  const [draggedWeekIndex, setDraggedWeekIndex] = useState<number | null>(null)
  const [draggedLesson, setDraggedLesson] = useState<{ weekIndex: number; lessonIndex: number } | null>(null)
  const [selectedBankQuestions, setSelectedBankQuestions] = useState<Record<string, string>>({})
  const [aiQuestionDrafts, setAiQuestionDrafts] = useState<Record<string, AiQuestionDraft>>({})
  const [unavailableStimulusPreviews, setUnavailableStimulusPreviews] = useState<Record<string, boolean>>({})
  const reusableQuestions = useMemo<ReusableQuestion[]>(() => modules.flatMap((week, weekIndex) =>
    (week.quiz?.questions ?? [])
      .filter(isCompleteQuestion)
      .map((question, questionIndex) => ({
        id: `${week.id ?? weekIndex}:${questionIndex}`,
        weekIndex,
        weekTitle: week.title.trim() || t("courseEditor.weekTitle", { number: weekIndex + 1 }),
        question,
      })),
  ), [modules, t])

  useEffect(() => {
    try {
      setModules(parseModules(value))
      setParseError("")
    } catch {
      setParseError(t("courseEditor.invalidPlanData"))
    }
  }, [value, t])

  function update(next: ManagedModule[]) {
    setModules(next)
    onChange(JSON.stringify(next, null, 2))
  }

  function updateWeek(index: number, patch: Partial<ManagedModule>) {
    update(modules.map((week, weekIndex) => weekIndex === index ? { ...week, ...patch } : week))
  }

  function updateLesson(weekIndex: number, lessonIndex: number, patch: Partial<ManagedLesson>) {
    update(modules.map((week, currentWeekIndex) => currentWeekIndex !== weekIndex ? week : {
      ...week,
      lessons: week.lessons.map((lesson, currentLessonIndex) =>
        currentLessonIndex === lessonIndex ? { ...lesson, ...patch } : lesson,
      ),
    }))
  }

  function moveWeek(fromIndex: number, toIndex: number) {
    if (fromIndex === toIndex || toIndex < 0 || toIndex >= modules.length) return
    const stabilized = ensureStableIds(modules)
    update(moveItem(stabilized, fromIndex, toIndex))
  }

  function moveLesson(weekIndex: number, fromIndex: number, toIndex: number) {
    const targetWeek = modules[weekIndex]
    if (!targetWeek || fromIndex === toIndex || toIndex < 0 || toIndex >= targetWeek.lessons.length) return
    const stabilized = ensureStableIds(modules)
    update(stabilized.map((week, currentWeekIndex) =>
      currentWeekIndex === weekIndex
        ? { ...week, lessons: moveItem(week.lessons, fromIndex, toIndex) }
        : week,
    ))
  }

  function moveLessonToWeek(fromWeekIndex: number, lessonIndex: number, toWeekIndex: number) {
    if (fromWeekIndex === toWeekIndex || toWeekIndex < 0 || toWeekIndex >= modules.length) return
    const stabilized = ensureStableIds(modules)
    const sourceWeek = stabilized[fromWeekIndex]
    const lessonToMove = sourceWeek?.lessons[lessonIndex]
    if (!lessonToMove) return
    update(stabilized.map((week, currentWeekIndex) => {
      if (currentWeekIndex === fromWeekIndex) {
        return { ...week, lessons: week.lessons.filter((_, index) => index !== lessonIndex) }
      }
      if (currentWeekIndex === toWeekIndex) {
        return { ...week, lessons: [...week.lessons, lessonToMove] }
      }
      return week
    }))
  }

  function getWeekKey(week: ManagedModule, weekIndex: number) {
    return week.id || `week-${weekIndex}`
  }

  function toggleWeekCollapsed(week: ManagedModule, weekIndex: number) {
    const key = getWeekKey(week, weekIndex)
    setCollapsedIds((current) => ({ ...current, [key]: !current[key] }))
  }

  const allCollapsed = modules.length > 0 && modules.every((week, weekIndex) => collapsedIds[getWeekKey(week, weekIndex)])

  function setAllCollapsed(collapsed: boolean) {
    const next: Record<string, boolean> = {}
    modules.forEach((week, weekIndex) => {
      next[getWeekKey(week, weekIndex)] = collapsed
    })
    setCollapsedIds(next)
  }

  function updateAiQuestionDraft(weekKey: string, patch: Partial<AiQuestionDraft>) {
    setAiQuestionDrafts((current) => ({
      ...current,
      [weekKey]: {
        ...(current[weekKey] ?? { topic: "", sourceText: "", questions: [], error: "", loading: false }),
        ...patch,
      },
    }))
  }

  async function generateAiQuestions(weekKey: string) {
    const draft = aiQuestionDrafts[weekKey]
    const topicLength = draft?.topic.trim().length ?? 0
    const sourceLength = draft?.sourceText.trim().length ?? 0
    if (topicLength < 2 && sourceLength < 30) {
      updateAiQuestionDraft(weekKey, { error: t("courseEditor.topicAndSourceRequired") })
      return
    }
    if (topicLength < 2) {
      updateAiQuestionDraft(weekKey, { error: t("courseEditor.topicRequired") })
      return
    }
    if (sourceLength < 30) {
      updateAiQuestionDraft(weekKey, { error: t("courseEditor.sourceTextRequired", { count: sourceLength }) })
      return
    }
    updateAiQuestionDraft(weekKey, { loading: true, error: "", questions: [] })
    try {
      const response = await fetch("/api/admin/quiz-question-suggestions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: draft.topic, sourceText: draft.sourceText, count: 5 }),
      })
      const result = await response.json().catch(() => ({})) as {
        error?: string
        questions?: AiSuggestedQuestion[]
      }
      if (!response.ok || !Array.isArray(result.questions)) {
        updateAiQuestionDraft(weekKey, { error: t("courseEditor.aiSuggestionFailed") })
        return
      }
      updateAiQuestionDraft(weekKey, { questions: result.questions, error: "" })
    } catch {
      updateAiQuestionDraft(weekKey, { error: t("courseEditor.aiServiceUnavailable") })
    } finally {
      updateAiQuestionDraft(weekKey, { loading: false })
    }
  }

  function addAiQuestion(weekIndex: number, question: AiSuggestedQuestion) {
    const quiz = modules[weekIndex]?.quiz
    if (!quiz) return
    const existingQuestions = quiz.questions ?? []
    const quizQuestion = toQuizQuestion(question)
    if (existingQuestions.some((item) => questionFingerprint(item) === questionFingerprint(quizQuestion))) return
    updateQuiz(weekIndex, {
      ...quiz,
      questions: [...existingQuestions, quizQuestion],
    })
  }

  function addAllAiQuestions(weekIndex: number, questions: AiSuggestedQuestion[]) {
    const quiz = modules[weekIndex]?.quiz
    if (!quiz) return
    const existingQuestions = quiz.questions ?? []
    const fingerprints = new Set(existingQuestions.map(questionFingerprint))
    const additions = questions.flatMap((question) => {
      const quizQuestion = toQuizQuestion(question)
      const fingerprint = questionFingerprint(quizQuestion)
      if (fingerprints.has(fingerprint)) return []
      fingerprints.add(fingerprint)
      return [quizQuestion]
    })
    const remainingSlots = Math.max(0, 100 - existingQuestions.length)
    if (!remainingSlots || !additions.length) return
    updateQuiz(weekIndex, { ...quiz, questions: [...existingQuestions, ...additions.slice(0, remainingSlots)] })
  }

  function updateLiveClass(weekIndex: number, liveIndex: number, patch: Partial<CourseLiveClass>) {
    update(modules.map((week, currentWeekIndex) => currentWeekIndex !== weekIndex ? week : {
      ...week,
      liveClasses: (week.liveClasses ?? []).map((event, currentLiveIndex) =>
        currentLiveIndex === liveIndex ? { ...event, ...patch } : event,
      ),
    }))
  }

  function updateQuiz(weekIndex: number, quiz: CourseQuiz | undefined) {
    update(modules.map((week, currentWeekIndex) => currentWeekIndex === weekIndex ? { ...week, quiz } : week))
  }

  async function uploadForLesson(file: File | undefined, weekIndex: number, lessonIndex: number) {
    if (!file) return
    const key = `${weekIndex}-${lessonIndex}`
    setUploadError("")
    setUploadingLessonKey(key)
    setUploadProgress(0)
    try {
      const uploaded = await onUpload(file, setUploadProgress)
      updateLesson(weekIndex, lessonIndex, { videoUrl: uploaded.url, title: modules[weekIndex]?.lessons[lessonIndex]?.title || uploaded.name.replace(/\.[^.]+$/, "") })
    } catch {
      setUploadError(t("courseEditor.uploadFailed"))
    } finally {
      setUploadingLessonKey(null)
      setUploadProgress(0)
    }
  }

  function addLessonNoteLink(weekIndex: number, lessonIndex: number) {
    const key = `${weekIndex}-${lessonIndex}`
    const link = noteLinkDrafts[key]?.trim() ?? ""
    const fileId = parseGoogleDriveFileId(link)
    if (!fileId) {
      setUploadError(t("courseEditor.invalidPdfLink"))
      return
    }
    setUploadError("")
    const materials = [...(modules[weekIndex]?.lessons[lessonIndex]?.materials ?? [])]
    if (materials.some((material) => parseGoogleDriveFileId(material.url) === fileId)) {
      setUploadError(t("courseEditor.duplicatePdfLink"))
      return
    }
    materials.push({ name: noteNameDrafts[key]?.trim() || t("courseEditor.pdfLessonNotes"), url: link, type: "application/pdf" })
    updateLesson(weekIndex, lessonIndex, { materials })
    setNoteLinkDrafts((current) => ({ ...current, [key]: "" }))
    setNoteNameDrafts((current) => ({ ...current, [key]: "" }))
  }

  async function removeLessonNote(weekIndex: number, lessonIndex: number, materialIndex: number) {
    const lesson = modules[weekIndex]?.lessons[lessonIndex]
    const material = lesson?.materials?.[materialIndex]
    if (!material) return
    const match = material.url.match(/^\/api\/materials\/([0-9a-f-]{36}\.pdf)$/i)
    if (match) {
      const response = await fetch(`/api/admin/upload?filename=${encodeURIComponent(match[1])}`, { method: "DELETE" })
      if (!response.ok) {
        setUploadError(t("courseEditor.removePdfFailed"))
        return
      }
    }
    updateLesson(weekIndex, lessonIndex, { materials: (lesson?.materials ?? []).filter((_, index) => index !== materialIndex) })
  }

  return (
    <section className="space-y-4 rounded-2xl border border-cyan-200 bg-cyan-50/40 p-4 sm:p-5 dark:border-slate-700 dark:bg-slate-900">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-slate-950">{t("courseEditor.planTitle")}</h3>
          <p className="mt-1 text-sm text-slate-600">{t("courseEditor.orderHelp")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {modules.length > 1 ? (
            <Button type="button" variant="outline" onClick={() => setAllCollapsed(!allCollapsed)}>
              {allCollapsed ? t("courseEditor.expandAll") : t("courseEditor.collapseAll")}
            </Button>
          ) : null}
          <Button type="button" variant="outline" onClick={() => update([...ensureStableIds(modules), blankWeek(t("courseEditor.weekTitle", { number: modules.length + 1 }))])}>
            <Plus className="mr-2 h-4 w-4" />  {t("courseEditor.addWeek")}
          </Button>
        </div>
      </div>
      {!kickoffAt ? <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{t("courseEditor.kickoffHelp")}</p> : null}
      {parseError ? <p role="alert" className="text-sm text-red-700">{parseError}  {t("courseEditor.invalidSchedule")}</p> : null}
      {uploadError ? <p role="alert" className="text-sm text-red-700">{uploadError}</p> : null}
      <div className="space-y-4">
        {modules.map((week, weekIndex) => {
          const proposedStart = suggestedWeekStart(kickoffAt, weekIndex)
          const weekStart = week.startAt || (proposedStart ? new Date(proposedStart).toISOString() : "")
          const quiz = week.quiz
          const weekKey = getWeekKey(week, weekIndex)
          const aiDraft = aiQuestionDrafts[weekKey] ?? { topic: "", sourceText: "", questions: [], error: "", loading: false }
          const previousQuestions = quiz ? reusableQuestions.filter((item) =>
            item.weekIndex < weekIndex &&
            !quiz.questions.some((question) => questionFingerprint(question) === questionFingerprint(item.question)),
          ) : []
          const selectedBankQuestionId = selectedBankQuestions[weekKey] ?? ""
          const isCollapsed = Boolean(collapsedIds[weekKey])
          return (
            <article
              key={weekKey}
              draggable={modules.length > 1}
              onDragStart={(event) => {
                if ((event.target as HTMLElement).closest("input, textarea, select, button, label")) {
                  event.preventDefault()
                  return
                }
                setDraggedWeekIndex(weekIndex)
              }}
              onDragOver={(event) => {
                if (draggedWeekIndex !== null && draggedWeekIndex !== weekIndex) event.preventDefault()
              }}
              onDrop={(event) => {
                if (draggedWeekIndex === null) return
                event.preventDefault()
                moveWeek(draggedWeekIndex, weekIndex)
                setDraggedWeekIndex(null)
              }}
              onDragEnd={() => setDraggedWeekIndex(null)}
              className={`overflow-hidden rounded-xl border bg-white shadow-sm transition ${draggedWeekIndex === weekIndex ? "border-cyan-400 opacity-70" : "border-slate-200"}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-slate-900 px-4 py-2.5 text-xs text-slate-200">
                <div className="flex flex-wrap items-center gap-2">
                  {modules.length > 1 ? <GripVertical aria-hidden="true" className="h-4 w-4 cursor-grab text-slate-400" /> : null}
                  <span className="rounded-md bg-cyan-400/20 px-2 py-0.5 font-bold text-cyan-200">{t("courseEditor.serialNumber")}{weekIndex + 1}</span>
                  <span className="text-slate-300">{week.lessons.length === 1 ? t("courseEditor.lessonCount", { count: week.lessons.length }) : t("courseEditor.lessonsCount", { count: week.lessons.length })}</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={weekIndex === 0}
                    aria-label={t("courseEditor.moveChapterUp", { chapter: week.title || t("courseEditor.chapter") })}
                    className="h-8 border-white/20 bg-white/5 px-2 text-white hover:bg-white/15 disabled:opacity-40"
                    onClick={() => moveWeek(weekIndex, weekIndex - 1)}
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={weekIndex === modules.length - 1}
                    aria-label={t("courseEditor.moveChapterDown", { chapter: week.title || t("courseEditor.chapter") })}
                    className="h-8 border-white/20 bg-white/5 px-2 text-white hover:bg-white/15 disabled:opacity-40"
                    onClick={() => moveWeek(weekIndex, weekIndex + 1)}
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </Button>
                  {modules.length > 1 ? (
                    <select
                      aria-label={t("courseEditor.setChapterOrder", { chapter: week.title || t("courseEditor.chapter") })}
                      value={weekIndex}
                      onChange={(event) => moveWeek(weekIndex, Number(event.target.value))}
                      className="h-8 rounded-md border border-white/20 bg-slate-800 px-2 text-xs font-semibold text-white outline-none focus:border-cyan-300"
                    >
                      {modules.map((_, targetIndex) => (
                        <option key={targetIndex} value={targetIndex}>{t("courseEditor.serialNumber")}{targetIndex + 1}</option>
                      ))}
                    </select>
                  ) : null}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    aria-expanded={!isCollapsed}
                    aria-label={isCollapsed ? t("courseEditor.expandChapter", { chapter: week.title || t("courseEditor.chapter") }) : t("courseEditor.collapseChapter", { chapter: week.title || t("courseEditor.chapter") })}
                    className="h-8 border-white/20 bg-white/5 px-2.5 text-white hover:bg-white/15"
                    onClick={() => toggleWeekCollapsed(week, weekIndex)}
                  >
                    {isCollapsed ? <ChevronDown className="mr-1 h-3.5 w-3.5" /> : <ChevronUp className="mr-1 h-3.5 w-3.5" />}
                    {isCollapsed ? t("courseEditor.expand") : t("courseEditor.collapse")}
                  </Button>
                </div>
              </div>
              <div className="flex flex-wrap items-end gap-3 border-b border-slate-100 bg-slate-950 px-4 py-4 text-white">
                <label className="min-w-40 flex-1 text-sm font-semibold">{t("courseEditor.chapterTitleEnglish")}
                  <input className="mt-1 w-full rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-white outline-none focus:border-cyan-300" value={week.title} onChange={(event) => updateWeek(weekIndex, { title: event.target.value })} />
                </label>
                <label className="min-w-40 flex-1 text-sm font-semibold">{t("courseEditor.bengaliTitleOptional")}
                  <input className="mt-1 w-full rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-white outline-none focus:border-cyan-300" value={week.localizedTitle?.bn ?? ""} onChange={(event) => updateWeek(weekIndex, { localizedTitle: { ...week.localizedTitle, bn: event.target.value } })} />
                </label>
                <label className="w-full text-sm font-semibold sm:w-56">{t("courseEditor.startDateTime")}
                  <input type="datetime-local" className="mt-1 w-full rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-white [color-scheme:dark]" value={localInputValue(week.startAt || weekStart)} onChange={(event) => updateWeek(weekIndex, { startAt: event.target.value ? new Date(event.target.value).toISOString() : "" })} />
                </label>
                <Button type="button" variant="outline" aria-label={t("courseEditor.removeChapter", { chapter: week.title || t("courseEditor.chapter") })} className="border-white/20 bg-white/5 text-white hover:bg-white/15" onClick={() => update(ensureStableIds(modules).filter((_, index) => index !== weekIndex))}>
                  <Trash2 className="h-4 w-4" />
                </Button>
                {!isCollapsed ? <p className="w-full text-xs text-slate-300">{t("courseEditor.suggestedFromKickoff")} {displayDate(weekStart, language) || t("courseEditor.kickoffNeeded")}</p> : null}
              </div>

              {!isCollapsed ? <div className="space-y-4 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-bold text-slate-900">{t("courseEditor.recordedLessons")}</h4>
                  <Button type="button" size="sm" variant="outline" onClick={() => updateWeek(weekIndex, { lessons: [...week.lessons, blankLesson()] })}><Plus className="mr-1 h-4 w-4" />  {t("courseEditor.addLesson")}</Button>
                </div>
                {week.lessons.map((lesson, lessonIndex) => {
                  const lessonKey = lesson.id || `lesson-${weekKey}-${lessonIndex}`
                  return (
                  <div
                    key={lessonKey}
                    draggable={week.lessons.length > 1}
                    onDragStart={(event) => {
                      event.stopPropagation()
                      if ((event.target as HTMLElement).closest("input, textarea, select, button, label")) {
                        event.preventDefault()
                        return
                      }
                      setDraggedLesson({ weekIndex, lessonIndex })
                    }}
                    onDragOver={(event) => {
                      if (draggedLesson && draggedLesson.weekIndex === weekIndex && draggedLesson.lessonIndex !== lessonIndex) {
                        event.preventDefault()
                        event.stopPropagation()
                      }
                    }}
                    onDrop={(event) => {
                      if (!draggedLesson || draggedLesson.weekIndex !== weekIndex) return
                      event.preventDefault()
                      event.stopPropagation()
                      moveLesson(weekIndex, draggedLesson.lessonIndex, lessonIndex)
                      setDraggedLesson(null)
                    }}
                    onDragEnd={() => setDraggedLesson(null)}
                    className={`rounded-xl border bg-slate-50 p-4 transition ${draggedLesson?.weekIndex === weekIndex && draggedLesson.lessonIndex === lessonIndex ? "border-cyan-400 opacity-70" : "border-slate-200"}`}
                  >
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-2.5">
                      <div className="flex items-center gap-2">
                        {week.lessons.length > 1 ? <GripVertical aria-hidden="true" className="h-4 w-4 cursor-grab text-slate-400" /> : null}
                        <span className="rounded-md bg-cyan-100 px-2 py-0.5 text-xs font-bold text-cyan-900">{t("courseEditor.lessonNumber")}{lessonIndex + 1}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={lessonIndex === 0}
                          aria-label={t("courseEditor.moveLessonUp", { number: lessonIndex + 1 })}
                          className="h-8 px-2"
                          onClick={() => moveLesson(weekIndex, lessonIndex, lessonIndex - 1)}
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={lessonIndex === week.lessons.length - 1}
                          aria-label={t("courseEditor.moveLessonDown", { number: lessonIndex + 1 })}
                          className="h-8 px-2"
                          onClick={() => moveLesson(weekIndex, lessonIndex, lessonIndex + 1)}
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </Button>
                        {week.lessons.length > 1 ? (
                          <select
                            aria-label={t("courseEditor.setLessonOrder", { number: lessonIndex + 1 })}
                            value={lessonIndex}
                            onChange={(event) => moveLesson(weekIndex, lessonIndex, Number(event.target.value))}
                            className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-700 outline-none focus:border-cyan-500"
                          >
                            {week.lessons.map((_, targetIndex) => (
                              <option key={targetIndex} value={targetIndex}>{t("courseEditor.orderNumber")}{targetIndex + 1}</option>
                            ))}
                          </select>
                        ) : null}
                        {modules.length > 1 ? (
                          <select
                            aria-label={t("courseEditor.moveLessonToChapter", { number: lessonIndex + 1 })}
                            value={weekIndex}
                            onChange={(event) => moveLessonToWeek(weekIndex, lessonIndex, Number(event.target.value))}
                            className="h-8 max-w-44 rounded-md border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 outline-none focus:border-cyan-500"
                          >
                            {modules.map((targetWeek, targetWeekIndex) => (
                              <option key={targetWeekIndex} value={targetWeekIndex}>
                        {targetWeekIndex === weekIndex ? t("courseEditor.inChapter", { number: targetWeekIndex + 1, chapter: targetWeek.title || t("courseEditor.chapter") }) : t("courseEditor.moveToChapter", { number: targetWeekIndex + 1, chapter: targetWeek.title || t("courseEditor.chapter") })}
                              </option>
                            ))}
                          </select>
                        ) : null}
                        <Button type="button" size="sm" variant="outline" className="h-8 px-2 text-red-600 hover:text-red-700" aria-label={t("courseEditor.removeLesson", { number: lessonIndex + 1 })} onClick={() => updateWeek(weekIndex, { lessons: ensureStableIds(modules)[weekIndex].lessons.filter((_, index) => index !== lessonIndex) })}><Trash2 className="h-3.5 w-3.5" /></Button>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <span className="mt-2 hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cyan-100 text-cyan-900 sm:flex"><Video className="h-4 w-4" /></span>
                      <div className="min-w-0 flex-1 space-y-3">
                        <div className="grid gap-3 md:grid-cols-2">
                          <label className="text-sm font-medium">{t("courseEditor.lessonTitleEnglish")}
                            <input required className={inputClass} value={lesson.title} onChange={(event) => updateLesson(weekIndex, lessonIndex, { title: event.target.value })} placeholder={t("courseEditor.lessonTitlePlaceholder")} />
                          </label>
                          <label className="text-sm font-medium">{t("courseEditor.bengaliTitleOptional")}
                            <input className={inputClass} value={lesson.localizedTitle?.bn ?? ""} onChange={(event) => updateLesson(weekIndex, lessonIndex, { localizedTitle: { ...lesson.localizedTitle, bn: event.target.value } })} />
                          </label>
                          <label className="text-sm font-medium">{t("courseEditor.publishVideoAt")}
                            <input type="datetime-local" className={inputClass} value={localInputValue(lesson.releaseAt)} onChange={(event) => updateLesson(weekIndex, lessonIndex, { releaseAt: event.target.value ? new Date(event.target.value).toISOString() : "" })} />
                          </label>
                        </div>
                        <label className="block text-sm font-medium">{t("courseEditor.videoUrl")}
                          <input className={inputClass} value={lesson.videoUrl ?? ""} onChange={(event) => updateLesson(weekIndex, lessonIndex, { videoUrl: event.target.value })} placeholder={t("courseEditor.videoUrlPlaceholder")} />
                        </label>
                        <label className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm font-medium text-emerald-950">
                          <input type="checkbox" checked={lesson.isPreview ?? false} disabled={!lesson.videoUrl} onChange={(event) => updateLesson(weekIndex, lessonIndex, { isPreview: event.target.checked })} className="h-4 w-4 accent-emerald-700" />

                          {t("courseEditor.freePreview")}
                        </label>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-cyan-300 bg-white px-3 py-3 text-sm font-semibold text-cyan-900 hover:bg-cyan-50">
                            <Upload className="h-4 w-4" />  {t("courseEditor.uploadVideo")}
                            <input type="file" accept="video/mp4,video/webm" disabled={uploadingLessonKey !== null} className="sr-only" onChange={(event) => { void uploadForLesson(event.target.files?.[0], weekIndex, lessonIndex); event.currentTarget.value = "" }} />
                          </label>
                          {uploadingLessonKey === `${weekIndex}-${lessonIndex}` ? <div className="min-w-44 flex-1" role="status" aria-live="polite"><p className="mb-1 text-xs text-slate-600">{t("courseEditor.uploadingVideoProgress", { percent: uploadProgress })}</p><progress className="h-2 w-full accent-cyan-700" max={100} value={uploadProgress} aria-label={t("courseEditor.uploadProgressLabel")} /></div> : null}
                          <label className="block text-sm font-medium">{t("courseEditor.lessonThumbnailLink")}
                            <input type="url" inputMode="url" className={inputClass} value={lesson.thumbnail ?? ""} onChange={(event) => updateLesson(weekIndex, lessonIndex, { thumbnail: event.target.value })} placeholder={t("courseEditor.driveImagePlaceholder")} />
                          </label>
                        </div>
                        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{t("courseEditor.videoUploadHelp")}</p>
                        {lesson.thumbnail ? <Image src={googleDriveImageUrlFromShareLink(lesson.thumbnail) ?? lesson.thumbnail} alt={`Thumbnail for ${lesson.title || "lesson"}`} width={640} height={360} unoptimized className="aspect-video w-full max-w-sm rounded-lg border border-slate-200 bg-slate-950 object-cover" /> : null}
                        <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 sm:p-4 dark:border-amber-900 dark:bg-amber-950/40">
                          <div className="flex flex-wrap items-start justify-between gap-3"><div><h4 className="flex items-center gap-2 text-sm font-bold text-slate-900"><FileText className="h-4 w-4 text-amber-700" />{t("courseEditor.pdfLessonNotes")}</h4><p className="mt-1 text-xs leading-5 text-slate-600">{t("courseEditor.lessonNotesHelp")}</p></div>
                            <span className="text-xs text-slate-500">{t("courseEditor.pdfLinkHelp")}</span>
                          </div>
                          <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto]">
                            <input className={inputClass} value={noteNameDrafts[`${weekIndex}-${lessonIndex}`] ?? ""} onChange={(event) => setNoteNameDrafts((current) => ({ ...current, [`${weekIndex}-${lessonIndex}`]: event.target.value }))} placeholder={t("courseEditor.noteTitlePlaceholder")} aria-label={t("courseEditor.noteTitlePlaceholder")} />
                            <input type="url" inputMode="url" className={inputClass} value={noteLinkDrafts[`${weekIndex}-${lessonIndex}`] ?? ""} onChange={(event) => setNoteLinkDrafts((current) => ({ ...current, [`${weekIndex}-${lessonIndex}`]: event.target.value }))} placeholder={t("courseEditor.drivePdfPlaceholder")} aria-label={t("courseEditor.drivePdfLinkLabel")} />
                            <Button type="button" variant="outline" onClick={() => addLessonNoteLink(weekIndex, lessonIndex)}><Plus className="mr-1 h-4 w-4" />{t("courseEditor.addNote")}</Button>
                          </div>
                          {lesson.materials?.length ? <ul className="mt-3 space-y-2">{lesson.materials.map((material, materialIndex) => <li key={`${material.url}-${materialIndex}`} className="flex items-center gap-2 rounded-lg border border-amber-100 bg-white p-2.5"><FileText className="h-4 w-4 shrink-0 text-amber-700" /><a href={material.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-800 underline decoration-slate-300 underline-offset-2">{material.name}</a><label className="min-w-36 text-xs text-slate-600">{t("courseEditor.bengaliTitleOptional")}<input className={inputClass} value={material.localizedName?.bn ?? ""} onChange={(event) => updateLesson(weekIndex, lessonIndex, { materials: (lesson.materials ?? []).map((item, index) => index === materialIndex ? { ...item, localizedName: { ...item.localizedName, bn: event.target.value } } : item) })} /></label><Button type="button" size="sm" variant="outline" aria-label={t("courseEditor.removeMaterial", { name: material.name })} onClick={() => void removeLessonNote(weekIndex, lessonIndex, materialIndex)} className="h-8 shrink-0 px-2 text-xs text-rose-700">{t("courseEditor.remove")}</Button></li>)}</ul> : <p className="mt-3 rounded-lg border border-dashed border-amber-200 bg-white/70 p-3 text-xs text-slate-500">{t("courseEditor.noPdfNotes")}</p>}
                        </div>
                      </div>
                    </div>
                  </div>
                  )
                })}

                <div className="rounded-xl border border-violet-200 bg-violet-50/60 p-4 dark:border-slate-700 dark:bg-slate-900">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div><h4 className="font-bold text-slate-900">{t("courseEditor.liveClass")}</h4><p className="text-xs text-slate-600">{t("courseEditor.liveClassHelp")}</p></div>
                    <Button type="button" size="sm" variant="outline" onClick={() => updateWeek(weekIndex, { liveClasses: [...(week.liveClasses ?? []), { title: "", startAt: weekStart, durationMinutes: 60, url: "" }] })}><Plus className="mr-1 h-4 w-4" />  {t("courseEditor.scheduleLiveClass")}</Button>
                  </div>
                  {(week.liveClasses ?? []).map((liveClass, liveIndex) => (
                    <div key={`live-${weekIndex}-${liveIndex}`} className="mb-3 grid gap-3 rounded-lg border border-violet-100 bg-white p-3 last:mb-0 md:grid-cols-2">
                      <label className="text-sm font-medium">{t("courseEditor.classTitleEnglish")}<input className={inputClass} value={liveClass.title} onChange={(event) => updateLiveClass(weekIndex, liveIndex, { title: event.target.value })} placeholder={t("courseEditor.liveClassTitlePlaceholder")} /></label>
                      <label className="text-sm font-medium">{t("courseEditor.classTitleBengali")}<input className={inputClass} value={liveClass.localizedTitle?.bn ?? ""} onChange={(event) => updateLiveClass(weekIndex, liveIndex, { localizedTitle: { ...liveClass.localizedTitle, bn: event.target.value } })} /></label>
                      <label className="text-sm font-medium">{t("courseEditor.startDateDhaka")}<input type="datetime-local" className={inputClass} value={localInputValue(liveClass.startAt)} onChange={(event) => updateLiveClass(weekIndex, liveIndex, { startAt: fromDhakaDateTimeInput(event.target.value) })} /></label>
                      <label className="text-sm font-medium">{t("courseEditor.durationMinutes")}<input type="number" min={1} max={480} step={5} className={inputClass} value={liveClass.durationMinutes ?? 60} onChange={(event) => updateLiveClass(weekIndex, liveIndex, { durationMinutes: Number(event.target.value) })} /></label>
                      <label className="text-sm font-medium md:col-span-2">{t("courseEditor.secureMeetingUrl")}<input type="url" className={inputClass} value={liveClass.url ?? ""} onChange={(event) => updateLiveClass(weekIndex, liveIndex, { url: event.target.value })} placeholder={t("courseEditor.meetingUrlPlaceholder")} /></label>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 dark:border-slate-700 dark:bg-slate-900">
                  <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                    <div><h4 className="font-bold text-slate-900">{t("courseEditor.mcqQuiz")}</h4><p className="text-xs text-slate-600">{t("courseEditor.quizScheduleHelp")}</p></div>
                    {quiz ? <Button type="button" size="sm" variant="outline" onClick={() => updateQuiz(weekIndex, undefined)}>{t("courseEditor.removeQuiz")}</Button> : <Button type="button" size="sm" variant="outline" onClick={() => updateQuiz(weekIndex, blankQuiz())}><Plus className="mr-1 h-4 w-4" />  {t("courseEditor.addQuiz")}</Button>}
                  </div>
                  {quiz ? (
                    <div className="space-y-4">
                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <label className="text-sm font-medium">{t("courseEditor.quizTitleEnglish")}<input className={inputClass} value={quiz.title} onChange={(event) => updateQuiz(weekIndex, { ...quiz, title: event.target.value })} placeholder={t("courseEditor.quizTitlePlaceholder")} /></label>
                        <label className="text-sm font-medium">{t("courseEditor.quizTitleBengali")}<input className={inputClass} value={quiz.localizedTitle?.bn ?? ""} onChange={(event) => updateQuiz(weekIndex, { ...quiz, localizedTitle: { ...quiz.localizedTitle, bn: event.target.value } })} /></label>
                        <label className="text-sm font-medium">{t("courseEditor.availableDateDhaka")}<input type="date" disabled={quiz.practice} className={`${inputClass} disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500`} value={quiz.availableOn} onChange={(event) => updateQuiz(weekIndex, { ...quiz, availableOn: event.target.value })} /></label>
                        <label className="text-sm font-medium">{t("courseEditor.timeLimitMinutes")}<input type="number" min={1} max={240} className={inputClass} value={quiz.durationMinutes} onChange={(event) => updateQuiz(weekIndex, { ...quiz, durationMinutes: Number(event.target.value) })} /></label>
                        <label className="text-sm font-medium lg:col-span-2">{t("courseEditor.submissionDeadlineDhaka")}<input type="datetime-local" className={inputClass} value={toDhakaDateTimeInput(quiz.deadlineAt)} onChange={(event) => updateQuiz(weekIndex, { ...quiz, deadlineAt: fromDhakaDateTimeInput(event.target.value) })} /><span className="mt-1 block text-xs font-normal text-slate-500">{t("courseEditor.submissionDeadlineHelp")}</span></label>
                        <label className="text-sm font-medium">{t("courseEditor.latePenaltyPercent")}<input type="number" min={0} max={100} step={0.1} className={inputClass} value={quiz.latePenaltyPercent ?? 10} onChange={(event) => updateQuiz(weekIndex, { ...quiz, latePenaltyPercent: Number(event.target.value) })} /><span className="mt-1 block text-xs font-normal text-slate-500">{t("courseEditor.latePenaltyHelp")}</span></label>
                        <label className="flex items-center gap-2 self-end rounded-lg border border-emerald-100 bg-white px-3 py-2.5 text-sm font-medium lg:col-span-2"><input type="checkbox" checked={quiz.practice ?? false} onChange={(event) => updateQuiz(weekIndex, { ...quiz, practice: event.target.checked, availableOn: event.target.checked ? "" : quiz.availableOn })} className="h-4 w-4 accent-emerald-700" />{t("courseEditor.alwaysOpenPractice")}</label>
                      </div>
                      <div className="rounded-xl border border-cyan-200 bg-cyan-50/60 p-3 dark:border-slate-700 dark:bg-slate-800">
                        <div className="mb-2"><h5 className="text-sm font-bold text-slate-900">{t("courseEditor.reuseMcqs")}</h5><p className="mt-1 text-xs leading-5 text-slate-600">{t("courseEditor.reuseMcqHelp")}</p></div>
                        {previousQuestions.length ? (
                          <div className="flex flex-col gap-2 sm:flex-row">
                            <select
                              aria-label={t("courseEditor.choosePreviousQuestion", { chapter: week.title || t("courseEditor.weekTitle", { number: weekIndex + 1 }) })}
                              className={`${inputClass} mt-0 min-w-0 flex-1`}
                              value={selectedBankQuestionId}
                              onChange={(event) => setSelectedBankQuestions((current) => ({ ...current, [weekKey]: event.target.value }))}
                            >
                              <option value="">{t("courseEditor.selectQuestion")}</option>
                              {previousQuestions.map((item) => (
                                <option key={item.id} value={item.id}>{item.weekTitle} · {item.question.prompt.slice(0, 100)}</option>
                              ))}
                            </select>
                            <Button
                              type="button"
                              variant="outline"
                              disabled={!previousQuestions.some((item) => item.id === selectedBankQuestionId)}
                              onClick={() => {
                                const selected = previousQuestions.find((item) => item.id === selectedBankQuestionId)
                                if (!selected) return
                                updateQuiz(weekIndex, {
                                  ...quiz,
                                  questions: [...quiz.questions, { ...selected.question, options: [...selected.question.options] }],
                                })
                                setSelectedBankQuestions((current) => ({ ...current, [weekKey]: "" }))
                              }}
                            >
                              <Plus className="mr-1 h-4 w-4" />  {t("courseEditor.addSelectedMcq")}
                            </Button>
                          </div>
                        ) : <p className="rounded-lg border border-dashed border-cyan-200 bg-white/70 p-3 text-xs text-slate-600">{t("courseEditor.reuseMcqEmpty")}</p>}
                      </div>
                      <details className="rounded-xl border border-violet-200 bg-violet-50/50 p-3 dark:border-slate-700 dark:bg-slate-800">
                        <summary className="flex cursor-pointer list-none items-center gap-2 font-bold text-slate-900">
                          <Sparkles aria-hidden="true" className="h-4 w-4 text-violet-700 dark:text-violet-300" />  {t("courseEditor.aiMcqSuggestions")}
                        </summary>
                        <p className="mt-2 text-xs leading-5 text-slate-600">{t("courseEditor.aiSuggestionsHelp")}</p>
                        <div className="mt-3 space-y-3">
                          <label className="block text-sm font-medium">{t("courseEditor.topic")}
                            <input
                              className={inputClass}
                              maxLength={200}
                              value={aiDraft.topic}
                              onChange={(event) => updateAiQuestionDraft(weekKey, { topic: event.target.value, error: "" })}
                              placeholder={t("courseEditor.topicPlaceholder")}
                            />
                          </label>
                          <label className="block text-sm font-medium">{t("courseEditor.sourceMaterial")}
                            <textarea
                              className={inputClass}
                              rows={5}
                              maxLength={12_000}
                              value={aiDraft.sourceText}
                              onChange={(event) => updateAiQuestionDraft(weekKey, { sourceText: event.target.value, error: "" })}
                              placeholder={t("courseEditor.sourceTextPlaceholder")}
                            />
                            <span className={`mt-1 block text-xs font-normal ${aiDraft.sourceText.trim().length < 30 ? "text-amber-700 dark:text-amber-300" : "text-slate-500"}`}>
                              {aiDraft.sourceText.trim().length < 30
                                ? t("courseEditor.minimumSourceLength", { count: aiDraft.sourceText.trim().length })
                                : t("courseEditor.charactersReady", { count: aiDraft.sourceText.trim().length.toLocaleString() })}
                            </span>
                          </label>
                          <Button
                            type="button"
                            variant="outline"
                            disabled={aiDraft.loading}
                            onClick={() => void generateAiQuestions(weekKey)}
                          >
                            {aiDraft.loading ? <LoaderCircle aria-hidden="true" className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles aria-hidden="true" className="mr-2 h-4 w-4" />}
                            {aiDraft.loading ? t("courseEditor.generatingSuggestions") : t("courseEditor.suggestFiveMcqs")}
                          </Button>
                          {aiDraft.error ? <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200">{aiDraft.error}</p> : null}
                          {aiDraft.questions.length ? (
                            <div className="space-y-3 border-t border-violet-200 pt-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <h6 className="text-sm font-bold text-slate-900">{t("courseEditor.suggestionsReview")}</h6>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={(quiz.questions ?? []).length >= 100 || aiDraft.questions.every((question) => (quiz.questions ?? []).some((item) => questionFingerprint(item) === questionFingerprint(question)))}
                                  onClick={() => addAllAiQuestions(weekIndex, aiDraft.questions)}
                                >
                                  <Plus className="mr-1 h-4 w-4" />  {t("courseEditor.addAllQuestions")}
                                </Button>
                              </div>
                              {aiDraft.questions.map((question, suggestionIndex) => {
                                const alreadyAdded = (quiz.questions ?? []).some((item) => questionFingerprint(item) === questionFingerprint(question))
                                return (
                                  <article key={`ai-suggestion-${suggestionIndex}`} className="space-y-2 rounded-lg border border-violet-100 bg-white p-3">
                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                      <p className="text-sm font-semibold text-slate-900">{suggestionIndex + 1}. {question.prompt}</p>
                                      <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        disabled={alreadyAdded || (quiz.questions ?? []).length >= 100}
                                        onClick={() => addAiQuestion(weekIndex, question)}
                                      >
                                        <Plus className="mr-1 h-4 w-4" /> {alreadyAdded ? t("courseEditor.alreadyAdded") : t("courseEditor.addToQuiz")}
                                      </Button>
                                    </div>
                                    <ol className="list-[upper-alpha] space-y-1 pl-5 text-xs text-slate-700">
                                      {question.options.map((option, optionIndex) => (
                                        <li key={`ai-option-${optionIndex}`} className={optionIndex === question.correctOption ? "font-bold text-emerald-800" : ""}>{option}{optionIndex === question.correctOption ? ` ${t("courseEditor.suggestedAnswer")}` : ""}</li>
                                      ))}
                                    </ol>
                                    <p className="text-xs text-slate-600"><strong>{t("courseEditor.explanation")}</strong> {question.explanation}</p>
                                    <p className="text-xs text-slate-600"><strong>{t("courseEditor.boardSkill")}</strong> {question.boardRelevance}</p>
                                    <blockquote className="border-l-2 border-violet-300 pl-2 text-xs italic text-slate-500"><strong>{t("courseEditor.sourceEvidence")}</strong> {question.evidence}</blockquote>
                                  </article>
                                )
                              })}
                            </div>
                          ) : null}
                        </div>
                      </details>
                      {(quiz.questions ?? []).map((question, questionIndex) => (
                        <div key={`question-${questionIndex}`} className="space-y-3 rounded-lg border border-emerald-100 bg-white p-3">
                          <div className="flex items-center justify-between gap-3"><span className="text-sm font-bold">{t("courseEditor.question")} {questionIndex + 1}</span><Button type="button" size="sm" variant="outline" aria-label={t("courseEditor.removeQuestion", { number: questionIndex + 1 })} onClick={() => updateQuiz(weekIndex, { ...quiz, questions: quiz.questions.filter((_, index) => index !== questionIndex) })}><Trash2 className="h-4 w-4" /></Button></div>
                          <label className="block text-sm font-medium">{t("courseEditor.questionText")}<textarea className={inputClass} rows={2} value={question.prompt} onChange={(event) => updateQuiz(weekIndex, { ...quiz, questions: quiz.questions.map((item, index) => index === questionIndex ? { ...item, prompt: event.target.value } : item) })} /></label>
                          <label className="block text-sm font-medium">{t("courseEditor.questionPromptBengali")} <textarea className={inputClass} rows={2} value={question.localizedPrompt?.bn ?? ""} onChange={(event) => updateQuiz(weekIndex, { ...quiz, questions: quiz.questions.map((item, index) => index === questionIndex ? { ...item, localizedPrompt: { ...item.localizedPrompt, bn: event.target.value } } : item) })} /></label>
                          <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50/60 p-3 dark:border-amber-900 dark:bg-amber-950/20">
                            <label className="flex items-center gap-2 text-sm font-semibold text-slate-900"><input type="checkbox" checked={question.stimulusImageUrl !== undefined} onChange={(event) => updateQuiz(weekIndex, { ...quiz, questions: quiz.questions.map((item, index) => index === questionIndex ? { ...item, stimulusImageUrl: event.target.checked ? item.stimulusImageUrl ?? "" : undefined } : item) })} className="h-4 w-4 accent-amber-600" />  {t("courseEditor.stimulusBilingual")}</label>
                            {question.stimulusImageUrl !== undefined ? <div className="space-y-2">
                              <label className="block text-sm font-medium">{t("courseEditor.driveImageLink")}<input type="url" inputMode="url" className={inputClass} value={question.stimulusImageUrl} onChange={(event) => { setUnavailableStimulusPreviews((current) => ({ ...current, [`${weekIndex}-${questionIndex}`]: false })); updateQuiz(weekIndex, { ...quiz, questions: quiz.questions.map((item, index) => index === questionIndex ? { ...item, stimulusImageUrl: event.target.value } : item) }) }} placeholder={t("courseEditor.driveImagePlaceholder")} /></label>
                              <p className="text-xs leading-5 text-slate-600">{t("courseEditor.driveAccessLabel")} <strong>{t("courseEditor.driveViewerPermission")}</strong>. {t("courseEditor.imageUrlOnlySaved")} {t("courseEditor.publicImagesNotConfidential")}</p>
                              {googleDriveImageUrlFromShareLink(question.stimulusImageUrl) && !unavailableStimulusPreviews[`${weekIndex}-${questionIndex}`] ? <Image src={googleDriveImageUrlFromShareLink(question.stimulusImageUrl)!} alt={t("courseEditor.questionImagePreview", { number: questionIndex + 1 })} width={900} height={600} unoptimized onError={() => setUnavailableStimulusPreviews((current) => ({ ...current, [`${weekIndex}-${questionIndex}`]: true }))} className="max-h-72 w-full rounded-lg border border-amber-200 bg-white object-contain" /> : <p className="text-xs text-amber-800">{googleDriveImageUrlFromShareLink(question.stimulusImageUrl) ? t("courseEditor.invalidImagePreview") : t("courseEditor.pasteImageLink")}</p>}
                              <Button type="button" size="sm" variant="outline" onClick={() => updateQuiz(weekIndex, { ...quiz, questions: quiz.questions.map((item, index) => index === questionIndex ? { ...item, stimulusImageUrl: undefined } : item) })}>{t("courseEditor.removeImage")}</Button>
                            </div> : null}
                          </div>
                          <div className="grid gap-2 sm:grid-cols-2">
                            {question.options.map((option, optionIndex) => <label key={`option-${optionIndex}`} className="text-xs font-semibold text-slate-600">{t("courseEditor.option")} {optionIndex + 1}
                              <input className={inputClass} value={option} onChange={(event) => updateQuiz(weekIndex, { ...quiz, questions: quiz.questions.map((item, index) => index === questionIndex ? { ...item, options: item.options.map((text, currentIndex) => currentIndex === optionIndex ? event.target.value : text) } : item) })} />
                            </label>)}
                          </div>
                          <div className="grid gap-2 sm:grid-cols-2">
                            {question.options.map((_, optionIndex) => <label key={`option-bn-${optionIndex}`} className="text-xs font-semibold text-slate-600">{t("courseEditor.optionBengali", { number: optionIndex + 1 })}
                              <input className={inputClass} value={question.localizedOptions?.bn?.[optionIndex] ?? ""} onChange={(event) => updateQuiz(weekIndex, { ...quiz, questions: quiz.questions.map((item, index) => index === questionIndex ? { ...item, localizedOptions: { ...item.localizedOptions, bn: item.options.map((_, currentIndex) => currentIndex === optionIndex ? event.target.value : item.localizedOptions?.bn?.[currentIndex] ?? "") } } : item) })} />
                            </label>)}
                          </div>
                          <label className="block text-sm font-medium">{t("courseEditor.correctAnswer")}
                            <select className={inputClass} value={question.correctOption} onChange={(event) => updateQuiz(weekIndex, { ...quiz, questions: quiz.questions.map((item, index) => index === questionIndex ? { ...item, correctOption: Number(event.target.value) } : item) })}>
                              {question.options.map((option, optionIndex) => <option key={optionIndex} value={optionIndex}>{t("courseEditor.option")} {optionIndex + 1}{option ? ` — ${option}` : ""}</option>)}
                            </select>
                          </label>
                          <label className="block text-sm font-medium">{t("courseEditor.explanationHelp")}<textarea maxLength={2000} rows={3} className={inputClass} value={question.explanation ?? ""} onChange={(event) => updateQuiz(weekIndex, { ...quiz, questions: quiz.questions.map((item, index) => index === questionIndex ? { ...item, explanation: event.target.value } : item) })} placeholder={t("courseEditor.explanationPlaceholder")} /></label>
                          <label className="block text-sm font-medium">{t("courseEditor.explanationBengali")} <textarea maxLength={2000} rows={3} className={inputClass} value={question.localizedExplanation?.bn ?? ""} onChange={(event) => updateQuiz(weekIndex, { ...quiz, questions: quiz.questions.map((item, index) => index === questionIndex ? { ...item, localizedExplanation: { ...item.localizedExplanation, bn: event.target.value } } : item) })} /></label>
                        </div>
                      ))}
                      <Button type="button" variant="outline" onClick={() => updateQuiz(weekIndex, { ...quiz, questions: [...quiz.questions, blankQuizQuestion()] })}><Plus className="mr-2 h-4 w-4" />  {t("courseEditor.addQuestion")}</Button>
                    </div>
                  ) : null}
                </div>
              </div> : null}
            </article>
          )
        })}
      </div>
        {modules.length === 0 ? <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-600"><CalendarClock className="mx-auto h-8 w-8 text-cyan-800" /><p className="mt-3 font-semibold">{t("courseEditor.noWeeks")}</p><Button type="button" className="mt-3 bg-slate-950 text-white" onClick={() => update([blankWeek(t("courseEditor.weekTitle", { number: 1 }))])}>{t("courseEditor.addWeek1")}</Button></div> : null}
    </section>
  )
}
