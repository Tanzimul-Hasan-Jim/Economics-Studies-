import assert from "node:assert/strict"
import test from "node:test"
import { instructorProfileSchema } from "./public-community.ts"
import { buildInstructorProfileJsonLd, instructorAlternateNames, instructorImageAlt, instructorSitemapImage } from "./instructor-seo.ts"

const profile = (overrides = {}) => instructorProfileSchema.parse({
  id: "person-1",
  slug: "sohel-rana",
  nameEn: "Md. Shohel Rana",
  nameBn: "মোঃ সোহেল রানা",
  alternateNamesEn: "Shohel Rana Sir\nMd. Sohel Rana\nMd. Shohel Rana",
  alternateNamesBn: "সোহেল রানা স্যার",
  designationEn: "Assistant Professor of Economics",
  designationBn: "অর্থনীতি বিভাগের সহকারী অধ্যাপক",
  imageUrl: "/api/site-images/00000000-0000-4000-8000-000000000001.webp",
  facebookUrl: "https://www.facebook.com/example",
  youtubeUrl: "https://www.youtube.com/@example",
  email: "private@example.com",
  contactConsent: false,
  ...overrides,
})

test("legacy instructor records default alternate names without a database migration", () => {
  const legacy = instructorProfileSchema.parse({ id: "p", slug: "teacher", nameEn: "Teacher" })
  assert.equal(legacy.alternateNamesEn, "")
  assert.equal(legacy.alternateNamesBn, "")
})

test("only distinct admin-entered aliases are emitted and remain visible-ready", () => {
  assert.deepEqual(instructorAlternateNames(profile()), ["Shohel Rana Sir", "Md. Sohel Rana", "সোহেল রানা স্যার"])
})

test("profile entity uses one canonical Person ID and links only published public context", () => {
  const person = profile()
  const jsonLd = buildInstructorProfileJsonLd({
    profile: person,
    canonicalUrl: "https://bdeconomics.com/instructors/sohel-rana",
    siteUrl: "https://bdeconomics.com",
    language: "en",
    description: "Verified public biography.",
    institutions: "Verified institution",
    qualifications: "Verified degree",
    expertise: ["HSC Economics"],
    courses: [{ id: "course-1", title: "HSC Economics" }],
    books: [{ id: "book-1", title: "Economics Notes" }],
  })
  const mainEntity = jsonLd.mainEntity
  assert.equal(jsonLd["@type"], "ProfilePage")
  assert.equal(mainEntity["@id"], "https://bdeconomics.com/instructors/sohel-rana#person")
  assert.equal(mainEntity.worksFor["@id"], "https://bdeconomics.com/#organization")
  assert.equal(mainEntity.image, "https://bdeconomics.com/api/site-images/00000000-0000-4000-8000-000000000001.webp")
  assert.equal(mainEntity.alternateName.includes("Md. Shohel Rana"), false)
  assert.deepEqual(mainEntity.subjectOf.map((item) => item.url), [
    "https://bdeconomics.com/courses/course-1",
    "https://bdeconomics.com/books/book-1",
  ])
  assert.deepEqual(mainEntity.sameAs, ["https://www.youtube.com/@example"])
  assert.equal("email" in mainEntity, false)
  assert.equal(mainEntity.alumniOf[0].name, "Verified institution")
  assert.deepEqual(mainEntity.hasCredential[0], { "@type": "EducationalOccupationalCredential", credentialCategory: "Verified degree" })
})

test("portrait alt text follows the requested language and image sitemap emits only HTTPS URLs", () => {
  const person = profile()
  assert.match(instructorImageAlt(person, "en"), /Md\. Shohel Rana, Assistant Professor of Economics at BD Economics/)
  assert.match(instructorImageAlt(person, "bn"), /মোঃ সোহেল রানা, অর্থনীতি বিভাগের সহকারী অধ্যাপক/)
  assert.deepEqual(instructorSitemapImage(person.imageUrl, "https://bdeconomics.com"), {
    images: ["https://bdeconomics.com/api/site-images/00000000-0000-4000-8000-000000000001.webp"],
  })
  assert.deepEqual(instructorSitemapImage("http://insecure.example/image.jpg", "https://bdeconomics.com"), {})
  const sharedDriveImage = profile({ imageUrl: "https://drive.google.com/file/d/1AbCDefGhijkLmnoPqRstUvWxYz_123456/view?usp=sharing" })
  assert.equal(
    buildInstructorProfileJsonLd({ profile: sharedDriveImage, canonicalUrl: "https://bdeconomics.com/instructors/sohel-rana", siteUrl: "https://bdeconomics.com", language: "en", description: "", institutions: "", qualifications: "", expertise: [], courses: [], books: [] }).mainEntity.image,
    "https://drive.google.com/thumbnail?id=1AbCDefGhijkLmnoPqRstUvWxYz_123456&sz=w1280",
  )
  assert.deepEqual(instructorSitemapImage(sharedDriveImage.imageUrl, "https://bdeconomics.com"), {
    images: ["https://drive.google.com/thumbnail?id=1AbCDefGhijkLmnoPqRstUvWxYz_123456&sz=w1280"],
  })
})
