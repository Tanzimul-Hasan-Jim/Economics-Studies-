import assert from "node:assert/strict"
import { readFile, stat } from "node:fs/promises"
import { access } from "node:fs/promises"
import test from "node:test"
import { defaultShowcaseItems, getDistinctShowcaseItems, getVisibleShowcaseItems, heroShowcaseReadSchema, heroShowcaseSchema, normalizeHeroShowcaseForRead, showcaseCategories } from "./hero-showcase-data.ts"
import { normalizeLandingPageCommunityFields } from "./landing-page-community-normalization.ts"

test("legacy landing settings receive eight bilingual showcase defaults", () => {
  const legacy = heroShowcaseSchema.parse(undefined)
  assert.equal(legacy.items.length, 8)
  assert.equal(legacy.leftAutoRotate, true)
  assert.equal(legacy.rightAutoRotate, true)
  assert.deepEqual(new Set(legacy.items.map((item) => item.category)), new Set(showcaseCategories))
  for (const item of legacy.items) {
    if (item.type === "text") assert.ok(item.title.en && item.title.bn && item.description.en && item.description.bn)
    else assert.ok(item.imageUrl)
  }
})

test("Hero Showcase read normalization handles missing, null, empty, and partial legacy settings", () => {
  for (const input of [undefined, null, {}]) {
    const normalized = heroShowcaseReadSchema.parse(input)
    assert.equal(normalized.items.length, 8)
    assert.equal(normalized.leftIntervalSeconds, 8)
  }

  const nullItems = normalizeHeroShowcaseForRead({ items: null })
  assert.equal(nullItems.items.length, 8)

  const empty = heroShowcaseReadSchema.parse({ items: [] })
  assert.deepEqual(empty.items, [])

  const partial = heroShowcaseReadSchema.parse({
    leftIntervalSeconds: null,
    rightAutoRotate: null,
    items: [{ id: "legacy-partial-showcase-item", imageUrl: "javascript:missing", title: null }],
  })
  assert.equal(partial.items.length, 1)
  assert.equal(partial.items[0].id, "legacy-partial-showcase-item")
  assert.equal(partial.items[0].enabled, false)
  assert.equal(partial.items[0].status, "draft")
  assert.equal(partial.items[0].imageUrl, "")
  assert.equal(partial.leftIntervalSeconds, 8)
  assert.equal(partial.rightAutoRotate, true)
})

test("Hero Showcase write validation remains strict after tolerant legacy reads", () => {
  const parsed = heroShowcaseSchema.safeParse({ items: [] })
  assert.equal(parsed.success, false)
})

test("legacy cached landing settings normalize missing community fields with non-indexable demos", () => {
  const normalized = normalizeLandingPageCommunityFields({ youtubeCommunity: { enabled: true } })

  assert.equal(normalized.youtubeCommunity.enabled, true)
  assert.ok(Array.isArray(normalized.youtubeCommunity.channels))
  assert.equal(normalized.youtubeCommunity.channels.length, 1)
  assert.equal(normalized.instructors.length, 1)
  assert.equal(normalized.instructors[0].demo, true)
  assert.equal(normalized.facebookCommunity.filter((entry) => entry.type === "PAGE").length, 2)
  assert.equal(normalized.facebookCommunity.filter((entry) => entry.type === "GROUP").length, 3)
  assert.ok(normalized.facebookCommunity.every((entry) => entry.demo && !entry.officiallyVerified))
  assert.equal(normalized.instructorsEnabled, true)
  assert.equal(normalized.facebookCommunityEnabled, true)
})

test("default content supplies four distinct items to both panels", async () => {
  const items = defaultShowcaseItems
  const left = getVisibleShowcaseItems(items, "left")
  const right = getVisibleShowcaseItems(items, "right")
  assert.equal(left.length, 4)
  assert.equal(right.length, 4)
  assert.deepEqual(left.map((item) => item.type), ["text", "image", "text", "image"])
  assert.deepEqual(right.map((item) => item.type), ["image", "text", "image", "text"])
  const imageSlides = items.filter((item) => item.type === "image")
  assert.equal(imageSlides.length, 4)
  for (const slide of imageSlides) {
    const asset = new URL(`../public${slide.imageUrl}`, import.meta.url)
    await access(asset)
    assert.ok((await stat(asset)).size > 10_000, `showcase photo is unexpectedly small: ${slide.imageUrl}`)
  }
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
  assert.doesNotMatch(source, /<button\b|<Link\b|<a\b|aria-label=|pagination|padStart\(/i)
  assert.doesNotMatch(source, /actionLabel\[language\]/)
  const imageBranch = source.match(/if \(item\.type === "image"\) \{([\s\S]*?)\n  \}/)?.[1]
  assert.ok(imageBranch)
  assert.match(imageBranch, /<Image[^>]+alt=""/)
  assert.doesNotMatch(imageBranch, /<span|<h[1-6]|<p|\{item\.(title|description)|categoryLabels/)
})

test("admin dashboard exposes the hero showcase editor", async () => {
  const source = await readFile(new URL("../components/admin-dashboard.tsx", import.meta.url), "utf8")
  assert.match(source, /LandingPageEditor/)
  assert.match(source, /id: "showcase"[^\n]+admin\.tab\.showcase/)
  assert.match(source, /tab === "showcase" \? <AdminModuleErrorBoundary key=\{tab\}>\s*<LandingPageEditor courses=\{data\.courses\} enrollments=\{data\.enrollments\}/)
})

test("Hero Showcase render uses normalized settings and the Admin Panel isolates the editor module", async () => {
  const showcase = await readFile(new URL("../components/hero-showcase.tsx", import.meta.url), "utf8")
  const dashboard = await readFile(new URL("../components/admin-dashboard.tsx", import.meta.url), "utf8")
  assert.match(showcase, /normalizeHeroShowcaseForRead\(showcase\)/)
  assert.match(dashboard, /<AdminModuleErrorBoundary key=\{tab\}>\s*<LandingPageEditor/)
})
