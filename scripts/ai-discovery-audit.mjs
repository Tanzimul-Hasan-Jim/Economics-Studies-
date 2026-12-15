#!/usr/bin/env node

import { resolve } from "node:path"
import { fileURLToPath } from "node:url"

/**
 * Read-only technical discovery audit for BD Economics.
 * Uses Node's built-in fetch only. It never calls AI/search-provider APIs,
 * reads credentials, submits forms, or writes to the target site.
 */

export const DEFAULT_SITE = "https://bdeconomics.com"
export const CORE_PATHS = ["/", "/about", "/courses", "/books", "/assistant"]
const USER_AGENT = "BD-Economics-Discovery-Audit/1.0 (+https://bdeconomics.com/)"
const REQUEST_TIMEOUT_MS = 12_000

function decodeHtml(value) {
  return String(value ?? "")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&#x27;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
}

function getAttribute(tag, name) {
  const match = tag.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"))
  return decodeHtml(match?.[1] ?? match?.[2] ?? match?.[3] ?? "")
}

function collectMeta(html) {
  const values = new Map()
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const key = getAttribute(tag, "name") || getAttribute(tag, "property")
    if (key) values.set(key.toLowerCase(), getAttribute(tag, "content"))
  }
  return values
}

function walkJsonLd(value, types = []) {
  if (!value || typeof value !== "object") return types
  if (typeof value["@type"] === "string") types.push(value["@type"])
  else if (Array.isArray(value["@type"])) types.push(...value["@type"].filter((type) => typeof type === "string"))
  for (const child of Object.values(value)) {
    if (Array.isArray(child)) child.forEach((item) => walkJsonLd(item, types))
    else if (child && typeof child === "object") walkJsonLd(child, types)
  }
  return types
}

export function collectJsonLdEntities(value, entities = []) {
  if (Array.isArray(value)) {
    value.forEach((child) => collectJsonLdEntities(child, entities))
    return entities
  }
  if (!value || typeof value !== "object") return entities
  const rawTypes = typeof value["@type"] === "string" ? [value["@type"]] : value["@type"]
  if (Array.isArray(rawTypes) && rawTypes.some((type) => typeof type === "string")) {
    const entity = {
      types: rawTypes.filter((type) => typeof type === "string"),
      id: typeof value["@id"] === "string" ? value["@id"] : "",
      name: typeof value.name === "string" ? value.name : "",
      url: typeof value.url === "string" ? value.url : "",
      sameAs: Array.isArray(value.sameAs) ? value.sameAs.filter((link) => typeof link === "string") : [],
      publisherId: typeof value.publisher?.["@id"] === "string" ? value.publisher["@id"] : "",
    }
    entities.push(entity)
  }
  for (const child of Object.values(value)) collectJsonLdEntities(child, entities)
  return entities
}

function isOfficialSocialUrl(value) {
  try {
    const url = new URL(value)
    const officialHost = ["youtube.com", "youtu.be", "facebook.com"].some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`))
    return url.protocol === "https:" && officialHost && !url.username && !url.password
  } catch { return false }
}

function hasUnexplainedLegacyBrand(title, description) {
  const remaining = `${title} ${description}`
    .replace(/\bEconomics\s+Studies\s+Publication\b/gi, "")
    .replace(/\bEconomics\s+Studies\s+(?:official\s+)?YouTube\s+channel\b/gi, "")
    .replace(/\bofficial\s+YouTube\s+channel\s*[:—-]?\s*Economics\s+Studies\b/gi, "")
  return /\bEconomics\s+Studies\b/i.test(remaining)
}

export function findPublicKnowledgeSignals(html) {
  const visible = decodeHtml(String(html)
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim()
  const rules = [
    ["lorem-ipsum", /\blorem ipsum\b/i],
    ["todo-marker", /\b(?:TODO|FIXME)\b/i],
    ["placeholder-copy", /\bplaceholder\b/i],
    ["publish-instruction", /confirm\s+(?:the\s+)?(?:instructor|teacher|price|batch)\b.{0,120}\bbefore\s+publish(?:ing)?\b/i],
    ["editorial-insert-instruction", /\binsert\s+(?:a|your)\s+(?:name|price|instructor|description)\s+here\b/i],
  ]
  return rules.filter(([, pattern]) => pattern.test(visible)).map(([id]) => id)
}

export function inspectPageHtml(html, pageUrl) {
  const meta = collectMeta(html)
  const title = decodeHtml(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/<[^>]+>/g, "").trim() ?? "")
  const h1Count = (html.match(/<h1\b/gi) ?? []).length
  const canonicalTag = html.match(/<link\b(?=[^>]*\brel\s*=\s*["']?canonical\b)[^>]*>/i)?.[0]
  const canonical = canonicalTag ? getAttribute(canonicalTag, "href") : ""
  const structuredData = []
  const structuredEntities = []
  const invalidStructuredData = []
  const jsonLdPattern = /<script\b[^>]*\btype\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
  for (const match of html.matchAll(jsonLdPattern)) {
    try {
      const parsed = JSON.parse(match[1])
      structuredData.push(...walkJsonLd(parsed))
      structuredEntities.push(...collectJsonLdEntities(parsed))
    } catch {
      invalidStructuredData.push("Invalid JSON-LD block")
    }
  }
  const page = new URL(pageUrl)
  const ogImage = meta.get("og:image") ?? ""
  let ogImageValid = false
  try {
    const imageUrl = new URL(ogImage)
    ogImageValid = imageUrl.protocol === "https:" && Boolean(imageUrl.hostname)
  } catch {}

  let canonicalSameOrigin = false
  try { canonicalSameOrigin = Boolean(canonical) && new URL(canonical, page).origin === page.origin } catch {}
  return {
    url: page.href,
    title,
    description: meta.get("description") ?? "",
    canonical,
    canonicalSameOrigin,
    h1Count,
    robots: meta.get("robots") ?? "",
    openGraph: {
      siteName: meta.get("og:site_name") ?? "",
      title: meta.get("og:title") ?? "",
      description: meta.get("og:description") ?? "",
      image: ogImage,
      imageIsAbsoluteHttps: ogImageValid,
    },
    twitterCard: meta.get("twitter:card") ?? "",
    structuredData,
    structuredEntities,
    invalidStructuredData,
    legacyBrandInMetadata: hasUnexplainedLegacyBrand(title, meta.get("description") ?? ""),
    publicKnowledgeSignals: findPublicKnowledgeSignals(html),
    internalLinks: [...html.matchAll(/<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)]
      .map((match) => decodeHtml(match[1] ?? match[2] ?? match[3] ?? "")),
  }
}

export function parseSitemap(xml, siteUrl) {
  const origin = new URL(siteUrl).origin
  const urls = [...xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/gi)].map((match) => decodeHtml(match[1].trim()))
  const invalid = []
  for (const value of urls) {
    try {
      const url = new URL(value)
      if (url.protocol !== "https:" || url.origin !== origin || url.username || url.password || url.hash) invalid.push(value)
    } catch {
      invalid.push(value)
    }
  }
  return {
    isXml: /^\s*(?:<\?xml[^>]*>\s*)?<urlset\b/i.test(xml),
    urls,
    invalid,
  }
}

export function parseRobots(text) {
  const lines = text.split(/\r?\n/).map((line) => line.trim())
  const agents = lines.filter((line) => /^user-agent\s*:/i.test(line)).map((line) => line.split(":").slice(1).join(":").trim().toLowerCase())
  const directives = lines.filter((line) => /^(disallow|allow)\s*:/i.test(line)).map((line) => line.toLowerCase())
  const disallows = lines.filter((line) => /^disallow\s*:/i.test(line)).map((line) => line.toLowerCase())
  return { agents, directives, disallows, text }
}

function samePublicPath(left, right) {
  try {
    const a = new URL(left)
    const b = new URL(right)
    const cleanPath = (value) => value.length > 1 ? value.replace(/\/+$/, "") : value
    return a.origin === b.origin && cleanPath(a.pathname) === cleanPath(b.pathname) && !a.search && !a.hash && !b.search && !b.hash
  } catch { return false }
}

function issue(id, severity, ok, message, details = undefined) {
  return { id, severity, status: ok ? "pass" : "fail", message, ...(details === undefined ? {} : { details }) }
}

async function readUrl(url, fetcher, method = "GET") {
  const response = await fetcher(url, {
    method,
    redirect: "follow",
    headers: { "user-agent": USER_AGENT, accept: "text/html,application/xml,text/plain,*/*;q=0.5" },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  })
  let text = ""
  if (method === "GET") text = await response.text()
  else if (response.body) await response.body.cancel().catch(() => {})
  return { response, text }
}

function isPrivatePath(path) {
  return /^\/(?:api|admin|dashboard|profile|learn|quizzes|certificates|live-updates)(?:\/|$)/i.test(path)
}

async function checkUrl(url, fetcher) {
  let { response } = await readUrl(url, fetcher, "HEAD")
  if ([403, 405, 501].includes(response.status)) ({ response } = await readUrl(url, fetcher, "GET"))
  return { url: response.url || url, status: response.status, ok: response.status >= 200 && response.status < 400 }
}

export async function runAudit({
  site = DEFAULT_SITE,
  checkLinks = false,
  checkSitemap = false,
  maxSitemapUrls = 40,
  maxLinks = 25,
  delayMs = 300,
  fetcher = fetch,
} = {}) {
  const base = new URL(site)
  if (!/^https?:$/.test(base.protocol) || base.username || base.password || base.search || base.hash) {
    throw new Error("--site must be a clean HTTP(S) origin without credentials, query, or fragment.")
  }
  base.pathname = "/"
  const origin = base.origin
  const checks = []
  const pages = []
  const warnings = []

  async function fetchText(path) {
    try {
      const { response, text } = await readUrl(new URL(path, origin).href, fetcher)
      return { status: response.status, url: response.url || new URL(path, origin).href, text, headers: response.headers }
    } catch (error) {
      return { status: 0, url: new URL(path, origin).href, text: "", error: error instanceof Error ? error.message : String(error) }
    }
  }

  const [robots, sitemap, llms] = await Promise.all([fetchText("/robots.txt"), fetchText("/sitemap.xml"), fetchText("/llms.txt")])
  checks.push(issue("robots-http", "high", robots.status === 200, `robots.txt returned HTTP ${robots.status || "network error"}`, robots.error))
  checks.push(issue("sitemap-http", "high", sitemap.status === 200, `sitemap.xml returned HTTP ${sitemap.status || "network error"}`, sitemap.error))
  checks.push(issue("llms-http", "medium", llms.status === 200, `llms.txt returned HTTP ${llms.status || "network error"}`, llms.error))

  const robotsParsed = parseRobots(robots.text)
  const expectedSearchBots = ["googlebot", "bingbot", "oai-searchbot", "perplexitybot", "claude-searchbot"]
  const missingBots = expectedSearchBots.filter((bot) => !robotsParsed.agents.some((agent) => agent === bot || agent.split(/\s+/).includes(bot)))
  const hasPrivateDisallows = ["/api/", "/admin/", "/dashboard/", "/learn/"].every((path) => robotsParsed.disallows.some((line) => {
    const rule = line.match(/^disallow\s*:\s*(.*)$/i)?.[1]?.trim()
    return rule === path || rule === path.slice(0, -1) || rule?.startsWith(path)
  }))
  const hasCorrectSitemapReference = robots.text.split(/\r?\n/).some((line) => {
    const match = line.match(/^sitemap\s*:\s*(\S+)/i)
    if (!match) return false
    try { return new URL(match[1]).origin === origin && new URL(match[1]).pathname === "/sitemap.xml" } catch { return false }
  })
  checks.push(issue("search-crawler-rules", "high", robots.status === 200 && missingBots.length === 0, missingBots.length ? `Missing explicit search crawler groups: ${missingBots.join(", ")}` : "Search crawler groups are explicitly present"))
  checks.push(issue("private-crawl-boundaries", "high", hasPrivateDisallows, hasPrivateDisallows ? "robots.txt disallows private/API areas" : "One or more private/API crawl disallows are missing"))
  checks.push(issue("robots-sitemap-reference", "high", hasCorrectSitemapReference, hasCorrectSitemapReference ? "robots.txt references the canonical sitemap" : "robots.txt does not reference the canonical sitemap origin"))

  const sitemapData = parseSitemap(sitemap.text, origin)
  checks.push(issue("sitemap-xml-and-origin", "high", sitemap.status === 200 && sitemapData.isXml && sitemapData.urls.length > 0 && sitemapData.invalid.length === 0,
    `Sitemap has ${sitemapData.urls.length} URL(s); ${sitemapData.invalid.length} invalid or non-canonical`, sitemapData.invalid.slice(0, 10)))
  const rootInSitemap = sitemapData.urls.some((value) => {
    try { const u = new URL(value); return u.origin === origin && u.pathname === "/" } catch { return false }
  })
  checks.push(issue("canonical-root-discovery", "high", rootInSitemap, rootInSitemap ? "Canonical root is included in sitemap" : "Canonical root is not included in sitemap"))

  const llmsLinks = [...llms.text.matchAll(/\[[^\]]+\]\((https?:\/\/[^)]+)\)/g)].map((match) => match[1])
  const llmsHasBrand = /\bBD Economics\b/.test(llms.text)
  const llmsHasSitemap = llmsLinks.some((link) => { try { const u = new URL(link); return u.origin === origin && u.pathname === "/sitemap.xml" } catch { return false } })
  const llmsNonCanonical = llmsLinks.filter((link) => { try { return new URL(link).origin !== origin } catch { return true } })
  checks.push(issue("llms-public-knowledge-index", "medium", llms.status === 200 && llmsHasBrand && llmsHasSitemap && llmsNonCanonical.length === 0,
    llmsHasBrand && llmsHasSitemap ? "llms.txt names BD Economics and links to its canonical live sitemap" : "llms.txt is missing brand identity or canonical sitemap references", llmsNonCanonical.slice(0, 10)))

  for (const path of CORE_PATHS) {
    const result = await fetchText(path)
    if (result.status !== 200) {
      const detail = { path, status: result.status, error: result.error }
      pages.push({ ...detail, ok: false })
      checks.push(issue(`page-${path === "/" ? "root" : path.slice(1)}-http`, "high", false, `${path} returned HTTP ${result.status || "network error"}`, result.error))
      continue
    }
    const page = inspectPageHtml(result.text, result.url)
    const pageOk = Boolean(page.title && page.description && page.canonical && page.canonicalSameOrigin && page.h1Count > 0 && !/\bnoindex\b/i.test(page.robots) && page.invalidStructuredData.length === 0)
    pages.push({ path, status: result.status, finalUrl: result.url, ...page, ok: pageOk })
    const metaOk = Boolean(page.title && page.description && page.canonical && page.canonicalSameOrigin && page.h1Count > 0 && !/\bnoindex\b/i.test(page.robots))
    checks.push(issue(`metadata-${path === "/" ? "root" : path.slice(1)}`, "high", metaOk, metaOk ? `${path} has title, description, same-origin canonical, H1, and is indexable` : `${path} is missing required metadata, H1, canonical, or is marked noindex`))
    if (page.invalidStructuredData.length) checks.push(issue(`jsonld-${path.slice(1) || "root"}`, "medium", false, `${path} contains invalid JSON-LD`))
    if (!page.openGraph.title || !page.openGraph.description || !page.openGraph.imageIsAbsoluteHttps || !page.twitterCard) {
      warnings.push({ id: `social-meta-${path === "/" ? "root" : path.slice(1)}`, message: `${path} is missing one or more Open Graph/Twitter fields or an absolute HTTPS image.` })
    }
    if (page.legacyBrandInMetadata) {
      warnings.push({ id: `legacy-brand-${path === "/" ? "root" : path.slice(1)}`, message: `${path} metadata contains “Economics Studies”; confirm this is a verified historical/channel reference.` })
    }
  }

  const rootPage = pages.find((page) => page.path === "/")
  const entityTypes = rootPage?.structuredData ?? []
  const hasOrganization = entityTypes.some((type) => ["Organization", "EducationalOrganization"].includes(type))
  checks.push(issue("organization-entity-schema", "medium", hasOrganization, hasOrganization ? "Homepage includes Organization/EducationalOrganization JSON-LD" : "Homepage Organization/EducationalOrganization JSON-LD was not detected", entityTypes))
  const organization = rootPage?.structuredEntities?.find((entity) => entity.types.some((type) => ["Organization", "EducationalOrganization"].includes(type)))
  const website = rootPage?.structuredEntities?.find((entity) => entity.types.includes("WebSite"))
  const isCanonicalRoot = (value) => {
    try {
      const url = new URL(value)
      return url.origin === origin && (url.pathname === "/" || url.pathname === "") && !url.search && !url.hash && !url.username && !url.password
    } catch { return false }
  }
  const identityValid = organization?.name === "BD Economics" && isCanonicalRoot(organization.url)
  checks.push(issue("organization-brand-identity", "high", identityValid, identityValid ? "Organization JSON-LD names BD Economics at the canonical root" : "Organization JSON-LD is missing the expected BD Economics name or canonical root URL"))
  const websitePublisherValid = website?.name === "BD Economics" && isCanonicalRoot(website.url) && Boolean(organization?.id) && website.publisherId === organization.id
  checks.push(issue("website-publisher-relationship", "medium", websitePublisherValid, websitePublisherValid ? "WebSite publisher points to the matching Organization @id" : "WebSite name, URL, or publisher @id does not match the Organization entity"))
  const sameAsLinks = organization?.sameAs ?? []
  const unverifiedHosts = sameAsLinks.filter((link) => !isOfficialSocialUrl(link))
  checks.push(issue("organization-sameas-hosts", "medium", unverifiedHosts.length === 0,
    unverifiedHosts.length ? "Organization sameAs contains a URL outside the approved HTTPS social hosts" : sameAsLinks.length ? `Organization sameAs uses ${sameAsLinks.length} HTTPS YouTube/Facebook link(s); ownership still needs administrator confirmation` : "No sameAs profile links are published; add none until official account ownership is verified",
    unverifiedHosts))

  const sampleLinks = new Set()
  for (const page of pages) {
    for (const raw of page.internalLinks ?? []) {
      if (!raw || raw.startsWith("#") || /^(mailto:|tel:|javascript:|data:)/i.test(raw)) continue
      try {
        const url = new URL(raw, page.finalUrl)
        if (url.origin !== origin || isPrivatePath(url.pathname)) continue
        url.hash = ""
        url.search = ""
        if (url.pathname !== "/" && /\/$/.test(url.pathname)) url.pathname = url.pathname.replace(/\/+$/, "")
        sampleLinks.add(url.href)
      } catch {}
    }
  }
  if (checkLinks) {
    const selected = [...sampleLinks].slice(0, Math.max(0, Math.min(maxLinks, 100)))
    const results = []
    for (const [index, url] of selected.entries()) {
      if (index && delayMs > 0) await new Promise((resolve) => setTimeout(resolve, delayMs))
      results.push(await checkUrl(url, fetcher).catch((error) => ({ url, status: 0, ok: false, error: String(error) })))
    }
    const broken = results.filter((result) => !result.ok)
    checks.push(issue("sampled-internal-links", "medium", broken.length === 0, `Checked ${results.length} same-origin public links; ${broken.length} failed`, broken.slice(0, 10)))
  } else {
    checks.push({ id: "sampled-internal-links", severity: "medium", status: "not-run", message: `Use --check-links to check up to ${maxLinks} same-origin public links; no extra link requests were made.` })
  }

  if (checkSitemap) {
    const selected = sitemapData.urls.slice(0, Math.max(0, Math.min(maxSitemapUrls, 100)))
    const results = []
    for (const [index, url] of selected.entries()) {
      if (index && delayMs > 0) await new Promise((resolve) => setTimeout(resolve, delayMs))
      try {
        const { response, text } = await readUrl(url, fetcher)
        const htmlPage = /text\/html/i.test(response.headers?.get?.("content-type") ?? "") || /<html\b/i.test(text.slice(0, 2000))
        const page = response.status === 200 && htmlPage ? inspectPageHtml(text, response.url || url) : null
        const path = new URL(url).pathname
        const requiredEntity = /^\/courses\/[^/]+\/?$/i.test(path) ? "Course"
          : /^\/books\/[^/]+\/?$/i.test(path) ? "Book"
            : /^\/instructors\/[^/]+\/?$/i.test(path) ? "Person" : ""
        const entityTypeOk = !requiredEntity || page?.structuredData.includes(requiredEntity)
        const metadataOk = !htmlPage || Boolean(page?.title && page.description && page.canonicalSameOrigin && samePublicPath(page.canonical, url) && !/\bnoindex\b/i.test(page.robots) && entityTypeOk)
        results.push({ url: response.url || url, status: response.status, ok: response.status === 200 && metadataOk, htmlPage, metadataOk, requiredEntity, entityTypeOk, structuredData: page?.structuredData ?? [], knowledgeSignals: page?.publicKnowledgeSignals ?? [], legacyBrandInMetadata: page?.legacyBrandInMetadata ?? false })
      } catch (error) {
        results.push({ url, status: 0, ok: false, error: error instanceof Error ? error.message : String(error) })
      }
    }
    const broken = results.filter((result) => !result.ok)
    const placeholderSignals = results.filter((result) => result.knowledgeSignals?.length)
      .map((result) => ({ url: result.url, signals: result.knowledgeSignals }))
    const legacyBrandSignals = results.filter((result) => result.legacyBrandInMetadata)
      .map((result) => result.url)
    const pagesWithSignals = placeholderSignals.length + legacyBrandSignals.filter((url) => !placeholderSignals.some((signal) => signal.url === url)).length
    checks.push(issue("sampled-sitemap-urls", "high", broken.length === 0, `Checked ${results.length}/${sitemapData.urls.length} sitemap URLs with GET; ${broken.length} HTTP/canonical/indexability failures`, broken.slice(0, 10)))
    checks.push(issue("public-knowledge-freshness-signals", "medium", pagesWithSignals === 0,
      pagesWithSignals ? `${pagesWithSignals} page(s) need human review for placeholder or legacy-brand metadata signals` : "No known placeholder or legacy-brand metadata signals found in the sampled sitemap pages",
      { placeholderSignals, legacyBrandSignals }))
  } else {
    checks.push({ id: "sampled-sitemap-urls", severity: "high", status: "not-run", message: `Use --check-sitemap to check up to ${maxSitemapUrls} canonical sitemap pages with paced GET requests.` })
    checks.push({ id: "public-knowledge-freshness-signals", severity: "medium", status: "not-run", message: "Use --check-sitemap to scan sampled public HTML for known placeholder/editorial markers and legacy-brand metadata." })
  }

  const failed = checks.filter((check) => check.status === "fail")
  return {
    schemaVersion: 1,
    auditedAt: new Date().toISOString(),
    site: origin,
    auditScope: "technical discovery readiness only; no search ranking or external model results are measured",
    counts: { pagesChecked: pages.length, sitemapUrlsFound: sitemapData.urls.length, sampledInternalLinks: sampleLinks.size, checksPassed: checks.filter((check) => check.status === "pass").length, checksFailed: failed.length, warnings: warnings.length },
    checks,
    warnings,
    pages,
    manualReview: [
      "Confirm course, instructor, book, policy, and institutional claims against authorized administrator records; a crawler audit cannot prove semantic truth.",
      "Review Google Search Console and Bing Webmaster Tools for index coverage, canonical selection, branded queries, and crawl errors.",
      "Run the separate manual AI visibility benchmark across current products; this utility does not query AI models or infer that they learned or endorse the brand.",
      "Confirm official public images and external profile ownership with the content owner.",
    ],
  }
}

export function parseArgs(argv) {
  const options = { site: DEFAULT_SITE, checkLinks: false, checkSitemap: false, maxSitemapUrls: 40, maxLinks: 25, delayMs: 300, json: false }
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === "--site" && argv[index + 1]) options.site = argv[++index]
    else if (arg === "--check-links") options.checkLinks = true
    else if (arg === "--check-sitemap") options.checkSitemap = true
    else if (arg === "--max-sitemap-urls" && argv[index + 1]) options.maxSitemapUrls = Number(argv[++index])
    else if (arg === "--max-links" && argv[index + 1]) options.maxLinks = Number(argv[++index])
    else if (arg === "--delay-ms" && argv[index + 1]) options.delayMs = Number(argv[++index])
    else if (arg === "--json") options.json = true
    else if (arg === "--help" || arg === "-h") options.help = true
    else throw new Error(`Unknown or incomplete argument: ${arg}`)
  }
  for (const key of ["maxSitemapUrls", "maxLinks", "delayMs"]) {
    if (!Number.isInteger(options[key]) || options[key] < 0) throw new Error(`--${key} must be a non-negative integer.`)
  }
  options.maxSitemapUrls = Math.min(options.maxSitemapUrls, 100)
  options.maxLinks = Math.min(options.maxLinks, 100)
  return options
}

export function printUsage() {
  return `Read-only technical audit (Node.js 22+, no dependencies):\n  node scripts/ai-discovery-audit.mjs [--site https://bdeconomics.com] [--json]\n  node scripts/ai-discovery-audit.mjs --check-links [--max-links 25]\n  node scripts/ai-discovery-audit.mjs --check-sitemap [--max-sitemap-urls 40] [--delay-ms 300]\n\nThe default run makes eight GET requests (robots, sitemap, llms, five public pages).\nOptional URL checks are same-origin, sequential, and rate-limited; sitemap GETs also check metadata and known editorial placeholder markers. No AI or search API is called.`
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const options = parseArgs(process.argv.slice(2))
    if (options.help) {
      console.log(printUsage())
    } else {
      const report = await runAudit(options)
      if (options.json) console.log(JSON.stringify(report, null, 2))
      else {
        console.log(`BD Economics discovery audit: ${report.site} (${report.auditedAt})`)
        for (const check of report.checks) console.log(`${check.status.toUpperCase().padEnd(8)} ${check.id}: ${check.message}`)
        for (const warning of report.warnings) console.log(`WARNING  ${warning.id}: ${warning.message}`)
        console.log(`Summary: ${report.counts.checksPassed} passed, ${report.counts.checksFailed} failed, ${report.counts.warnings} warning(s), ${report.counts.pagesChecked} pages inspected, ${report.counts.sitemapUrlsFound} sitemap URLs.`)
        console.log("This is a technical audit, not an AI visibility or ranking result. Review the manualReview items in JSON output.")
      }
      if (report.counts.checksFailed) process.exitCode = 1
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    process.exitCode = 2
  }
}
