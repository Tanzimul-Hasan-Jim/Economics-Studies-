import assert from "node:assert/strict"
import test from "node:test"
import { facebookCommunitySchema, instructorFreePreviewCourses, instructorPublishedBooks, instructorPublishedCourses, instructorProfilesSchema, publicFacebookCommunity, publicInstructorProfiles, publicRealInstructorProfiles } from "./public-community.ts"
import { demoFacebookCommunity, demoInstructor, withCommunityDemos } from "./public-community-demo.ts"

test("new community settings default to empty arrays without adding fake public entries", () => {
  const instructors = instructorProfilesSchema.parse(undefined)
  const community = facebookCommunitySchema.parse(undefined)
  assert.deepEqual(instructors, [])
  assert.deepEqual(community, [])
  assert.deepEqual(publicInstructorProfiles(instructors), [])
  assert.deepEqual(publicFacebookCommunity(community), [])
})

test("published instructor profiles expose declared YouTube channels while personal contacts require consent", () => {
  const rows = instructorProfilesSchema.parse([
    { id: "one", slug: "teacher-one", nameEn: "Teacher One", published: true, contactConsent: false, email: "private@example.com", facebookUrl: "https://facebook.com/private", youtubeUrl: "https://youtube.com/@teacher" },
    { id: "two", slug: "teacher-two", nameEn: "Teacher Two", published: true, contactConsent: true, email: "public@example.com" },
    { id: "three", slug: "teacher-three", nameEn: "Teacher Three", published: false, contactConsent: true },
  ])
  const publicRows = publicInstructorProfiles(rows)
  assert.deepEqual(publicRows.map((row) => row.id), ["one", "two"])
  assert.equal(publicRows[0].email, "")
  assert.equal(publicRows[0].facebookUrl, "")
  assert.equal(publicRows[0].youtubeUrl, "https://youtube.com/@teacher")
  assert.equal(publicRows[1].email, "public@example.com")
})

test("instructor professional details and linked content are backward-compatible and validated", () => {
  const legacy = instructorProfilesSchema.parse([{ id: "old", slug: "legacy-teacher", nameEn: "Legacy" }])[0]
  assert.equal(legacy.biographyEn, "")
  assert.deepEqual(legacy.courseIds, [])
  assert.deepEqual(legacy.bookIds, [])

  const complete = instructorProfilesSchema.parse([{ id: "new", slug: "teacher", nameEn: "Teacher", qualificationsEn: "M.A. Economics", institutionsBn: "বিশ্ববিদ্যালয়", experienceEn: "12 years", expertiseBn: "অর্থনীতি", biographyEn: "Professional biography", achievementsEn: "Achievement", courseIds: ["course-1"], bookIds: ["book-1"] }])[0]
  assert.equal(complete.qualificationsEn, "M.A. Economics")
  assert.deepEqual(complete.courseIds, ["course-1"])
  assert.deepEqual(complete.bookIds, ["book-1"])
  assert.equal(instructorProfilesSchema.safeParse([{ id: "bad", slug: "bad-teacher", nameEn: "Teacher", courseIds: "course-1" }]).success, false)
})

test("instructor associations include only published records and genuine free-preview courses", () => {
  const profile = instructorProfilesSchema.parse([{ id: "teacher", slug: "teacher-profile", nameEn: "Teacher", courseIds: ["published", "draft"], bookIds: ["book", "hidden"] }])[0]
  const courses = [
    { id: "published", published: true, content: [{ lessons: [{ isPreview: true, videoUrl: "https://youtu.be/abc" }] }] },
    { id: "draft", published: false, content: [{ lessons: [{ isPreview: true, videoUrl: "https://youtu.be/def" }] }] },
  ]
  assert.deepEqual(instructorPublishedCourses(profile, courses).map((course) => course.id), ["published"])
  assert.deepEqual(instructorFreePreviewCourses(courses).map((course) => course.id), ["published", "draft"])
  assert.deepEqual(instructorPublishedBooks(profile, [{ id: "book", published: true }, { id: "hidden", published: false }]).map((book) => book.id), ["book"])
})

test("instructor profile schema rejects unsafe links and duplicate slugs", () => {
  assert.equal(instructorProfilesSchema.safeParse([{ id: "x", slug: "x-name", nameEn: "X", facebookUrl: "javascript:alert(1)" }]).success, false)
  assert.equal(instructorProfilesSchema.safeParse([{ id: "x", slug: "same", nameEn: "X" }, { id: "y", slug: "same", nameEn: "Y" }]).success, false)
})

test("only verified public statistics are exposed and private groups stay hidden", () => {
  const input = [
    { id: "page", type: "PAGE", nameEn: "Page", url: "https://facebook.com/page", followerCount: 240, statisticsVerifiedAt: "2026-12-14T00:00:00.000Z", enabled: true },
    { id: "unverified", type: "PAGE", nameEn: "Unverified", url: "https://facebook.com/other", followerCount: 999, enabled: true },
    { id: "private", type: "GROUP", nameEn: "Private", url: "https://facebook.com/groups/private", isPrivateGroup: true, memberCount: null, enabled: true },
  ]
  const rows = facebookCommunitySchema.parse(input)
  const result = publicFacebookCommunity(rows)
  assert.deepEqual(result.map((row) => row.id), ["page", "unverified"])
  assert.equal(result[0].followerCount, 240)
  assert.equal(result[1].followerCount, null)
})

test("private groups cannot publish membership numbers and counts require verification", () => {
  assert.equal(facebookCommunitySchema.safeParse([{ id: "private", type: "GROUP", nameEn: "Group", url: "https://facebook.com/groups/x", isPrivateGroup: true, memberCount: 30 }]).success, false)
  assert.equal(facebookCommunitySchema.safeParse([{ id: "page", type: "PAGE", nameEn: "Page", url: "https://facebook.com/page", followerCount: 30 }]).success, true)
})

test("demo previews appear publicly when genuine entries are absent, with real entries taking precedence", () => {
  const normalized = withCommunityDemos({ instructors: [], facebookCommunity: [] })
  assert.equal(normalized.instructors[0].demo, true)
  assert.equal(normalized.facebookCommunity.length, 5)
  assert.deepEqual(publicRealInstructorProfiles(normalized.instructors), [])
  assert.equal(publicInstructorProfiles(normalized.instructors)[0].demo, true)
  assert.ok(publicFacebookCommunity(normalized.facebookCommunity).every((entry) => entry.demo))
  assert.ok(publicFacebookCommunity(normalized.facebookCommunity).every((entry) => !entry.officiallyVerified && entry.followerCount === null && entry.memberCount === null))

  const genuine = instructorProfilesSchema.parse([{ id: "real", slug: "real-teacher", nameEn: "Real Teacher", published: true }])
  const mixed = withCommunityDemos({ instructors: [...genuine, demoInstructor], facebookCommunity: [...demoFacebookCommunity] })
  assert.deepEqual(publicRealInstructorProfiles(mixed.instructors).map((profile) => profile.id), ["real"])
  assert.equal(publicInstructorProfiles(mixed.instructors).some((profile) => profile.demo), false)
  const page = facebookCommunitySchema.parse([{ id: "real-page", type: "PAGE", nameEn: "Verified Page", url: "https://www.facebook.com/verified-page", enabled: true }])
  const mixedCommunity = withCommunityDemos({ instructors: genuine, facebookCommunity: page })
  const pageRows = publicFacebookCommunity(mixedCommunity.facebookCommunity)
  assert.equal(pageRows.some((entry) => entry.type === "PAGE" && entry.demo), false)
  assert.equal(pageRows.some((entry) => entry.type === "GROUP" && entry.demo), true)
  assert.equal(pageRows.some((entry) => entry.demo && entry.officiallyVerified), false)
})

test("demo dismissal is persistent and does not recreate deleted examples", () => {
  const dismissed = withCommunityDemos({ instructors: [], facebookCommunity: [], instructorDemosDismissed: true, communityDemosDismissed: true })
  assert.deepEqual(dismissed.instructors, [])
  assert.deepEqual(dismissed.facebookCommunity, [])
})
