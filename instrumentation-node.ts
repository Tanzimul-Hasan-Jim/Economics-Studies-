import { deleteExpiredLessonQuestions } from "@/lib/lesson-questions"

const schedulerGlobal = globalThis as typeof globalThis & {
  learningNotificationTimer?: NodeJS.Timeout
}

export async function register() {
  if (process.env.NODE_ENV !== "production" || schedulerGlobal.learningNotificationTimer) return

  const { dispatchDueCourseNotifications } = await import("@/lib/course-notifications")
  const dispatch = () => {
    void Promise.all([dispatchDueCourseNotifications(), deleteExpiredLessonQuestions()]).catch((error: unknown) => {
      console.error("Scheduled learning maintenance failed.", error)
    })
  }

  dispatch()
  schedulerGlobal.learningNotificationTimer = setInterval(dispatch, 30_000)
  schedulerGlobal.learningNotificationTimer.unref()
}
