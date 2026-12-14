import test from "node:test"
import assert from "node:assert/strict"
import { getBookCatalogMetadata, getCourseCatalogMetadata } from "./public-catalog-seo.ts"

test("course catalog metadata names only academic levels with published courses", () => {
  const courses = [{ studentLevel: "HSC" }, { studentLevel: "Honours 1st year" }]
  const metadata = getCourseCatalogMetadata(courses, "en")
  assert.equal(metadata.title, "HSC and Honours Economics Courses | BD Economics")
  assert.match(metadata.description, /HSC and Honours learners/)
  assert.match(getCourseCatalogMetadata(courses, "bn").title, /এইচএসসি ও অনার্স/)
  assert.doesNotMatch(metadata.title, /SSC|Masters/)
})

test("book catalog metadata follows published levels and available PDF links", () => {
  const books = [{ level: "এইচ.এস.সি", pdfUrl: "https://drive.google.com/file/d/example/view" }]
  const metadata = getBookCatalogMetadata(books, "en")
  assert.equal(metadata.title, "HSC Economics Books and PDF Notes | BD Economics")
  assert.match(metadata.description, /HSC learners/)
  const printedOnly = getBookCatalogMetadata([{ level: "HONOURS" }], "bn")
  assert.match(printedOnly.title, /অনার্স/)
  assert.doesNotMatch(printedOnly.title, /PDF/)
})

test("empty catalogs do not advertise unavailable academic levels", () => {
  assert.equal(getCourseCatalogMetadata([], "en").title, "Economics Courses in Bangladesh | BD Economics")
  assert.equal(getBookCatalogMetadata([], "bn").title, "অর্থনীতি বই ও স্টাডি রিসোর্স | BD Economics")
})
