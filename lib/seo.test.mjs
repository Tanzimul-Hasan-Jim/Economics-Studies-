import test from "node:test"
import assert from "node:assert/strict"

const { serializeJsonLd, absolutePublicUrl, breadcrumbJsonLd } = await import("./seo.ts")

test("JSON-LD serialization escapes script-breaking and HTML-sensitive characters", () => {
  const input = { name: "</script><script>alert(1)</script> & safe", line: "\u2028" }
  const output = serializeJsonLd(input)
  assert.equal(output.includes("</script>"), false)
  assert.deepEqual(JSON.parse(output), input)
})

test("SEO image URLs resolve on the canonical HTTPS origin and reject unsafe schemes", () => {
  assert.equal(absolutePublicUrl("/media/cover.jpg", "https://bdeconomics.com"), "https://bdeconomics.com/media/cover.jpg")
  assert.equal(absolutePublicUrl("javascript:alert(1)", "https://bdeconomics.com"), undefined)
  assert.equal(absolutePublicUrl("https://user:pass@example.test/image.png", "https://bdeconomics.com"), undefined)
})

test("breadcrumb structured data uses stable absolute canonical URLs", () => {
  const schema = breadcrumbJsonLd("https://bdeconomics.com", [{ name: "Courses", path: "/courses" }, { name: "Microeconomics", path: "/courses/microeconomics" }])
  assert.equal(schema.itemListElement[1].item, "https://bdeconomics.com/courses/microeconomics")
  assert.deepEqual(schema.itemListElement.map((item) => item.position), [1, 2])
})
