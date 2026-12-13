import type { MetadataRoute } from "next"

import { publicSiteUrl } from "@/lib/public-site-url"

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/dashboard", "/login", "/signup"] }],
    sitemap: `${publicSiteUrl()}/sitemap.xml`,
  }
}
