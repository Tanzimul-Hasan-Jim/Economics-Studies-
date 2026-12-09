import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import test from "node:test"

const [english, bengali, assistantComponent] = await Promise.all([
  readFile(new URL("./messages/en.ts", import.meta.url), "utf8"),
  readFile(new URL("./messages/bn.ts", import.meta.url), "utf8"),
  readFile(new URL("../../components/personal-assistant.tsx", import.meta.url), "utf8"),
])

function parseCatalog(source) {
  return new Map([...source.matchAll(/^\s*"([^"]+)":\s*"((?:\\.|[^"\\])*)",?\s*$/gm)]
    .map(([, key, value]) => [key, JSON.parse(`"${value}"`)]))
}

const en = parseCatalog(english)
const bn = parseCatalog(bengali)

test("English and Bengali translation catalogs have matching keys and placeholders", () => {
  assert.deepEqual([...bn.keys()].filter((key) => !en.has(key)), [])
  assert.deepEqual([...en.keys()].filter((key) => !bn.has(key)), [])
  for (const [key, value] of en) {
    const placeholders = (text) => [...text.matchAll(/\{\{(\w+)\}\}/g)].map((match) => match[1]).sort()
    assert.deepEqual(placeholders(bn.get(key)), placeholders(value), `${key} placeholders differ`)
  }
})

test("translation catalogs contain no duplicate keys or placeholder artifacts", () => {
  for (const [label, source, catalog] of [["English", english, en], ["Bengali", bengali, bn]]) {
    const keys = [...source.matchAll(/^\s*"([^"]+)":/gm)].map((match) => match[1])
    assert.equal(new Set(keys).size, keys.length, `${label} catalog contains duplicate keys`)
    for (const [key, value] of catalog) {
      assert.ok(value.trim(), `${label} translation is empty: ${key}`)
      assert.doesNotMatch(value, /\?{3,}/, `${label} translation contains replacement question marks: ${key}`)
    }
  }
  for (const key of ["notifications.title", "notifications.paymentApproved", "notifications.questionAnswered", "course.contactForAvailability"]) {
    assert.match(bn.get(key), /[\u0980-\u09ff]/u, `Bengali text is missing for ${key}`)
  }
})

test("AI Tutor labels are translated and rendered from the shared catalog", () => {
  const keys = [...assistantComponent.matchAll(/t\("(assistant\.[^"]+)"\)/g)].map((match) => match[1])
  assert.ok(keys.length >= 20, "AI Tutor should consume its shared translation catalog")
  for (const key of keys) {
    assert.ok(en.has(key), `Missing English key: ${key}`)
    assert.ok(bn.has(key), `Missing Bengali key: ${key}`)
    assert.notEqual(en.get(key), bn.get(key), `Untranslated Bengali key: ${key}`)
  }
  assert.doesNotMatch(assistantComponent, />\s*(?:Study Chat|New chat|Send message|A helpful study partner|Privacy note)\s*</)
})
