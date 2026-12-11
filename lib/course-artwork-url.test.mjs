import assert from "node:assert/strict"
import test from "node:test"
import { versionCourseArtworkUrl } from "./course-artwork-url.ts"

test("versions mutable course image routes after a course update", () => {
  assert.equal(
    versionCourseArtworkUrl("/api/course-images/cover.jpg", "2026-12-11T12:00:00.000Z"),
    "/api/course-images/cover.jpg?v=2026-12-11T12%3A00%3A00.000Z",
  )
})

test("does not rewrite unique or externally hosted image URLs", () => {
  assert.equal(versionCourseArtworkUrl("/api/site-images/unique.jpg", "v2"), "/api/site-images/unique.jpg")
  assert.equal(versionCourseArtworkUrl("https://example.com/cover.jpg", "v2"), "https://example.com/cover.jpg")
  assert.equal(versionCourseArtworkUrl("/api/course-images/cover.jpg"), "/api/course-images/cover.jpg")
})
