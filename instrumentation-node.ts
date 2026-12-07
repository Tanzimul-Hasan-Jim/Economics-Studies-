import { deleteExpiredLessonQuestions } from "@/lib/lesson-questions"
import { externalSideEffectsAllowed } from "@/lib/runtime-safety"

const schedulerGlobal = globalThis as typeof globalThis & {
  learningNotificationTimer?: NodeJS.Timeout
}

export async function register() {
  if (!externalSideEffectsAllowed()) return
  if (schedulerGlobal.learningNotificationTimer) return

  const { dispatchDueCourseNotifications } = await import("@/lib/course-notifications")
  const { smtpConfigured } = await import("@/lib/email")
  const dispatch = () => {
    const tasks: Promise<unknown>[] = [deleteExpiredLessonQuestions()]
    if (smtpConfigured()) {
      tasks.push(dispatchDueCourseNotifications())
    }
    void Promise.all(tasks).catch((error: unknown) => {
      console.error("Scheduled learning maintenance failed.", error)
    })
  }

  dispatch()
  schedulerGlobal.learningNotificationTimer = setInterval(dispatch, 30_000)
  schedulerGlobal.learningNotificationTimer.unref()
}
