import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import test from "node:test"
import { buildSocialPreview } from "./social-share.ts"
import { normalizeSocialShareSettings } from "./social-share-settings.ts"

const baseSettings = {
  socialShare: {
    imageUrl: "/api/site-images/123e4567-e89b-12d3-a456-426614174000.png",
    titleEn: "BD Economics default",
    titleBn: "বিডি ইকোনমিক্স ডিফল্ট",
    descriptionEn: "Default description",
    descriptionBn: "ডিফল্ট বিবরণ",
  },
}

test("social metadata uses page content and image before configured fallback", () => {
  const preview = buildSocialPreview(baseSettings, "en", {
    title: "HSC Economics course",
    description: "Course summary",
    image: "/api/course-images/course.png",
    url: "https://bdeconomics.com/courses/42",
  })

  assert.equal(preview.title, "HSC Economics course")
  assert.equal(preview.description, "Course summary")
  assert.equal(preview.image, "https://bdeconomics.com/api/course-images/course.png")
  assert.equal(preview.openGraph.url, "https://bdeconomics.com/courses/42")
  assert.equal(preview.twitter.card, "summary_large_image")
})

test("legacy cached landing settings missing social preview fields normalize safely", () => {
  const defaults = normalizeSocialShareSettings(undefined)
  const partial = normalizeSocialShareSettings({ titleEn: "A saved title" })

  assert.equal(defaults.imageUrl, "")
  assert.equal(defaults.titleEn, "BD Economics | Learn Economics • Think Beyond")
  assert.equal(partial.titleEn, "A saved title")
  assert.equal(partial.titleBn, defaults.titleBn)
  assert.equal(partial.descriptionEn, defaults.descriptionEn)
})

test("social metadata selects localized admin defaults and absolute public image URL", () => {
  const preview = buildSocialPreview(baseSettings, "bn", { url: "https://bdeconomics.com/books" })

  assert.equal(preview.title, "বিডি ইকোনমিক্স ডিফল্ট")
  assert.equal(preview.description, "ডিফল্ট বিবরণ")
  assert.equal(preview.image, "https://bdeconomics.com/api/site-images/123e4567-e89b-12d3-a456-426614174000.png")
})

test("Google Drive sharing pages become direct thumbnail image URLs for social crawlers", () => {
  const preview = buildSocialPreview(baseSettings, "en", {
    title: "Course title",
    description: "Course description",
    image: "https://drive.google.com/file/d/1AbCDefGhijkLmnoPqRstUvWxYz_123456/view?usp=sharing",
    url: "https://bdeconomics.com/courses/course-1",
  })

  assert.equal(preview.image, "https://drive.google.com/thumbnail?id=1AbCDefGhijkLmnoPqRstUvWxYz_123456&sz=w1280")
})

test("social metadata rejects unsafe image schemes and falls back to the public default", () => {
  const preview = buildSocialPreview(baseSettings, "en", {
    url: "https://bdeconomics.com/",
    image: "data:image/png;base64,abc",
  })

  assert.equal(preview.image, "https://bdeconomics.com/social-share.png")
})

test("metadata helper tolerates stale cache objects that omit the new settings field", () => {
  const preview = buildSocialPreview({}, "en", { url: "https://bdeconomics.com/" })

  assert.equal(preview.title, "BD Economics | Learn Economics • Think Beyond")
  assert.equal(preview.image, "https://bdeconomics.com/social-share.png")
})

test("public detail metadata uses real course, book, instructor and notice images with shared fallback", async () => {
  const routes = [
    ["../app/courses/[id]/page.tsx", /image: course\.image/],
    ["../app/books/[id]/page.tsx", /image: book\.image/],
    ["../app/instructors/[slug]/page.tsx", /image: profile\.imageUrl/],
    ["../app/notices/[slug]/page.tsx", /image, type: "article"/],
  ]
  for (const [path, imageInput] of routes) {
    const source = await readFile(new URL(path, import.meta.url), "utf8")
    assert.match(source, /buildSocialPreview/)
    assert.match(source, imageInput)
  }
})
