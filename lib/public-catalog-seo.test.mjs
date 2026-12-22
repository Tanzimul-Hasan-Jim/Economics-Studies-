import test from "node:test"
import assert from "node:assert/strict"
import { getBookCatalogMetadata, getCourseCatalogMetadata } from "./public-catalog-seo.ts"

test("course catalog metadata consistently covers all four academic levels", () => {
  const courses = [{ studentLevel: "HSC" }, { studentLevel: "Honours 1st year" }]
  const metadata = getCourseCatalogMetadata(courses, "en")
  assert.equal(metadata.title, "BD Economics | SSC, HSC, Honours & Masters Economics")
  assert.equal(metadata.description, "Learn Economics in Bangladesh with BD Economics. Explore SSC, HSC, Honours and Masters courses, video lessons, books, MCQ practice and exam preparation resources.")
  assert.equal(getCourseCatalogMetadata([], "en").title, metadata.title)
  assert.equal(getCourseCatalogMetadata(courses, "bn").title, "BD Economics | এসএসসি, এইচএসসি, অনার্স ও মাস্টার্স অর্থনীতি")
  assert.match(getCourseCatalogMetadata(courses, "bn").description, /SSC, HSC, অনার্স ও মাস্টার্স/)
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

test("empty course catalogs retain the four-level brand title", () => {
  assert.equal(getCourseCatalogMetadata([], "en").title, "BD Economics | SSC, HSC, Honours & Masters Economics")
  assert.equal(getBookCatalogMetadata([], "bn").title, "অর্থনীতি বই ও স্টাডি রিসোর্স | BD Economics")
})
