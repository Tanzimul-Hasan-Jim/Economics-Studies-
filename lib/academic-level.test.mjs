import assert from "node:assert/strict"
import test from "node:test"

const { academicLevels, academicLevelLabel, countAcademicLevels, isAcademicLevel, normalizeAcademicLevel } = await import("./academic-level.ts")

test("academic level compatibility normalization accepts known English and Bengali legacy labels", () => {
  for (const [value, expected] of [
    ["HSC", "HSC"], ["hsc", "HSC"], [" এইচ.এস.সি ", "HSC"],
    ["SSC", "SSC"], ["ssc", "SSC"], ["এস.এস.সি", "SSC"],
    ["Honours", "HONOURS"], ["honors", "HONOURS"], ["অনার্স", "HONOURS"],
    ["Masters", "MASTERS"], ["মাস্টার্স", "MASTERS"],
  ]) assert.equal(normalizeAcademicLevel(value), expected, value)
})

test("new academic level values are restricted to four language-independent codes", () => {
  assert.deepEqual(academicLevels, ["SSC", "HSC", "HONOURS", "MASTERS"])
  assert.equal(isAcademicLevel("HONOURS"), true)
  assert.equal(isAcademicLevel("Honours"), false)
  assert.equal(isAcademicLevel("অনার্স"), false)
  assert.equal(normalizeAcademicLevel("PhD"), null)
})

test("display labels change by language without changing canonical codes", () => {
  assert.equal(academicLevelLabel("SSC", "en"), "SSC")
  assert.equal(academicLevelLabel("HONOURS", "en"), "Honours")
  assert.equal(academicLevelLabel("HONOURS", "bn"), "অনার্স")
  assert.equal(academicLevelLabel("MASTERS", "bn"), "মাস্টার্স")
})

test("book counts use normalized academic levels and ignore unclassified values", () => {
  assert.deepEqual(countAcademicLevels([
    { level: "HSC" }, { level: "hsc" }, { level: "এইচ.এস.সি" }, { level: "Honors" }, { level: "MASTERS" }, { level: "" }, { level: "Other" },
  ]), { SSC: 0, HSC: 3, HONOURS: 1, MASTERS: 1 })
})
