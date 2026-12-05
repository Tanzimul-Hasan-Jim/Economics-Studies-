import type { ManagedCourse } from "@/lib/course-store"
import {
  dispatchDueLearningNotifications,
  type DispatchOptions,
  getAdminLearningNotifications,
  getStudentLearningNotifications,
  markStudentLearningNotificationsRead,
} from "@/lib/learning-notification-service"

export type { LearningNotification, NotificationKind } from "@/lib/learning-notification-service"
export { getAdminLearningNotifications, getStudentLearningNotifications, markStudentLearningNotificationsRead }

export function dispatchCourseNotifications(course: ManagedCourse) {
  return dispatchDueLearningNotifications(course.id)
}

export function dispatchDueCourseNotifications(options?: DispatchOptions) {
  return dispatchDueLearningNotifications(options)
}

export async function triggerDueCourseNotifications(options?: DispatchOptions) {
  try {
    await dispatchDueLearningNotifications(options)
  } catch (error) {
    console.error("Automatic learning email dispatch failed.", error)
  }
}
