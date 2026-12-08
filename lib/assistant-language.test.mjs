import assert from "node:assert/strict"
import test from "node:test"
import { assistantLanguageInstruction, resolveAssistantLanguage } from "./assistant-language.ts"

test("respects the site's selected language unless the learner explicitly asks otherwise", () => {
  const messages = [{ role: "user", content: "Please explain elasticity" }]
  assert.equal(resolveAssistantLanguage("bn", messages), "bn")
  assert.equal(resolveAssistantLanguage("en", messages), "en")
  assert.equal(resolveAssistantLanguage("bn", [{ role: "user", content: "Answer in English, please" }]), "en")
})

test("detects Bengali script and common Banglish prompts in auto mode", () => {
  assert.equal(resolveAssistantLanguage("auto", [{ role: "user", content: "চাহিদার স্থিতিস্থাপকতা বুঝিয়ে দাও" }]), "bn")
  assert.equal(resolveAssistantLanguage("auto", [{ role: "user", content: "demand elasticity ta bujhao" }]), "bn")
  assert.equal(resolveAssistantLanguage("auto", [{ role: "user", content: "Explain demand elasticity" }]), "en")
})

test("language contracts define response language for all answer sections", () => {
  assert.match(assistantLanguageInstruction("bn"), /Bengali script/)
  assert.match(assistantLanguageInstruction("en"), /clear English/)
})
