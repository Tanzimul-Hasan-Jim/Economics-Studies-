import assert from "node:assert/strict"
import test from "node:test"

const { assertBookAcademicLevels, InvalidBookAcademicLevelError } = await import("./book-academic-level-policy.ts")

test("book saves require canonical levels for new and changed books", () => {
  assert.doesNotThrow(() => assertBookAcademicLevels([
    { id: "new-1", title: "SSC guide", level: "SSC" },
    { id: "new-2", title: "Honours guide", level: "HONOURS" },
  ], []))
  assert.throws(() => assertBookAcademicLevels([{ id: "new-1", title: "Book", level: "hsc" }], []), InvalidBookAcademicLevelError)
  assert.throws(() => assertBookAcademicLevels([{ id: "new-1", title: "Book", level: "" }], []), InvalidBookAcademicLevelError)
})

test("unchanged ambiguous legacy values are preserved until an admin classifies them", () => {
  const existing = [{ id: "legacy", title: "Old book", level: "Undergraduate" }]
  assert.doesNotThrow(() => assertBookAcademicLevels(existing, existing))
  assert.doesNotThrow(() => assertBookAcademicLevels([{ ...existing[0], level: "MASTERS" }], existing))
  assert.throws(() => assertBookAcademicLevels([{ ...existing[0], level: "PhD" }], existing), InvalidBookAcademicLevelError)
  assert.throws(() => assertBookAcademicLevels([{ ...existing[0], level: "hsc" }], existing), InvalidBookAcademicLevelError)
})
