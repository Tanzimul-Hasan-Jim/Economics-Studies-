import assert from "node:assert/strict"
import test from "node:test"

import { hasChangedAttemptedQuiz } from "./course-curriculum-integrity.ts"

const quiz = (title) => ({
  title,
  availableOn: "",
  durationMinutes: 10,
  practice: true,
  questions: [{ prompt: `Question ${title}`, options: ["A", "B"], correctOption: 0 }],
})

test("reordering quiz weeks with attempts is detected before index-bound attempts can be reassigned", () => {
  const original = [{ quiz: quiz("A") }, { quiz: quiz("B") }]
  const reordered = [original[1], original[0]]
  assert.equal(hasChangedAttemptedQuiz(original, reordered, [0]), true)
  assert.equal(hasChangedAttemptedQuiz(original, reordered, []), false)
})

test("unattempted curriculum changes and stable quiz ordering remain saveable", () => {
  const original = [{ quiz: quiz("A") }, { quiz: quiz("B") }]
  assert.equal(hasChangedAttemptedQuiz(original, original.map((module) => ({ ...module })), [0, 1]), false)
  assert.equal(hasChangedAttemptedQuiz(original, [{ quiz: quiz("A changed") }, original[1]], [1]), false)
  assert.equal(hasChangedAttemptedQuiz(original, [{ quiz: quiz("A changed") }, original[1]], [0]), true)
})
