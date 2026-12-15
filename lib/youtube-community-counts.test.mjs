import assert from "node:assert/strict"
import test from "node:test"
import { activeStudentAccountCountWhere } from "./youtube-community-counts.ts"

test("public registered-student count includes approved active accounts only", () => {
  const now = new Date("2026-12-15T12:00:00.000Z")
  assert.deepEqual(activeStudentAccountCountWhere(now), {
    role: "STUDENT",
    accountStatus: "APPROVED",
    OR: [
      { suspendedUntil: null },
      { suspendedUntil: { lte: now } },
    ],
  })
})
