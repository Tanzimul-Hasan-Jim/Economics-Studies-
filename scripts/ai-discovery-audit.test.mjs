import test from "node:test"
import assert from "node:assert/strict"
import { collectJsonLdEntities, findPublicKnowledgeSignals, inspectPageHtml, parseArgs, parseRobots, parseSitemap, runAudit } from "./ai-discovery-audit.mjs"
import { scoreAiVisibility } from "./ai-visibility-score.mjs"

const goodPage = (path, schema = []) => {
  const graph = schema.map((value) => typeof value === "string" ? { "@type": value, name: "BD Economics" } : value)
  return `<!doctype html><html><head>
<title>BD Economics — ${path === "/" ? "Economics Courses" : path}</title>
<meta name="description" content="Verified economics learning information from BD Economics.">
<link rel="canonical" href="https://bdeconomics.com${path}">
<meta property="og:site_name" content="BD Economics"><meta property="og:title" content="BD Economics">
<meta property="og:description" content="Public learning information."><meta property="og:image" content="https://bdeconomics.com/social-share.png">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": graph })}</script>
</head><body><main><h1>BD Economics</h1><a href="/books">Books</a></main></body></html>`
}

const identityEntities = [
  { "@type": "Organization", "@id": "https://bdeconomics.com/#organization", name: "BD Economics", url: "https://bdeconomics.com/", sameAs: ["https://www.youtube.com/@economicsstudies2046"] },
  { "@type": "WebSite", name: "BD Economics", url: "https://bdeconomics.com/", publisher: { "@id": "https://bdeconomics.com/#organization" } },
]

const robots = `User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /admin/\nDisallow: /dashboard/\nDisallow: /learn/\nUser-agent: Googlebot\nAllow: /\nUser-agent: Bingbot\nAllow: /\nUser-agent: OAI-SearchBot\nAllow: /\nUser-agent: PerplexityBot\nAllow: /\nUser-agent: Claude-SearchBot\nAllow: /\nSitemap: https://bdeconomics.com/sitemap.xml\n`
const sitemap = `<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://bdeconomics.com/</loc></url><url><loc>https://bdeconomics.com/about</loc></url></urlset>`
const llms = `# BD Economics\n[Catalog](https://bdeconomics.com/)\n[Sitemap](https://bdeconomics.com/sitemap.xml)\n`

test("page inspection extracts canonical metadata and JSON-LD types", () => {
  const page = inspectPageHtml(goodPage("/", identityEntities), "https://bdeconomics.com/")
  assert.equal(page.canonicalSameOrigin, true)
  assert.equal(page.openGraph.imageIsAbsoluteHttps, true)
  assert.deepEqual(page.structuredData, ["Organization", "WebSite"])
  assert.equal(page.h1Count, 1)
  assert.equal(page.legacyBrandInMetadata, false)
})

test("JSON-LD entity collector extracts identity, relationships and social URLs", () => {
  const entities = collectJsonLdEntities({ "@graph": identityEntities })
  assert.equal(entities.find((entity) => entity.types.includes("Organization")).name, "BD Economics")
  assert.equal(entities.find((entity) => entity.types.includes("WebSite")).publisherId, "https://bdeconomics.com/#organization")
  assert.deepEqual(entities.find((entity) => entity.types.includes("Organization")).sameAs, ["https://www.youtube.com/@economicsstudies2046"])
})

test("legacy publisher and official channel names are distinguished from stale site branding", () => {
  const publisherHtml = goodPage("/books/edition").replace("Public learning information.", "প্রকাশনায়: Economics Studies Publication")
  const oldSiteHtml = goodPage("/courses").replace("BD Economics — /courses", "Economics Studies Courses")
  const channelHtml = goodPage("/about").replace("Public learning information.", "Official YouTube channel: Economics Studies")
  assert.equal(inspectPageHtml(publisherHtml, "https://bdeconomics.com/books/edition").legacyBrandInMetadata, false)
  assert.equal(inspectPageHtml(channelHtml, "https://bdeconomics.com/about").legacyBrandInMetadata, false)
  assert.equal(inspectPageHtml(oldSiteHtml, "https://bdeconomics.com/courses").legacyBrandInMetadata, true)
})

test("sitemap parser rejects foreign origins and malformed URL sets", () => {
  const parsed = parseSitemap(`${sitemap}<url><loc>https://other.example/private</loc></url>`, "https://bdeconomics.com")
  assert.equal(parsed.isXml, true)
  assert.equal(parsed.urls.length, 3)
  assert.deepEqual(parsed.invalid, ["https://other.example/private"])
  assert.equal(parseSitemap("<html>no sitemap</html>", "https://bdeconomics.com").isXml, false)
})

test("public knowledge scan catches editorial placeholders without flagging ordinary lessons", () => {
  assert.deepEqual(findPublicKnowledgeSignals("<p>TODO: confirm instructor and price before publishing.</p>"), ["todo-marker", "publish-instruction"])
  assert.deepEqual(findPublicKnowledgeSignals("<p>Free demo lesson explains supply and demand.</p>"), [])
})

test("argument parser bounds extra production URL checks", () => {
  const options = parseArgs(["--check-sitemap", "--max-sitemap-urls", "900", "--max-links", "18", "--delay-ms", "500"])
  assert.equal(options.checkSitemap, true)
  assert.equal(options.maxSitemapUrls, 100)
  assert.equal(options.maxLinks, 18)
  assert.throws(() => parseArgs(["--delay-ms", "-1"]), /non-negative integer/)
})

test("robots audit distinguishes Disallow directives from Allow directives", () => {
  const parsed = parseRobots("User-agent: *\nAllow: /api/\nDisallow: /admin/")
  assert.equal(parsed.disallows.some((rule) => rule.includes("/api/")), false)
  assert.equal(parsed.disallows.some((rule) => rule.includes("/admin/")), true)
})

test("default technical audit is read-only and uses a bounded eight GET requests", async () => {
  const bodies = new Map([
    ["/robots.txt", robots],
    ["/sitemap.xml", sitemap],
    ["/llms.txt", llms],
    ["/", goodPage("/", [identityEntities[0], { ...identityEntities[0], "@type": "EducationalOrganization" }, identityEntities[1]])],
    ["/about", goodPage("/about", ["AboutPage"])],
    ["/courses", goodPage("/courses", ["CollectionPage"])],
    ["/books", goodPage("/books", ["CollectionPage"])],
    ["/assistant", goodPage("/assistant", ["WebPage"])],
  ])
  const requests = []
  const report = await runAudit({ fetcher: async (input, init) => {
    const url = new URL(input)
    requests.push({ path: url.pathname, method: init.method })
    return new Response(bodies.get(url.pathname) ?? "not found", { status: bodies.has(url.pathname) ? 200 : 404 })
  } })
  assert.equal(requests.length, 8)
  assert.ok(requests.every((request) => request.method === "GET"))
  assert.equal(report.counts.checksFailed, 0)
  assert.equal(report.counts.pagesChecked, 5)
  assert.equal(report.checks.find((check) => check.id === "sampled-sitemap-urls").status, "not-run")
  assert.equal(report.checks.find((check) => check.id === "sampled-internal-links").status, "not-run")
})

test("sitemap content checks reject a same-origin but wrong canonical path", async () => {
  const wrongCanonical = goodPage("/about").replace('href="https://bdeconomics.com/about"', 'href="https://bdeconomics.com/"')
  const bodies = new Map([
    ["/robots.txt", robots],
    ["/sitemap.xml", sitemap],
    ["/llms.txt", llms],
    ["/", goodPage("/", ["Organization"])],
    ["/about", wrongCanonical],
    ["/courses", goodPage("/courses")],
    ["/books", goodPage("/books")],
    ["/assistant", goodPage("/assistant")],
  ])
  const report = await runAudit({ checkSitemap: true, maxSitemapUrls: 2, delayMs: 0, fetcher: async (input) => {
    const url = new URL(input)
    return new Response(bodies.get(url.pathname) ?? "not found", { status: bodies.has(url.pathname) ? 200 : 404, headers: { "content-type": "text/html" } })
  } })
  assert.equal(report.checks.find((check) => check.id === "sampled-sitemap-urls").status, "fail")
})

test("sitemap detail checks require the matching Course, Book, or Person schema", async () => {
  const detailSitemap = `<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://bdeconomics.com/courses/course-1</loc></url><url><loc>https://bdeconomics.com/books/book-1</loc></url><url><loc>https://bdeconomics.com/instructors/teacher-1</loc></url></urlset>`
  const bodies = new Map([
    ["/robots.txt", robots], ["/sitemap.xml", detailSitemap], ["/llms.txt", llms],
    ["/", goodPage("/", identityEntities)], ["/about", goodPage("/about")],
    ["/courses", goodPage("/courses")], ["/books", goodPage("/books")], ["/assistant", goodPage("/assistant")],
    ["/courses/course-1", goodPage("/courses/course-1", ["Course"])],
    ["/books/book-1", goodPage("/books/book-1", ["Book"])],
    ["/instructors/teacher-1", goodPage("/instructors/teacher-1", ["Person", "ProfilePage"])],
  ])
  const report = await runAudit({ checkSitemap: true, maxSitemapUrls: 3, delayMs: 0, fetcher: async (input) => {
    const url = new URL(input)
    return new Response(bodies.get(url.pathname) ?? "not found", { status: bodies.has(url.pathname) ? 200 : 404, headers: { "content-type": "text/html" } })
  } })
  const result = report.checks.find((check) => check.id === "sampled-sitemap-urls")
  assert.equal(result.status, "pass")
  assert.deepEqual(result.details, [])
})

test("sitemap detail check fails when an indexable course has no Course schema", async () => {
  const detailSitemap = `<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://bdeconomics.com/courses/course-1</loc></url></urlset>`
  const bodies = new Map([
    ["/robots.txt", robots], ["/sitemap.xml", detailSitemap], ["/llms.txt", llms],
    ["/", goodPage("/", identityEntities)], ["/about", goodPage("/about")],
    ["/courses", goodPage("/courses")], ["/books", goodPage("/books")], ["/assistant", goodPage("/assistant")],
    ["/courses/course-1", goodPage("/courses/course-1", ["WebPage"])],
  ])
  const report = await runAudit({ checkSitemap: true, maxSitemapUrls: 1, delayMs: 0, fetcher: async (input) => {
    const url = new URL(input)
    return new Response(bodies.get(url.pathname) ?? "not found", { status: bodies.has(url.pathname) ? 200 : 404, headers: { "content-type": "text/html" } })
  } })
  const result = report.checks.find((check) => check.id === "sampled-sitemap-urls")
  assert.equal(result.status, "fail")
  assert.equal(result.details[0].requiredEntity, "Course")
  assert.equal(result.details[0].entityTypeOk, false)
})

test("organization audit rejects incorrect brand and publisher relationships", async () => {
  const wrong = [
    { ...identityEntities[0], name: "Economics Studies", sameAs: ["https://example.com/fake"] },
    { ...identityEntities[1], publisher: { "@id": "https://bdeconomics.com/#wrong" } },
  ]
  const bodies = new Map([
    ["/robots.txt", robots], ["/sitemap.xml", sitemap], ["/llms.txt", llms],
    ["/", goodPage("/", wrong)], ["/about", goodPage("/about")], ["/courses", goodPage("/courses")],
    ["/books", goodPage("/books")], ["/assistant", goodPage("/assistant")],
  ])
  const report = await runAudit({ fetcher: async (input) => {
    const url = new URL(input)
    return new Response(bodies.get(url.pathname) ?? "not found", { status: bodies.has(url.pathname) ? 200 : 404 })
  } })
  assert.equal(report.checks.find((check) => check.id === "organization-brand-identity").status, "fail")
  assert.equal(report.checks.find((check) => check.id === "website-publisher-relationship").status, "fail")
  assert.equal(report.checks.find((check) => check.id === "organization-sameas-hosts").status, "fail")
})

test("organization canonical identity rejects query-bearing root URLs", async () => {
  const rootEntities = [
    { ...identityEntities[0], url: "https://bdeconomics.com/?preview=1" },
    identityEntities[1],
  ]
  const bodies = new Map([
    ["/robots.txt", robots], ["/sitemap.xml", sitemap], ["/llms.txt", llms],
    ["/", goodPage("/", rootEntities)], ["/about", goodPage("/about")], ["/courses", goodPage("/courses")],
    ["/books", goodPage("/books")], ["/assistant", goodPage("/assistant")],
  ])
  const report = await runAudit({ fetcher: async (input) => {
    const url = new URL(input)
    return new Response(bodies.get(url.pathname) ?? "not found", { status: bodies.has(url.pathname) ? 200 : 404 })
  } })
  assert.equal(report.checks.find((check) => check.id === "organization-brand-identity").status, "fail")
})

test("AI visibility scorer validates manual results and reports measurable dimensions", () => {
  const report = scoreAiVisibility({ results: [
    { provider: "ChatGPT Search", queryId: "brand-en", locale: "en", brandRecognized: true, recommended: true, factualAccuracy: 4, citations: ["https://bdeconomics.com/"], competitorMentions: ["example"], unsupportedClaims: [] },
    { provider: "Gemini", queryId: "hsc-bn", locale: "bn", brandRecognized: false, recommended: false, factualAccuracy: 2, citations: ["https://other.example/"], competitorMentions: [], unsupportedClaims: ["claim"] },
  ] })
  assert.equal(report.dimensions.brandRecognitionRate, 0.5)
  assert.equal(report.dimensions.officialCitationRate, 0.5)
  assert.equal(report.dimensions.factualAccuracyMeanOutOf4, 3)
  assert.equal(report.dimensions.unsupportedClaimCaseRate, 0.5)
  assert.throws(() => scoreAiVisibility({ results: [{ provider: "x" }] }), /queryId/)
})
