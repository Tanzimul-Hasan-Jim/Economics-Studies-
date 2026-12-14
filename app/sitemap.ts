import type { MetadataRoute } from "next"

import { getPublicNoticeSitemapRows } from "@/lib/general-notice-store"
import { publicSiteUrl } from "@/lib/public-site-url"
import { getPublicCourses } from "@/lib/course-store"
import { getLandingPageSettings } from "@/lib/landing-page-store"

// The sitemap depends on live published content. Render it on request so the
// build never needs production database access and deployments cannot bake a
// stale or empty catalog into the static sitemap. Store-level caches remain in
// place for the underlying public data reads.
export const dynamic = "force-dynamic"

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const root = publicSiteUrl()
  // The root renders the course catalog; /courses remains available as a legacy URL.
  const staticPages = ["/", "/about", "/books", "/assistant", "/notices"]
  const [notices, courses, settings] = await Promise.all([
    getPublicNoticeSitemapRows(),
    getPublicCourses(),
    getLandingPageSettings(),
  ])
  const publicBooks = settings.books.filter((book) => book.published)
  return [
    ...staticPages.map((path) => ({ url: `${root}${path}`, changeFrequency: "weekly" as const, priority: path === "/" ? 1 : 0.7 })),
    ...courses.map((course) => ({ url: `${root}/courses/${encodeURIComponent(course.id)}`, changeFrequency: "weekly" as const, priority: 0.8 })),
    ...publicBooks.map((book) => ({ url: `${root}/books/${encodeURIComponent(book.id)}`, changeFrequency: "monthly" as const, priority: 0.7 })),
    ...notices.map((notice) => ({ url: `${root}/notices/${notice.slug}`, lastModified: notice.updatedAt ?? notice.publishedAt ?? undefined, changeFrequency: "monthly" as const, priority: 0.6 })),
  ]
}
