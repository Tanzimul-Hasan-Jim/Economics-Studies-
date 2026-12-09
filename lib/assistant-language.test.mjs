import assert from "node:assert/strict"
import fs from "node:fs"
import test from "node:test"
import { assistantLanguageInstruction, resolveAssistantLanguage } from "./assistant-language.ts"

const assistantRoute = fs.readFileSync(new URL("../app/api/assistant/route.ts", import.meta.url), "utf8")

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

test("selected site language is resolved into the Gemini system instruction and request body", () => {
  assert.match(assistantRoute, /resolveAssistantLanguage\(parsed\.data\.language, parsed\.data\.messages\)/)
  assert.match(assistantRoute, /assistantLanguageInstruction\(responseLanguage\)/)
  assert.match(assistantRoute, /system_instruction:\s*systemInstruction/)
})
