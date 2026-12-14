import test from "node:test"
import assert from "node:assert/strict"
import { parseAssistantMessageLinks, safeAssistantLink } from "./assistant-links.ts"

test("assistant links allow the canonical site, its public routes and official community hosts", () => {
  assert.deepEqual(safeAssistantLink("https://bdeconomics.com/"), { href: "/", external: false })
  assert.deepEqual(safeAssistantLink("https://bdeconomics.com/courses/abc"), { href: "/courses/abc", external: false })
  assert.deepEqual(safeAssistantLink("/books/abc"), { href: "/books/abc", external: false })
  assert.equal(safeAssistantLink("https://www.youtube.com/@economicsstudies2046")?.external, true)
  assert.equal(safeAssistantLink("https://www.facebook.com/example")?.external, true)
  assert.equal(safeAssistantLink("https://evil.example/courses/abc"), null)
  assert.equal(safeAssistantLink("javascript:alert(1)"), null)
  assert.equal(safeAssistantLink("http://www.youtube.com/watch?v=abc"), null)
  assert.equal(safeAssistantLink("https://attacker@www.youtube.com/@channel"), null)
  assert.equal(safeAssistantLink("/admin"), null)
})

test("link parser makes approved links clickable and leaves untrusted destinations inert", () => {
  assert.deepEqual(parseAssistantMessageLinks("Catalog: [Courses](/courses)"), [
    { type: "text", value: "Catalog: " },
    { type: "link", label: "Courses", href: "/courses", external: false },
  ])
  assert.deepEqual(parseAssistantMessageLinks("[unsafe](https://evil.example)"), [
    { type: "text", value: "[unsafe](https://evil.example)" },
  ])
})
