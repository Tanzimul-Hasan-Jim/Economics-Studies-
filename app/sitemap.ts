import type { MetadataRoute } from "next"

import { getPublicNoticeSitemapRows } from "@/lib/general-notice-store"
import { publicSiteUrl } from "@/lib/public-site-url"
import { getPublicCourses } from "@/lib/course-store"
import { getLandingPageSettings } from "@/lib/landing-page-store"
import { demoCourses } from "@/lib/demo-courses"
import { selectIndexableCourses, validSitemapLastModified } from "@/lib/sitemap-policy"
import { publicRealInstructorProfiles } from "@/lib/public-community"
import { instructorSitemapImage } from "@/lib/instructor-seo"

// The sitemap depends on live published content. Render it on request so the
// build never needs production database access and deployments cannot bake a
// stale or empty catalog into the static sitemap. Store-level caches remain in
// place for the underlying public data reads.
export const dynamic = "force-dynamic"

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const root = publicSiteUrl()
  // The root renders the course catalog; /courses remains available as a legacy URL.
  const staticPages = ["/", "/about", "/books", "/assistant", "/developer/md-tanzimul-hasan-jim"]
  const [notices, allCourses, landingData] = await Promise.all([
    getPublicNoticeSitemapRows(),
    getPublicCourses(),
    getLandingPageSettings(),
  ])
  const courses = selectIndexableCourses(allCourses, demoCourses)
  const publicBooks = landingData.books.filter((book) => book.published)
  const instructors = landingData.instructorsEnabled ? publicRealInstructorProfiles(landingData.instructors) : []
  return [
    ...[...staticPages, ...(instructors.length ? ["/instructors"] : [])].map((path) => ({ url: `${root}${path}`, changeFrequency: "weekly" as const, priority: path === "/" ? 1 : 0.7 })),
    ...(notices.length > 0 ? [{ url: `${root}/notices`, changeFrequency: "weekly" as const, priority: 0.7 }] : []),
    ...courses.map((course) => ({ url: `${root}/courses/${encodeURIComponent(course.id)}`, lastModified: validSitemapLastModified(course.artworkVersion), changeFrequency: "weekly" as const, priority: 0.8 })),
    // Books are nested in one settings row, whose timestamp cannot identify
    // which book changed. Omit lastmod rather than claim an inaccurate date.
    ...publicBooks.map((book) => ({ url: `${root}/books/${encodeURIComponent(book.id)}`, changeFrequency: "monthly" as const, priority: 0.7 })),
    ...instructors.map((instructor) => ({
      url: `${root}/instructors/${encodeURIComponent(instructor.slug)}`,
      ...instructorSitemapImage(instructor.imageUrl, root),
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    ...notices.map((notice) => ({ url: `${root}/notices/${encodeURIComponent(notice.slug)}`, lastModified: validSitemapLastModified(notice.updatedAt ?? notice.publishedAt), changeFrequency: "monthly" as const, priority: 0.6 })),
  ]
}
