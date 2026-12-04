import assert from "node:assert/strict"
import test from "node:test"
import { resolveLocalizedField } from "./types.ts"

test("resolves selected language before its alternative", () => {
  assert.equal(resolveLocalizedField({ en: "Course", bn: "কোর্স" }, "bn"), "কোর্স")
  assert.equal(resolveLocalizedField({ en: "Course", bn: "কোর্স" }, "en"), "Course")
})

test("falls back across languages and then to the legacy base", () => {
  assert.equal(resolveLocalizedField({ en: "Course" }, "bn"), "Course")
  assert.equal(resolveLocalizedField({}, "bn", "Legacy"), "Legacy")
})

test("does not return blank localized values", () => {
  assert.equal(resolveLocalizedField({ en: " ", bn: "" }, "bn", "Base", "Fallback"), "Base")
  assert.equal(resolveLocalizedField(undefined, "en", "", "Course"), "Course")
})
