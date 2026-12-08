import assert from "node:assert/strict"
import test from "node:test"

const { academicLevelForTopStudentClass, matchesTopStudentClass, topStudentClasses } = await import("./course-audience.ts")

test("book canonical values map to the existing four quick-select classes", () => {
  assert.deepEqual(topStudentClasses, ["HSC", "SSC", "Honours", "Masters"])
  assert.equal(academicLevelForTopStudentClass("Honours"), "HONOURS")
  assert.equal(academicLevelForTopStudentClass("Masters"), "MASTERS")
  assert.equal(matchesTopStudentClass("HONOURS", "Honours"), true)
  assert.equal(matchesTopStudentClass("MASTERS", "Masters"), true)
  assert.equal(matchesTopStudentClass("এইচ.এস.সি", "HSC"), true)
  assert.equal(matchesTopStudentClass("এস.এস.সি", "SSC"), true)
})

test("existing extended course audience labels keep their class matching behavior", () => {
  assert.equal(matchesTopStudentClass("HSC Arts", "HSC"), true)
  assert.equal(matchesTopStudentClass("Bachelor 1st Year", "Honours"), true)
  assert.equal(matchesTopStudentClass("Masters 2nd Year", "Masters"), true)
  assert.equal(matchesTopStudentClass("Beginner", "SSC"), false)
})
