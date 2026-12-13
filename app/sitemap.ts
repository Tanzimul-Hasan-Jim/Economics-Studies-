import type { MetadataRoute } from "next"

import { getPublicNoticeSitemapRows } from "@/lib/general-notice-store"
import { publicSiteUrl } from "@/lib/public-site-url"

export const revalidate = 300

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const root = publicSiteUrl()
  const staticPages = ["/", "/courses", "/about", "/books", "/assistant", "/notices"]
  const notices = await getPublicNoticeSitemapRows()
  return [
    ...staticPages.map((path) => ({ url: `${root}${path}`, changeFrequency: "weekly" as const, priority: path === "/courses" ? 1 : path === "/" ? 0.9 : 0.7 })),
    ...notices.map((notice) => ({ url: `${root}/notices/${notice.slug}`, lastModified: notice.updatedAt ?? notice.publishedAt ?? undefined, changeFrequency: "monthly" as const, priority: 0.6 })),
  ]
}
