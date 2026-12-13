import test from "node:test"
import assert from "node:assert/strict"
import { estimatedRequestsPerHour, POLLING_INTERVAL_MS } from "./polling-policy.ts"

test("active admin polling request budgets match configured intervals", () => {
  const dashboardRequests = estimatedRequestsPerHour(POLLING_INTERVAL_MS.adminDashboard, 2)
  const paymentRequests = estimatedRequestsPerHour(POLLING_INTERVAL_MS.adminPaymentRequests)
  const questionRequests = estimatedRequestsPerHour(POLLING_INTERVAL_MS.adminLessonQuestions)
  assert.equal(dashboardRequests + paymentRequests + questionRequests, 300)
})

test("request budget rejects invalid intervals", () => {
  assert.throws(() => estimatedRequestsPerHour(0), RangeError)
  assert.throws(() => estimatedRequestsPerHour(Number.NaN), RangeError)
})
