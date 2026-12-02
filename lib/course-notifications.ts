import type { ManagedCourse } from "@/lib/course-store"
import {
  dispatchDueLearningNotifications,
  getAdminLearningNotifications,
  getStudentLearningNotifications,
  markStudentLearningNotificationsRead,
} from "@/lib/learning-notification-service"

export type { LearningNotification, NotificationKind } from "@/lib/learning-notification-service"
export { getAdminLearningNotifications, getStudentLearningNotifications, markStudentLearningNotificationsRead }

export function dispatchCourseNotifications(course: ManagedCourse) {
  return dispatchDueLearningNotifications(course.id)
}

export function dispatchDueCourseNotifications() {
  return dispatchDueLearningNotifications()
}
