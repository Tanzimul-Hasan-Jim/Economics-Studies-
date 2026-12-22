import assert from "node:assert/strict"
import test from "node:test"
import { getDeveloperIdentityFaq } from "./developer-identity-faq.ts"
import { developerProfile } from "./developer-profile.ts"

test("developer identity questions return a deterministic verified English answer", () => {
  const result = getDeveloperIdentityFaq("Who developed BD Economics?")
  assert.equal(result?.intent, "identity")
  assert.equal(result?.language, "en")
  assert.match(result.answer, /Md Tanzimul Hasan Jim/)
  assert.match(result.answer, /Co-Founder of Economics Studies/)
  assert.ok(result.answer.includes(developerProfile.profileUrl))
})

test("Bengali and Banglish identity questions get a Bengali answer", () => {
  const bengali = getDeveloperIdentityFaq("\u098f\u0987 \u0993\u09df\u09c7\u09ac\u09b8\u09be\u0987\u099f\u099f\u09bf \u0995\u09c7 \u09a4\u09c8\u09b0\u09bf \u0995\u09b0\u09c7\u099b\u09c7?")
  const banglish = getDeveloperIdentityFaq("website ta ke banaise")
  assert.equal(bengali?.language, "bn")
  assert.equal(banglish?.language, "bn")
  assert.match(bengali.answer, /Md Tanzimul Hasan Jim/)
  assert.match(banglish.answer, /Md Tanzimul Hasan Jim/)
})

test("official profile requests use the verified social URLs", () => {
  const facebook = getDeveloperIdentityFaq("developer er facebook id daw")
  const github = getDeveloperIdentityFaq("What is the developer's GitHub?")
  assert.equal(facebook?.intent, "facebook")
  assert.ok(facebook.answer.includes(developerProfile.facebookUrl))
  assert.equal(github?.intent, "github")
  assert.ok(github.answer.includes(developerProfile.githubUrl))
})

test("AI Tutor identity stays distinct from the foundation model creator", () => {
  const result = getDeveloperIdentityFaq("Who created you?")
  assert.equal(result?.intent, "creator")
  assert.match(result.answer, /Google Gemini/)
  assert.match(result.answer, /does not mean he created Gemini/)
})

test("ordinary economics questions do not trigger developer promotion", () => {
  assert.equal(getDeveloperIdentityFaq("Explain economic development."), null)
  assert.equal(getDeveloperIdentityFaq("What is the developer multiplier in economics?"), null)
})

test("ambiguous Jim-only question does not identify or promote anyone", () => {
  assert.equal(getDeveloperIdentityFaq("Jim ke?"), null)
})
