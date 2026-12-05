import assert from "node:assert/strict"
import test from "node:test"

import { calculateCourseProgress } from "./course-progress.ts"

test("calculates course progress independently by distinct lesson ids", () => {
  const lessons = [{ id: "one" }, { id: "two" }, { id: "three" }, { id: "four" }]
  assert.deepEqual(calculateCourseProgress(["one", "two"], lessons), {
    completedLessonCount: 2,
    totalLessonCount: 4,
    progressPercent: 50,
  })
})

test("duplicate completion ids do not inflate progress", () => {
  assert.deepEqual(calculateCourseProgress(["one", "one", "unknown"], [{ id: "one" }, { id: "two" }]), {
    completedLessonCount: 1,
    totalLessonCount: 2,
    progressPercent: 50,
  })
})

test("empty course progress is zero instead of NaN", () => {
  assert.deepEqual(calculateCourseProgress(["old-lesson"], []), {
    completedLessonCount: 0,
    totalLessonCount: 0,
    progressPercent: 0,
  })
})
