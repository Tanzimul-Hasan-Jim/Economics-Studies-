export function publicSiteUrl() {
  const configured = process.env.SITE_URL?.trim()
  // Use the configured public origin when present. The Vercel project URL is a
  // deployment alias, not the canonical website domain, so never derive SEO
  // URLs from VERCEL_PROJECT_PRODUCTION_URL.
  const candidate = configured || "https://bdeconomics.com"
  try {
    const url = new URL(candidate)
    if (url.protocol === "https:" && !url.username && !url.password && url.hostname === "bdeconomics.com") return url.origin
  } catch {}
  return "https://bdeconomics.com"
}
