"use client"

import { useEffect } from "react"
import { toast } from "sonner"
import { POLLING_INTERVAL_MS } from "@/lib/polling-policy"

type PendingLessonQuestion = {
  id: string
  studentName: string
  courseTitle: string
  lessonTitle: string
}

export function AdminLessonQuestionNotifier() {
  useEffect(() => {
    let active = true
    let checking = false
    const seen = new Set<string>()
    try {
      const storedIds = JSON.parse(sessionStorage.getItem("admin_seen_lesson_question_ids") ?? "[]") as unknown
      if (Array.isArray(storedIds)) storedIds.filter((id): id is string => typeof id === "string").forEach((id) => seen.add(id))
    } catch {
      // Keep working without browser session storage.
    }

    async function checkForQuestions() {
      if (!active || checking || document.visibilityState !== "visible" || !navigator.onLine) return
      checking = true
      try {
        const response = await fetch("/api/admin/lesson-questions", { cache: "no-store" })
        if (!response.ok) return
        const data = await response.json() as { questions: PendingLessonQuestion[] }
        if (!active) return
        const freshQuestions = data.questions.filter((question) => !seen.has(question.id))
        if (freshQuestions.length) {
          const latestQuestion = freshQuestions[0]
          toast(freshQuestions.length === 1 ? "নতুন lesson প্রশ্ন" : "নতুন lesson প্রশ্ন এসেছে", {
            description: freshQuestions.length === 1
              ? `${latestQuestion.studentName} · ${latestQuestion.courseTitle} / ${latestQuestion.lessonTitle}`
              : `${freshQuestions.length}টি unanswered প্রশ্ন এসেছে।`,
            duration: 12_000,
            action: {
              label: "দেখুন",
              onClick: () => window.location.assign("/admin?tab=questions"),
            },
          })
          freshQuestions.forEach((question) => seen.add(question.id))
        }
        if (seen.size > 500) {
          const olderIds = Array.from(seen).slice(0, seen.size - 300)
          olderIds.forEach((id) => seen.delete(id))
        }
        sessionStorage.setItem("admin_seen_lesson_question_ids", JSON.stringify(Array.from(seen)))
      } catch {
        // Retry on the next interval if the admin dashboard is temporarily offline.
      } finally {
        checking = false
      }
    }

    void checkForQuestions()
    const refreshWhenAvailable = () => { if (document.visibilityState === "visible" && navigator.onLine) void checkForQuestions() }
    const interval = window.setInterval(() => void checkForQuestions(), POLLING_INTERVAL_MS.adminLessonQuestions)
    document.addEventListener("visibilitychange", refreshWhenAvailable)
    window.addEventListener("online", refreshWhenAvailable)
    return () => {
      active = false
      window.clearInterval(interval)
      document.removeEventListener("visibilitychange", refreshWhenAvailable)
      window.removeEventListener("online", refreshWhenAvailable)
    }
  }, [])

  return null
}
