import test from "node:test"
import assert from "node:assert/strict"
import { selectIndexableCourses, validSitemapLastModified } from "./sitemap-policy.ts"

test("sitemap includes published records and excludes fixture content only when its content matches", () => {
  const records = [
    { id: "real-1", title: "Original Economics", artworkVersion: "2026-12-14T01:00:00.000Z" },
    { id: "draft", published: false },
    { id: "deleted", deletedAt: "2026-12-14T01:00:00.000Z" },
    { id: "demo-placeholder", title: "Sample Course", shortDescription: "A fixture course" },
    { id: "demo-reused", title: "Owner course", shortDescription: "Original content" },
  ]
  const fixtures = [{ id: "demo-placeholder", title: "Sample Course", shortDescription: "A fixture course", description: "Sample data" }]
  assert.deepEqual(selectIndexableCourses(records, fixtures).map(({ id }) => id), ["real-1", "demo-reused"])
})

test("demo-looking IDs with different production titles remain indexable", () => {
  const course = { id: "demo-ssc-creative", title: "এইচএসসি ২০২৮ অর্থনীতি", shortDescription: "প্রকৃত কোর্সের বর্ণনা" }
  const fixture = { id: "demo-ssc-creative", title: "SSC Economics — Creative Practice", shortDescription: "A sample creative practice course", description: "Sample course data" }
  assert.equal(selectIndexableCourses([course], [fixture]).length, 1)
})

test("explicit unpublished course-editor instructions are excluded, while genuine demo lessons remain eligible", () => {
  const records = [
    { id: "demo-hsc-first-paper", title: "Statistics Honours", description: "HSC paper material. প্রকাশের আগে অ্যাডমিন থেকে শিক্ষক, মূল্য ও ব্যাচের তথ্য নিশ্চিত করুন।" },
    { id: "draft-course", title: "Draft economics", description: "Before publishing, confirm instructor, price and batch details." },
    { id: "free-demo", title: "Free HSC economics demo lessons", description: "Open demo lessons showing how chapter questions are explained." },
  ]
  assert.deepEqual(selectIndexableCourses(records, []).map(({ id }) => id), ["free-demo"])
})

test("sitemap lastmod accepts real timestamps and omits missing or invalid values", () => {
  assert.equal(validSitemapLastModified("2026-12-14T01:00:00.000Z")?.toISOString(), "2026-12-14T01:00:00.000Z")
  assert.equal(validSitemapLastModified(undefined), undefined)
  assert.equal(validSitemapLastModified("not-a-date"), undefined)
})
