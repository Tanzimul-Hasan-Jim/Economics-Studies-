"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { ArrowLeft, CalendarClock, Check, ChevronDown, ChevronLeft, ChevronRight, Circle, ClipboardList, FileText, ListVideo, LoaderCircle, LockKeyhole, MessageCircle, PlayCircle, RotateCcw, Save, Sparkles, Star, Trophy } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import type { CourseLearningWeek, CourseLesson } from "@/lib/learning"
import { formatDhakaDateTime } from "@/lib/grading"
import type { WeeklyCourseSchedule } from "@/lib/course-schedule"
import { CourseScheduleCalendar } from "@/components/course-schedule-calendar"
import { LessonQuestions } from "@/components/lesson-questions"
import { isActiveDemoVideo, markDemoVideoPlaying, onDemoVideoMessage, pauseActiveDemoVideo, registerDemoVideo } from "@/lib/demo-video-coordination"
import { useLanguage } from "@/components/language-provider"
import { resolveLocalizedField, type LocalizedText } from "@/lib/i18n/types"
import { parseGoogleDriveFileId } from "@/lib/google-drive"

type CourseAssignmentEvent = { id: string; title: string; dueDate: string }

type ModuleGroup = CourseLearningWeek & { lessons: CourseLesson[] }

export function CoursePlayer({
  courseId,
  courseTitle,
  courseLocalizedTitle,
  whatsappGroupUrl,
  lessons,
  scheduledLessons,
  assignments = [],
  kickoffAt = "",
  courseEndAt = "",
  courseDuration = "",
  weeklySchedules = [],
  allLessonIds,
  weeks,
  completedLessonIds: initialCompletedIds,
  previewMode = false,
  showReviews = false,
  studentWatermark,
  studentPhoneNumber,
}: {
  courseId: string
  courseTitle: string
  courseLocalizedTitle?: LocalizedText
  whatsappGroupUrl?: string
  lessons: CourseLesson[]
  scheduledLessons?: CourseLesson[]
  assignments?: CourseAssignmentEvent[]
  kickoffAt?: string
  courseEndAt?: string
  courseDuration?: string
  weeklySchedules?: WeeklyCourseSchedule[]
  allLessonIds: string[]
  weeks: CourseLearningWeek[]
  completedLessonIds: string[]
  previewMode?: boolean
  showReviews?: boolean
  studentWatermark?: string
  studentPhoneNumber?: string | null
}) {
  const { language, t } = useLanguage()
  const displayCourseTitle = resolveLocalizedField(courseLocalizedTitle, language, courseTitle, "Course")
  const renderLessons = lessons.map((lesson) => ({
    ...lesson,
    title: resolveLocalizedField(lesson.localizedTitle, language, lesson.title, "Lesson"),
    moduleTitle: resolveLocalizedField(lesson.localizedModuleTitle, language, lesson.moduleTitle, "Chapter"),
    materials: lesson.materials?.map((material) => ({
      ...material,
      name: resolveLocalizedField(material.localizedName, language, material.name, "Learning material"),
    })),
  }))
  const renderScheduledLessons = (scheduledLessons ?? lessons).map((lesson) => ({
    ...lesson,
    title: resolveLocalizedField(lesson.localizedTitle, language, lesson.title, "Lesson"),
    moduleTitle: resolveLocalizedField(lesson.localizedModuleTitle, language, lesson.moduleTitle, "Chapter"),
  }))
  const renderWeeks = weeks.map((week) => ({
    ...week,
    title: resolveLocalizedField(week.localizedTitle, language, week.title, "Chapter"),
    liveClasses: week.liveClasses.map((liveClass) => ({
      ...liveClass,
      title: resolveLocalizedField(liveClass.localizedTitle, language, liveClass.title, "Live class"),
    })),
    quiz: week.quiz ? {
      ...week.quiz,
      title: resolveLocalizedField(week.quiz.localizedTitle, language, week.quiz.title, "Quiz"),
    } : null,
  }))
  const modules: ModuleGroup[] = renderWeeks.map((week) => ({
    ...week,
    lessons: renderLessons.filter((lesson) =>
      typeof lesson.weekIndex === "number"
        ? lesson.weekIndex === week.index
        : lesson.id.startsWith(`${week.index + 1}-`),
    ),
  }))
  const [activeId, setActiveId] = useState(lessons[0]?.id ?? "")
  const [completedIds, setCompletedIds] = useState(initialCompletedIds)
  const [openModuleIndexes, setOpenModuleIndexes] = useState<number[]>(modules.map((item) => item.index))
  const [mobileTab, setMobileTab] = useState<"content" | "details" | "questions" | "notes">("content")
  const [recentlySwitched, setRecentlySwitched] = useState(false)
  const [videoEnded, setVideoEnded] = useState(false)
  const [replayKey, setReplayKey] = useState(0)
  const [pageOrigin, setPageOrigin] = useState("")
  const [error, setError] = useState("")
  const [isSaving, setIsSaving] = useState(false)
  const [lessonNote, setLessonNote] = useState("")
  const [noteStatus, setNoteStatus] = useState("")
  const [activeMaterial, setActiveMaterial] = useState<{ name: string; fileId: string } | null>(null)
  const [acceptedMaterialIds, setAcceptedMaterialIds] = useState<string[]>([])
  const [clockNow, setClockNow] = useState(0)
  const playerRef = useRef<HTMLDivElement>(null)
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const switchTimerRef = useRef<number | null>(null)
  const activeIndex = renderLessons.findIndex((lesson) => lesson.id === activeId)
  const activeLesson = activeIndex >= 0 ? renderLessons[activeIndex] : undefined
  const previousLesson = activeIndex > 0 ? renderLessons[activeIndex - 1] : undefined
  const nextLesson = activeIndex >= 0 && activeIndex < renderLessons.length - 1 ? renderLessons[activeIndex + 1] : undefined
  const isCourseComplete = allLessonIds.length > 0 && allLessonIds.every((lessonId) => completedIds.includes(lessonId))

  function registerYouTubeListener(iframe: HTMLIFrameElement | null) {
    if (!iframe?.contentWindow) return
    iframe.contentWindow.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), "*")
    iframe.contentWindow.postMessage(JSON.stringify({ event: "command", func: "addEventListener", args: ["onStateChange"] }), "*")
  }

  function selectLesson(lesson: CourseLesson) {
    setActiveId(lesson.id)
    setVideoEnded(false)
    setReplayKey(0)
    setOpenModuleIndexes((current) =>
      current.includes(lesson.weekIndex) ? current : [...current, lesson.weekIndex],
    )
    setRecentlySwitched(true)
    if (switchTimerRef.current) window.clearTimeout(switchTimerRef.current)
    switchTimerRef.current = window.setTimeout(() => setRecentlySwitched(false), 3200)
    window.requestAnimationFrame(() => {
      playerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    })
  }

  useEffect(() => {
    setPageOrigin(window.location.origin)
    function handlePlayerMessage(event: MessageEvent) {
      onDemoVideoMessage(event)
      if (event.origin !== "https://www.youtube-nocookie.com" && event.origin !== "https://www.youtube.com") return
      if (typeof event.data !== "string") return
      try {
        const payload = JSON.parse(event.data) as { event?: string; info?: number | { playerState?: number } }
        const state = payload.event === "onStateChange" && typeof payload.info === "number" ? payload.info : payload.event === "infoDelivery" && typeof payload.info === "object" && payload.info !== null ? payload.info.playerState : undefined
        if (state === 0) setVideoEnded(true)
        else if (state === 1) setVideoEnded(false)
      } catch {
        // Ignore non-JSON postMessages from embedded players.
      }
    }
    window.addEventListener("message", handlePlayerMessage)
    return () => {
      window.removeEventListener("message", handlePlayerMessage)
      if (switchTimerRef.current) window.clearTimeout(switchTimerRef.current)
    }
  }, [])

  useEffect(() => {
    const video = videoRef.current
    const frame = iframeRef.current
    if (!video && !frame) return
    const media = video ?? frame!
    const unregister = registerDemoVideo(media)
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting && isActiveDemoVideo(media)) pauseActiveDemoVideo()
    }, { threshold: 0.15 })
    observer.observe(media)
    return () => { observer.disconnect(); unregister() }
  }, [activeId, replayKey])

  useEffect(() => {
    setClockNow(Date.now())
    const interval = window.setInterval(() => setClockNow(Date.now()), 1000)
    return () => window.clearInterval(interval)
  }, [])

  useEffect(() => setActiveMaterial(null), [activeId])

  useEffect(() => {
    if (!activeId) return
    try {
      const notes = JSON.parse(window.localStorage.getItem(`course-notes:${courseId}`) || "{}") as Record<string, string>
      setLessonNote(notes[activeId] ?? "")
      setNoteStatus("")
    } catch {
      setLessonNote("")
      setNoteStatus("Notes could not be loaded from this browser.")
    }
  }, [activeId, courseId])

  function saveLessonNote() {
    if (!activeId) return
    try {
      const notes = JSON.parse(window.localStorage.getItem(`course-notes:${courseId}`) || "{}") as Record<string, string>
      notes[activeId] = lessonNote
      window.localStorage.setItem(`course-notes:${courseId}`, JSON.stringify(notes))
      setNoteStatus("Saved on this device.")
    } catch {
      setNoteStatus("Unable to save notes in this browser.")
    }
  }

  async function markComplete() {
    if (previewMode || !activeLesson) return
    setError("")
    setIsSaving(true)
    try {
      const response = await fetch(`/api/enrollments/${courseId}/progress`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lessonId: activeLesson.id }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "Unable to save lesson progress.")
      setCompletedIds(result.completedLessonIds)
      window.dispatchEvent(new CustomEvent("course-progress-updated", {
        detail: { courseId, completedLessonIds: result.completedLessonIds },
      }))
      if (!isCourseComplete && allLessonIds.length > 0 && allLessonIds.every((lessonId) => result.completedLessonIds.includes(lessonId))) {
        toast.success(t("course.completedToast", { course: displayCourseTitle }), {
          description: "আপনার completion certificate তৈরি আছে।",
        })
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save lesson progress.")
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="course-player-shell min-h-[calc(100vh-4rem)] bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3 sm:px-6">
          <Link href={previewMode ? "/admin/preview/courses" : "/dashboard/my-courses"} aria-label={previewMode ? "Back to course previews" : "Back to my courses"} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500">{previewMode ? t("course.studentPreview") : t("student.myCourses")}</p>
            <h1 className="truncate font-bold text-slate-900">{displayCourseTitle}</h1>
          </div>
          <span className="ml-auto text-sm text-slate-500">
            {previewMode ? t("course.previewOnly") : t("course.lessonsComplete", { completed: allLessonIds.filter((lessonId) => completedIds.includes(lessonId)).length, total: allLessonIds.length })}
          </span>
          {!previewMode ? <Link href={`/leaderboard/${courseId}`} aria-label={t("course.leaderboard")} className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900 hover:bg-amber-100">
            <Trophy className="h-4 w-4" /><span className="hidden sm:inline">{t("course.leaderboard")}</span>
          </Link> : null}
          {!previewMode && showReviews ? <Link href="#course-reviews-heading" aria-label={t("course.goToReviews")} title={t("course.review")} className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-cyan-50 px-3 py-2 text-sm font-semibold text-cyan-900 hover:bg-cyan-100">
            <Star className="h-4 w-4 fill-amber-400 text-amber-500" /><span className="hidden sm:inline">{t("course.review")}</span>
          </Link> : null}
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-4 px-4 pb-24 pt-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-5 lg:py-5">
        <main className="min-w-0">
          <CourseScheduleCalendar courseId={courseId} lessons={renderScheduledLessons} availableLessons={renderLessons} weeks={renderWeeks} assignments={assignments} previewMode={previewMode} onOpenLesson={selectLesson} kickoffAt={kickoffAt} courseEndAt={courseEndAt} courseDuration={courseDuration} weeklySchedules={weeklySchedules} />
          {previewMode ? <div role="status" className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-950">{t("course.previewReadOnly")}</div> : (whatsappGroupUrl ? <a href={whatsappGroupUrl} target="_blank" rel="noopener noreferrer" className="mb-3 inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#25D366] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#20bd5a] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 sm:mb-4 sm:min-h-11 sm:px-4 sm:text-sm"><MessageCircle aria-hidden="true" className="h-4 w-4 sm:h-5 sm:w-5" />{t("course.whatsappJoin")}</a> : <p className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900 sm:mb-4 sm:text-sm">{t("course.whatsappMissing")}</p>)}

          <div
            ref={playerRef}
            className="scroll-mt-20 bg-slate-50/95 pb-2 pt-1 backdrop-blur-sm [@media(max-width:1023px)_and_(min-height:660px)]:sticky [@media(max-width:1023px)_and_(min-height:660px)]:top-[72px] [@media(max-width:1023px)_and_(min-height:660px)]:z-30 lg:static lg:bg-transparent lg:p-0"
          >
            <div className={`overflow-hidden rounded-2xl border bg-white shadow-sm transition duration-300 ${recentlySwitched ? "border-amber-400 ring-2 ring-amber-300/80" : "border-slate-200"}`}>
              <div className="relative aspect-video w-full bg-slate-950 text-white">
                {activeLesson?.videoUrl && /\.(mp4|webm)(\?|$)/i.test(activeLesson.videoUrl) ? (
                  <video
                    ref={videoRef}
                    key={`${activeLesson.id}-${replayKey}`}
                    controls
                    playsInline
                    poster={getLessonThumbnailUrl(activeLesson.thumbnail ?? "", courseId)}
                    onEnded={() => setVideoEnded(true)}
                    onPlay={(event) => { markDemoVideoPlaying(event.currentTarget); setVideoEnded(false) }}
                    className="h-full w-full bg-black object-contain"
                    src={withCourseAccess(activeLesson.videoUrl, courseId)}
                  />
                ) : activeLesson?.videoUrl && getVideoEmbedUrl(activeLesson.videoUrl, pageOrigin) ? (
                  <iframe
                    ref={iframeRef}
                    key={`${activeLesson.id}-${replayKey}`}
                    className="h-full w-full"
                    src={getVideoEmbedUrl(activeLesson.videoUrl, pageOrigin) ?? undefined}
                    title={`${activeLesson.title} video`}
                    onLoad={() => registerYouTubeListener(iframeRef.current)}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allowFullScreen
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center">
                    {activeLesson?.videoUrl ? (
                      <a href={activeLesson.videoUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-lg bg-amber-300 px-4 py-2 text-sm font-semibold text-slate-900">
                        <PlayCircle className="h-5 w-5" />Open lesson video
                      </a>
                    ) : (
                      <PlayCircle className="h-10 w-10 text-amber-300 sm:h-12 sm:w-12" />
                    )}
                    <p className="mt-3 text-xs text-slate-300 sm:text-sm">{activeLesson?.moduleTitle}</p>
                    <h2 className="mt-1 line-clamp-2 text-base font-bold sm:text-xl">{activeLesson?.title}</h2>
                  </div>
                )}

                {videoEnded && activeLesson ? (
                  <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-950/95 p-4 text-center backdrop-blur-sm sm:p-6">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-300">
                      <Check className="h-3.5 w-3.5" /> পাঠটি শেষ হয়েছে
                    </span>
                    <h3 className="mt-2 line-clamp-2 max-w-md text-base font-bold text-white sm:text-xl">{activeLesson.title}</h3>
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="border-white/25 bg-white/10 text-white hover:bg-white/20"
                        onClick={() => {
                          setVideoEnded(false)
                          setReplayKey((current) => current + 1)
                        }}
                      >
                        <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> আবার দেখুন
                      </Button>
                      {!previewMode && !completedIds.includes(activeLesson.id) ? (
                        <Button
                          type="button"
                          size="sm"
                          disabled={isSaving}
                          className="bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                          onClick={() => { void markComplete() }}
                        >
                          <Check className="mr-1.5 h-3.5 w-3.5" /> Complete করুন
                        </Button>
                      ) : null}
                      {nextLesson ? (
                        <Button
                          type="button"
                          size="sm"
                          className="bg-amber-400 font-bold text-slate-950 hover:bg-amber-300"
                          onClick={() => selectLesson(nextLesson)}
                        >
                          পরবর্তী পাঠ <ChevronRight className="ml-1 h-4 w-4" />
                        </Button>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </div>

              <div className={`flex flex-wrap items-center justify-between gap-2 border-t px-3 py-2.5 transition-colors sm:px-4 sm:py-3 ${recentlySwitched ? "border-amber-200 bg-amber-50/90" : "border-slate-200 bg-white"}`}>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {lessons.length > 0 && activeIndex >= 0 ? (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                        {activeIndex + 1} / {lessons.length}
                      </span>
                    ) : null}
                    {recentlySwitched ? (
                      <span role="status" className="inline-flex items-center gap-1 rounded-md bg-amber-400 px-2 py-0.5 text-[11px] font-extrabold text-slate-950 animate-pulse">
                        <Sparkles className="h-3 w-3" /> নতুন ভিডিও চলছে
                      </span>
                    ) : null}
                    <span className="truncate text-xs font-medium text-slate-500">{activeLesson?.moduleTitle}</span>
                  </div>
                  <h2 className="mt-0.5 truncate text-sm font-bold text-slate-900 sm:text-base">{activeLesson?.title || "Select a lesson"}</h2>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={!previousLesson}
                    onClick={() => previousLesson && selectLesson(previousLesson)}
                    aria-label="Previous lesson"
                    className="h-8 px-2.5 text-xs"
                  >
                    <ChevronLeft className="h-4 w-4 sm:mr-1" /><span className="hidden sm:inline">{t("course.previous")}</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={!nextLesson}
                    onClick={() => nextLesson && selectLesson(nextLesson)}
                    aria-label="Next lesson"
                    className="h-8 px-2.5 text-xs"
                  >
                    <span className="hidden sm:inline">{t("course.next")}</span><ChevronRight className="h-4 w-4 sm:ml-1" />
                  </Button>
                </div>
              </div>
            </div>

            <div role="tablist" aria-label="Course view sections" className="mt-2.5 grid grid-cols-4 gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm lg:hidden">
              <button
                type="button"
                role="tab"
                aria-selected={mobileTab === "content"}
                onClick={() => setMobileTab("content")}
                className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-bold transition ${mobileTab === "content" ? "bg-slate-900 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100"}`}
              >
                <ListVideo className="h-3.5 w-3.5 shrink-0" />
                <span>অধ্যায় ({lessons.length})</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mobileTab === "details"}
                onClick={() => setMobileTab("details")}
                className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-bold transition ${mobileTab === "details" ? "bg-slate-900 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100"}`}
              >
                <Check className="h-3.5 w-3.5 shrink-0" />
                <span>বিবরণ</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mobileTab === "questions"}
                onClick={() => setMobileTab("questions")}
                className={`flex items-center justify-center gap-1 rounded-lg px-1.5 py-2 text-[11px] font-bold transition ${mobileTab === "questions" ? "bg-slate-900 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100"}`}
              >
                <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                <span>প্রশ্ন</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mobileTab === "notes"}
                onClick={() => setMobileTab("notes")}
                className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-bold transition ${mobileTab === "notes" ? "bg-slate-900 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100"}`}
              >
                <FileText className="h-3.5 w-3.5 shrink-0" />
                <span>নোট</span>
              </button>
            </div>
          </div>

          <section className={`${mobileTab === "details" ? "block" : "hidden lg:block"} mt-3 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:mt-5`}>
            <p className="text-sm font-medium text-slate-500">{activeLesson?.moduleTitle}</p>
            <h2 className="mt-1 text-xl font-bold text-slate-900">{activeLesson?.title}</h2>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              {previewMode ? "This is the course experience shared by its students. Preview mode does not save progress or submissions." : "Work through this lesson, review its notes, and mark it complete to keep your learning progress up to date."}
            </p>
            {activeLesson?.materials?.length ? <div className="mt-4 flex flex-wrap gap-2">
              {activeLesson.materials.map((material) => {
                const driveFileId = parseGoogleDriveFileId(material.url)
                return driveFileId
                  ? <Button key={`${material.url}-${material.name}`} type="button" variant="outline" onClick={() => setActiveMaterial({ name: material.name, fileId: driveFileId })} className="rounded-lg">{material.name}</Button>
                  : <a key={`${material.url}-${material.name}`} href={withCourseAccess(material.url, courseId)} target="_blank" rel="noreferrer" className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">{material.name}</a>
              })}
            </div> : null}
            {activeMaterial ? <section className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white" aria-label={activeMaterial.name}>
              <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-3 py-2"><p className="truncate text-sm font-semibold text-slate-800">{activeMaterial.name}</p><Button type="button" variant="outline" size="sm" onClick={() => setActiveMaterial(null)}>Close</Button></div>
              {acceptedMaterialIds.includes(activeMaterial.fileId) ? <div className="relative">
                <iframe title={activeMaterial.name} src={`/api/course-material-preview?courseId=${encodeURIComponent(courseId)}&fileId=${encodeURIComponent(activeMaterial.fileId)}`} className="h-[560px] w-full bg-slate-100" referrerPolicy="no-referrer" />
                {studentWatermark ? <div aria-hidden="true" className="pointer-events-none absolute inset-0 grid grid-cols-2 grid-rows-3 overflow-hidden">
                  {Array.from({ length: 6 }, (_, index) => <span key={index} className="flex items-center justify-center -rotate-35 whitespace-nowrap text-center text-sm font-semibold text-slate-700/[0.16]">{studentWatermark}{studentPhoneNumber ? ` · ${studentPhoneNumber}` : ""}</span>)}
                </div> : null}
              </div> : <div className="space-y-4 bg-amber-50 p-5 text-sm leading-6 text-slate-800">
                <h3 className="font-bold">{language === "bn" ? "নোট ব্যবহারের নিয়ম" : "Notes use policy"}</h3>
                <p>{language === "bn" ? "এই নোটগুলো শুধুমাত্র আপনার ব্যক্তিগত পড়াশোনার জন্য। অননুমোদিতভাবে কপি, পুনরায় আপলোড বা অন্য কারও সঙ্গে শেয়ার করবেন না। শেয়ার বা পুনর্বিতরণের প্রমাণ পাওয়া গেলে প্রতিষ্ঠানের নীতিমালা ও প্রযোজ্য আইন অনুযায়ী ব্যবস্থা নেওয়া হতে পারে। নোট দেখলে আপনার নাম, ইমেইল ও ফোন নম্বরের জলছাপ থাকবে।" : "These notes are for your personal study only. Do not copy, re-upload, or share them with others without authorization. If unauthorized sharing or redistribution is identified, action may be taken under institutional policy and applicable law. Your name, email, and phone number will appear as a watermark while viewing."}</p>
                <Button type="button" onClick={() => setAcceptedMaterialIds((current) => current.includes(activeMaterial.fileId) ? current : [...current, activeMaterial.fileId])}>{language === "bn" ? "আমি সম্মত (I Agree)" : "I Agree"}</Button>
              </div>}
            </section> : null}
            {error ? <p role="alert" className="mt-3 text-sm text-red-600">{error}</p> : null}
            <Button onClick={markComplete} disabled={previewMode || !activeLesson || completedIds.includes(activeId) || isSaving} className="mt-5 bg-slate-900 text-white hover:bg-slate-700">
              {isSaving ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
              {completedIds.includes(activeId) ? "Lesson completed" : isSaving ? "Saving..." : "Mark as complete"}
            </Button>
            {!previewMode && isCourseComplete ? (
              <Link href={`/certificates/${courseId}`} className="ml-3 inline-flex items-center rounded-lg border border-cyan-200 bg-cyan-50 px-4 py-2 text-sm font-semibold text-cyan-900 hover:bg-cyan-100">
                View completion certificate
              </Link>
            ) : null}
          </section>
          <section className={`${mobileTab === "questions" ? "block" : "hidden lg:block"} mt-3 lg:mt-5`}>
            {previewMode ? <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-500">প্রশ্নোত্তর preview mode-এ বন্ধ।</div> : activeLesson ? <LessonQuestions key={`${courseId}:${activeLesson.id}`} courseId={courseId} lessonId={activeLesson.id} /> : null}
          </section>
          <section className={`${mobileTab === "notes" ? "block" : "hidden lg:block"} mt-3 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:mt-5`}>
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-50 text-cyan-800"><FileText className="h-5 w-5" /></span>
              <div className="flex-1">
                <h3 className="font-bold text-slate-900">{t("course.privateNotes")}</h3>
                <p className="mt-1 text-sm text-slate-500">{t("course.notesHelp")}</p>
              </div>
            </div>
            {previewMode ? <p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-500">{t("course.notesDisabled")}</p> : <textarea
              value={lessonNote}
              onChange={(event) => { setLessonNote(event.target.value); setNoteStatus("") }}
              maxLength={10000}
              rows={5}
              aria-label={t("course.privateNotes")}
              placeholder={t("course.notesPlaceholder")}
              className="mt-4 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm leading-6 text-slate-800 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
            />}
            {!previewMode ? <div className="mt-3 flex items-center justify-between gap-3">
              <p role="status" className="text-sm text-slate-500">{noteStatus}</p>
              <Button type="button" onClick={saveLessonNote} disabled={!activeLesson} className="bg-cyan-800 text-white hover:bg-cyan-700">
                <Save className="mr-2 h-4 w-4" /> {t("course.saveNote")}
              </Button>
            </div> : null}
          </section>
        </main>

        <aside className={`${mobileTab === "content" ? "block" : "hidden lg:block"} h-fit rounded-2xl border border-slate-200 bg-white lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto`}>
          <h2 className="border-b border-slate-200 px-4 py-3.5 font-bold text-slate-900 sm:py-4">{t("course.content")}</h2>
          {modules.map((module) => {
            const isOpen = openModuleIndexes.includes(module.index)
            const completedInModule = module.lessons.filter((lesson) => completedIds.includes(lesson.id)).length
            const containsActive = module.lessons.some((lesson) => lesson.id === activeId)
            return (
              <section key={`${module.index}-${module.title}`} className="border-b border-slate-100 last:border-0">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenModuleIndexes((current) => isOpen ? current.filter((idx) => idx !== module.index) : [...current, module.index])}
                  className={`flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-slate-50 ${containsActive ? "bg-amber-50/40" : ""}`}
                >
                  {isOpen ? <ChevronDown className="h-4 w-4 shrink-0 text-slate-500" /> : <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" />}
                  <span className="flex-1 text-sm font-semibold text-slate-800">{module.title}</span>
                  <span className="text-xs text-slate-500">{completedInModule}/{module.lessons.length}</span>
                </button>
                {isOpen ? (
                  <div className="pb-2">
                  {module.startAt ? <p className="px-11 pb-2 text-xs text-slate-500">{t("course.starts")} {new Date(module.startAt).toLocaleDateString(language === "bn" ? "bn-BD" : "en-BD", { timeZone: "Asia/Dhaka", dateStyle: "medium" })} ({t("catalog.dhakaTime")})</p> : null}
                  <ul>
                    {module.lessons.map((lesson) => {
                      const isComplete = completedIds.includes(lesson.id)
                      const isActive = activeId === lesson.id
                      return (
                        <li key={lesson.id}>
                          <button
                            type="button"
                            onClick={() => selectLesson(lesson)}
                            aria-current={isActive ? "true" : undefined}
                            className={`flex w-full items-center gap-3 px-5 py-2.5 pl-11 text-left text-sm transition ${isActive ? "bg-amber-50 font-semibold text-slate-900" : "text-slate-600 hover:bg-slate-50"}`}
                          >
                            {isActive ? <PlayCircle className="h-4 w-4 shrink-0 text-amber-600" /> : isComplete ? <Check className="h-4 w-4 shrink-0 text-emerald-600" /> : <Circle className="h-4 w-4 shrink-0 text-slate-400" />}
                            <span className="flex-1">{lesson.title}</span>
                            {isActive ? <span className="rounded bg-amber-200/80 px-1.5 py-0.5 text-[10px] font-bold text-amber-950">{t("course.playing")}</span> : null}
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                  {module.liveClasses.map((liveClass, liveIndex) => {
                    const joinIsOpen = liveClass.hasLink && new Date(liveClass.startAt).getTime() <= clockNow
                    return <div id={`live-${module.index}-${liveIndex}`} key={`live-${module.index}-${liveIndex}`} className="mx-3 mt-2 scroll-mt-28 rounded-lg border border-violet-100 bg-violet-50 p-3">
                      <p className="flex items-center gap-2 text-sm font-semibold text-violet-950"><CalendarClock className="h-4 w-4" />{liveClass.title}</p>
                      <p className="mt-1 text-xs text-slate-600">{new Date(liveClass.startAt).toLocaleString("en-BD", { timeZone: "Asia/Dhaka", dateStyle: "medium", timeStyle: "short" })} · Dhaka time</p>
                      {previewMode ? <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-slate-500"><LockKeyhole className="h-3 w-3" />{t("course.previewOnly")}</span> : joinIsOpen ? <a href={`/api/courses/${courseId}/live/${module.index}/${liveIndex}`} className="mt-2 inline-flex rounded-lg bg-violet-800 px-3 py-2 text-xs font-bold text-white hover:bg-violet-700">{t("course.joinLive")}</a> : <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-slate-500"><LockKeyhole className="h-3 w-3" />{liveClass.hasLink ? t("course.opensScheduled") : t("course.meetingLinkMissing")}</span>}
                    </div>
                  })}
                  {module.quiz ? <div id={`quiz-${module.index}`} className="mx-3 mt-2 scroll-mt-28 rounded-lg border border-emerald-100 bg-emerald-50 p-3">
                    <p className="flex items-center gap-2 text-sm font-semibold text-emerald-950"><ClipboardList className="h-4 w-4" />{module.quiz.title}</p>
                    <p className="mt-1 text-xs text-slate-600">{t("quiz.questions", { count: module.quiz.questionCount })} | {module.quiz.durationMinutes} {t("catalog.minutes")} | {module.quiz.practice ? t("course.practiceQuizInfo", { count: module.quiz.questionCount }) : t("course.timedQuizInfo", { date: module.quiz.availableOn })}</p>
                    {module.quiz.deadlineAt || !module.quiz.practice && module.quiz.availableOn ? <p className="mt-1 text-xs text-slate-600">Deadline: {formatDhakaDateTime(module.quiz.deadlineAt || module.quiz.availableOn)} · {module.quiz.latePenaltyPercent ?? 10}% deducted from marks if late</p> : null}
                    {previewMode ? <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-slate-500"><LockKeyhole className="h-3 w-3" />{t("course.quizPreviewOnly")}</span> : module.quiz.practice || clockNow > 0 && isQuizDateOpen(module.quiz.availableOn) ? <Link href={`/quizzes/${courseId}/${module.index}`} className="mt-2 inline-flex rounded-lg bg-emerald-800 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700">{t("course.openQuiz")}</Link> : <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-slate-500"><LockKeyhole className="h-3 w-3" />{t("course.quizScheduled")}</span>}
                  </div> : null}
                  </div>
                ) : null}
              </section>
            )
          })}
        </aside>
      </div>
    </div>
  )
}

function withCourseAccess(url: string, courseId: string) {
  if (!url.startsWith("/api/materials/")) return url
  return `${url}${url.includes("?") ? "&" : "?"}courseId=${encodeURIComponent(courseId)}`
}

function getLessonThumbnailUrl(url: string, courseId: string) {
  const fileId = parseGoogleDriveFileId(url)
  if (fileId) return `/api/drive-images/${encodeURIComponent(fileId)}?courseId=${encodeURIComponent(courseId)}`
  return withCourseAccess(url, courseId)
}

function isQuizDateOpen(value: string) {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())
  return Boolean(value) && today >= value
}

function getVideoEmbedUrl(value: string, origin?: string) {
  try {
    const url = new URL(value)
    const buildYouTubeUrl = (videoId: string) => {
      const params = new URLSearchParams({
        rel: "0",
        modestbranding: "1",
        playsinline: "1",
        iv_load_policy: "3",
        enablejsapi: "1",
      })
      if (origin) params.set("origin", origin)
      return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?${params.toString()}`
    }
    if (url.hostname === "youtu.be") {
      const videoId = url.pathname.slice(1)
      return videoId ? buildYouTubeUrl(videoId) : null
    }
    if (url.hostname === "youtube.com" || url.hostname === "www.youtube.com" || url.hostname === "m.youtube.com") {
      const videoId = url.pathname === "/watch" ? url.searchParams.get("v") : url.pathname.match(/^\/(?:embed|shorts)\/([^/]+)/)?.[1]
      return videoId ? buildYouTubeUrl(videoId) : null
    }
    if (url.hostname === "vimeo.com" || url.hostname === "www.vimeo.com") {
      const videoId = url.pathname.match(/^\/(\d+)/)?.[1]
      return videoId ? `https://player.vimeo.com/video/${videoId}?dnt=1&title=0&byline=0&portrait=0` : null
    }
    return null
  } catch {
    return null
  }
}
