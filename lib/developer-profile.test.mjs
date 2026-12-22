import assert from "node:assert/strict"
import test from "node:test"
import { developerProfile } from "./developer-profile.ts"

test("developer profile keeps the provided public identity and project roles", () => {
  assert.equal(developerProfile.name, "Md Tanzimul Hasan Jim")
  assert.deepEqual(developerProfile.alternateNames, ["Md Tanzimul Hasan", "Tanzimul Hasan Jim"])
  assert.ok(developerProfile.roles.includes("Co-Founder of Economics Studies"))
  assert.ok(developerProfile.roles.includes("Designer & Developer of BD Economics"))
  assert.equal(developerProfile.profileUrl, "https://bdeconomics.com/developer/md-tanzimul-hasan-jim")
})

test("official social URLs and stable person ID use the verified identity", () => {
  assert.equal(developerProfile.facebookUrl, "https://www.facebook.com/tanzimul.hasan.18169/")
  assert.equal(developerProfile.githubUrl, "https://github.com/Tanzimul-Hasan-Jim")
  assert.equal(developerProfile.personId, `${developerProfile.profileUrl}#person`)
})
