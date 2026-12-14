import assert from "node:assert/strict"
import test from "node:test"
import { facebookCommunitySchema, instructorProfilesSchema, publicFacebookCommunity, publicInstructorProfiles } from "./public-community.ts"

test("new community settings default to empty arrays without adding fake public entries", () => {
  const instructors = instructorProfilesSchema.parse(undefined)
  const community = facebookCommunitySchema.parse(undefined)
  assert.deepEqual(instructors, [])
  assert.deepEqual(community, [])
  assert.deepEqual(publicInstructorProfiles(instructors), [])
  assert.deepEqual(publicFacebookCommunity(community), [])
})

test("instructor contact details remain private without explicit publication and consent", () => {
  const rows = instructorProfilesSchema.parse([
    { id: "one", slug: "teacher-one", nameEn: "Teacher One", published: true, contactConsent: false, email: "private@example.com" },
    { id: "two", slug: "teacher-two", nameEn: "Teacher Two", published: true, contactConsent: true, email: "public@example.com" },
    { id: "three", slug: "teacher-three", nameEn: "Teacher Three", published: false, contactConsent: true },
  ])
  assert.deepEqual(publicInstructorProfiles(rows).map((row) => row.id), ["two"])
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
