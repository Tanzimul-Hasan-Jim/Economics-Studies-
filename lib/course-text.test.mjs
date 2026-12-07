import assert from "node:assert/strict"
import test from "node:test"

import { synchronizeCourseText } from "./course-text.ts"

const baseInput = {
  title: "Course",
  category: "Economics",
  description: "Updated English text",
  shortDescription: "Summary",
  batch: "January batch",
}

test("saves changed Bengali course description", () => {
  const result = synchronizeCourseText({
    ...baseInput,
    localized: { description: { en: "Updated English text", bn: "নতুন বাংলা বিবরণ" } },
  }, { localized: { description: { en: "Old English text", bn: "পুরোনো বাংলা বিবরণ" } } })

  assert.equal(result.localized.description?.bn, "নতুন বাংলা বিবরণ")
  assert.equal(result.canonical.description, "Updated English text")
})

test("clearing Bengali course description does not restore the old text", () => {
  const result = synchronizeCourseText({
    ...baseInput,
    localized: { description: { en: "Updated English text", bn: "" } },
  }, { localized: { description: { en: "Old English text", bn: "পুরোনো বাংলা বিবরণ" } } })

  assert.equal(result.localized.description?.bn, undefined)
  assert.equal(result.canonical.description, "Updated English text")
})

test("preserves Bengali course text when it is omitted from an older client payload", () => {
  const result = synchronizeCourseText(baseInput, {
    localized: { description: { en: "Old English text", bn: "আগের বাংলা বিবরণ" } },
  })

  assert.equal(result.localized.description?.bn, "আগের বাংলা বিবরণ")
})
