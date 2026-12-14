import type { MetadataRoute } from "next"

import { publicSiteUrl } from "@/lib/public-site-url"

export default function robots(): MetadataRoute.Robots {
  const preview = process.env.VERCEL_ENV === "preview" || ["preview", "staging"].includes(process.env.APP_ENV?.trim().toLowerCase() ?? "")
  if (preview) return { rules: [{ userAgent: "*", disallow: "/" }] }
  return {
    // Keep noindex pages crawlable so Google can observe their robots metadata.
    // Only explicitly public, access-checked media endpoints override /api/.
    rules: [{
      userAgent: "*",
      allow: [
        "/api/course-images/",
        "/api/site-images/",
        "/api/drive-images/",
        "/api/general-notice-assets/*.jpg$",
        "/api/general-notice-assets/*.png$",
        "/api/general-notice-assets/*.webp$",
      ],
      disallow: ["/api/"],
    }],
    sitemap: `${publicSiteUrl()}/sitemap.xml`,
  }
}
