import assert from "node:assert/strict"
import test from "node:test"
import { findLiveClassConflict, hasParseableRoutineTimeRange } from "./instructor-schedule.ts"

function course(id, liveClasses, title = id) {
  return { id, title, content: [{ liveClasses }] }
}

test("rejects overlapping live classes across an instructor's courses", () => {
  const candidate = course("new", [{ title: "New class", startAt: "2026-12-10T04:30:00.000Z", durationMinutes: 90 }])
  const existing = course("owned", [{ title: "Existing class", startAt: "2026-12-10T05:45:00.000Z", durationMinutes: 60 }], "Economics")
  const conflict = findLiveClassConflict(candidate, [existing])
  assert.equal(conflict?.existing.title, "Existing class")
  assert.equal(conflict?.existing.courseTitle, "Economics")
})

test("allows adjacent sessions and ignores courses without the candidate instructor", () => {
  const candidate = course("new", [{ title: "New class", startAt: "2026-12-10T05:00:00.000Z", durationMinutes: 60 }])
  const adjacent = course("owned", [{ title: "Adjacent", startAt: "2026-12-10T04:00:00.000Z", durationMinutes: 60 }])
  assert.equal(findLiveClassConflict(candidate, [adjacent]), null)
  assert.equal(findLiveClassConflict(candidate, []), null)
})

test("uses a 60-minute compatibility duration for older scheduled classes", () => {
  const candidate = course("new", [{ title: "New class", startAt: "2026-12-10T04:30:00.000Z" }])
  const existing = course("owned", [{ title: "Older class", startAt: "2026-12-10T04:00:00.000Z" }])
  assert.ok(findLiveClassConflict(candidate, [existing]))
})

test("does not block a new class because two unrelated stored events overlap", () => {
  const candidate = course("new", [])
  const first = course("first", [{ title: "First", startAt: "2026-12-10T04:00:00.000Z" }])
  const second = course("second", [{ title: "Second", startAt: "2026-12-10T04:30:00.000Z" }])
  assert.equal(findLiveClassConflict(candidate, [first, second]), null)
})

test("checks the instructor's recurring weekly course routines using Dhaka dates", () => {
  const candidate = {
    ...course("new", []),
    schedule: "10:00–11:30 PM",
    liveClassDays: [1],
    kickoffAt: "2026-12-06T18:00:00.000Z",
    courseEndAt: "2026-12-14",
  }
  const existing = {
    ...course("owned", []),
    title: "Statistics",
    schedule: "11:00 PM - 11:45 PM",
    liveClassDays: [1],
    kickoffAt: "2026-12-06T18:00:00.000Z",
    courseEndAt: "2026-12-14",
  }
  assert.equal(findLiveClassConflict(candidate, [existing])?.existing.courseTitle, "Statistics")
})

test("recognizes clear English and Bengali recurring class time ranges", () => {
  assert.equal(hasParseableRoutineTimeRange("10:00–11:30 PM"), true)
  assert.equal(hasParseableRoutineTimeRange("রাত ১০:০০–১১:৩০"), true)
  assert.equal(hasParseableRoutineTimeRange("Saturday evening"), false)
})
