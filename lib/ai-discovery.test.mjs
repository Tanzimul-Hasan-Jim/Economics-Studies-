import test from "node:test"
import assert from "node:assert/strict"

const { buildCrawlerRules, buildLlmsIndex } = await import("./crawler-access.ts")

function findRule(rules, agent) {
  return rules.find((rule) => rule.userAgent === agent || Array.isArray(rule.userAgent) && rule.userAgent.includes(agent))
}

test("production robots allows search crawlers while keeping APIs and private areas restricted", () => {
  const rules = buildCrawlerRules(false)
  for (const agent of ["Googlebot", "Bingbot", "OAI-SearchBot", "PerplexityBot", "Claude-SearchBot"]) {
    const rule = findRule(rules, agent)
    assert.ok(rule, `${agent} has an explicit rule`)
    assert.ok(rule.allow.includes("/"), `${agent} can fetch public pages`)
    assert.ok(rule.disallow.includes("/api/"), `${agent} cannot crawl API endpoints`)
    assert.ok(rule.disallow.includes("/dashboard/"), `${agent} cannot crawl private dashboards`)
  }
  for (const agent of ["GPTBot", "ClaudeBot"]) assert.equal(findRule(rules, agent).disallow, "/")
  const googleExtended = findRule(rules, "Google-Extended")
  assert.ok(googleExtended.allow.includes("/"))
  assert.ok(googleExtended.disallow.includes("/api/"))
})

test("preview robots blocks crawling and llms.txt is a static public-source index", async () => {
  assert.deepEqual(buildCrawlerRules(true), [{ userAgent: "*", disallow: "/" }])

  const body = buildLlmsIndex("https://bdeconomics.com")
  assert.match(body, /BD Economics/)
  assert.match(body, /https:\/\/bdeconomics\.com\//)
  assert.match(body, /sitemap\.xml/)
  assert.match(body, /live published catalog/)
  assert.match(body, /student records, and unpublished content are not public sources/i)
  assert.doesNotMatch(body, /synthetic|placeholder|fake courses/i)
})
