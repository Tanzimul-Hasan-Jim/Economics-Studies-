export type SitemapEntry = {
  url: string
  lastModified?: Date | string
  changeFrequency?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never"
  priority?: number
  images?: string[]
}

function escapeXmlText(value: string) {
  // Escape raw data once at the XML serialization boundary. Sitemap URLs in
  // application data remain ordinary URLs (with literal &, not XML entities).
  return value
    // XML 1.0 forbids these control characters even when the surrounding text
    // is escaped. Remove them from admin-managed dynamic URLs before output.
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
}

function isoDate(value: Date | string | undefined) {
  if (value === undefined) return undefined
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString()
}

export function serializeSitemapXml(entries: readonly SitemapEntry[]) {
  const rows = entries.map((entry) => {
    const lastModified = isoDate(entry.lastModified)
    const details = [
      lastModified ? `<lastmod>${escapeXmlText(lastModified)}</lastmod>` : "",
      entry.changeFrequency ? `<changefreq>${escapeXmlText(entry.changeFrequency)}</changefreq>` : "",
      typeof entry.priority === "number" && Number.isFinite(entry.priority)
        ? `<priority>${Math.max(0, Math.min(1, entry.priority))}</priority>`
        : "",
      ...(entry.images ?? []).map((image) => `<image:image><image:loc>${escapeXmlText(image)}</image:loc></image:image>`),
    ].filter(Boolean).join("")
    return `<url><loc>${escapeXmlText(entry.url)}</loc>${details}</url>`
  }).join("")

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">${rows}</urlset>`
}
