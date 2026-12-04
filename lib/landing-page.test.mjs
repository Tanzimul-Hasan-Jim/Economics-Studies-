import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import test from "node:test"
import { defaultShowcaseItems, getDistinctShowcaseItems, getVisibleShowcaseItems, heroShowcaseSchema, showcaseCategories } from "./hero-showcase-data.ts"

test("legacy landing settings receive eight bilingual showcase defaults", () => {
  const legacy = heroShowcaseSchema.parse(undefined)
  assert.equal(legacy.items.length, 8)
  assert.deepEqual(new Set(legacy.items.map((item) => item.category)), new Set(showcaseCategories))
  for (const item of legacy.items) {
    assert.ok(item.title.en && item.title.bn && item.description.en && item.description.bn)
  }
})

test("default content supplies four distinct items to both panels", () => {
  const items = defaultShowcaseItems
  const left = getVisibleShowcaseItems(items, "left")
  const right = getVisibleShowcaseItems(items, "right")
  assert.equal(left.length, 4)
  assert.equal(right.length, 4)
  const pair = getDistinctShowcaseItems(left, right)
  assert.notEqual(pair.left[0].id, pair.right[0].id)
})

test("items assigned to both panels are split to avoid simultaneous duplicates", () => {
  const shared = defaultShowcaseItems.slice(0, 2).map((item) => ({ ...item, panel: "both" }))
  const pair = getDistinctShowcaseItems(shared, shared)
  assert.equal(pair.left.length, 1)
  assert.equal(pair.right.length, 1)
  assert.notEqual(pair.left[0].id, pair.right[0].id)
})

test("draft, disabled, and out-of-schedule items stay hidden", () => {
  const item = defaultShowcaseItems[0]
  const future = { ...item, id: "future", startsAt: "2099-01-01T00:00:00.000Z" }
  const disabled = { ...item, id: "disabled", enabled: false }
  const draft = { ...item, id: "draft", status: "draft" }
  assert.deepEqual(getVisibleShowcaseItems([future, disabled, draft], "left"), [])
})

test("hero showcase cards render no buttons or links", async () => {
  const source = await readFile(new URL("../components/hero-showcase.tsx", import.meta.url), "utf8")
  assert.doesNotMatch(source, /<button\b|<Link\b|<a\b/)
  assert.doesNotMatch(source, /actionLabel\[language\]/)
})
