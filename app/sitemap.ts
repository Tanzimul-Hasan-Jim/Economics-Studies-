import type { MetadataRoute } from "next"

import { getPublicNoticeSitemapRows } from "@/lib/general-notice-store"
import { publicSiteUrl } from "@/lib/public-site-url"
import { getPublicCourses } from "@/lib/course-store"
import { getLandingPageSitemapData } from "@/lib/landing-page-store"
import { demoCourses } from "@/lib/demo-courses"
import { selectIndexableCourses, validSitemapLastModified } from "@/lib/sitemap-policy"

// The sitemap depends on live published content. Render it on request so the
// build never needs production database access and deployments cannot bake a
// stale or empty catalog into the static sitemap. Store-level caches remain in
// place for the underlying public data reads.
export const dynamic = "force-dynamic"

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const root = publicSiteUrl()
  // The root renders the course catalog; /courses remains available as a legacy URL.
  const staticPages = ["/", "/about", "/books", "/assistant", "/notices"]
  const [notices, allCourses, landingData] = await Promise.all([
    getPublicNoticeSitemapRows(),
    getPublicCourses(),
    getLandingPageSitemapData(),
  ])
  const courses = selectIndexableCourses(allCourses, demoCourses)
  const publicBooks = landingData.settings.books.filter((book) => book.published)
  const landingSettingsModifiedAt = validSitemapLastModified(landingData.updatedAt)
  return [
    ...staticPages.map((path) => ({ url: `${root}${path}`, changeFrequency: "weekly" as const, priority: path === "/" ? 1 : 0.7 })),
    ...courses.map((course) => ({ url: `${root}/courses/${encodeURIComponent(course.id)}`, lastModified: validSitemapLastModified(course.artworkVersion), changeFrequency: "weekly" as const, priority: 0.8 })),
    ...publicBooks.map((book) => ({ url: `${root}/books/${encodeURIComponent(book.id)}`, lastModified: landingSettingsModifiedAt, changeFrequency: "monthly" as const, priority: 0.7 })),
    ...notices.map((notice) => ({ url: `${root}/notices/${encodeURIComponent(notice.slug)}`, lastModified: validSitemapLastModified(notice.updatedAt ?? notice.publishedAt), changeFrequency: "monthly" as const, priority: 0.6 })),
  ]
}
