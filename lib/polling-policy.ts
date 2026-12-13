/** Client polling intervals for active, visible sessions only. */
export const POLLING_INTERVAL_MS = {
  adminDashboard: 60_000,
  adminPaymentRequests: 30_000,
  adminLessonQuestions: 60_000,
  studentNotifications: 60_000,
  lessonQuestions: 60_000,
} as const

export function estimatedRequestsPerHour(intervalMs: number, requestsPerTick = 1) {
  if (!Number.isFinite(intervalMs) || intervalMs <= 0 || !Number.isFinite(requestsPerTick) || requestsPerTick < 0) {
    throw new RangeError("Polling interval and request count must be valid non-negative numbers.")
  }
  return Math.floor(3_600_000 / intervalMs) * requestsPerTick
}
