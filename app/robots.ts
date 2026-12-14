import type { MetadataRoute } from "next"

import { publicSiteUrl } from "@/lib/public-site-url"
import { buildCrawlerRules } from "@/lib/crawler-access"

export default function robots(): MetadataRoute.Robots {
  const preview = process.env.VERCEL_ENV === "preview" || ["preview", "staging"].includes(process.env.APP_ENV?.trim().toLowerCase() ?? "")
  if (preview) return { rules: buildCrawlerRules(true) }
  return {
    // Public learning pages remain crawlable; private routes and APIs stay closed.
    rules: buildCrawlerRules(false),
    sitemap: `${publicSiteUrl()}/sitemap.xml`,
  }
}
