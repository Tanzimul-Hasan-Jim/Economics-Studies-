import type { MetadataRoute } from "next"

import { getPublicNoticeSitemapRows } from "@/lib/general-notice-store"
import { publicSiteUrl } from "@/lib/public-site-url"
import { getPublicCourses } from "@/lib/course-store"
import { getLandingPageSettings } from "@/lib/landing-page-store"

export const revalidate = 300

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const root = publicSiteUrl()
  const staticPages = ["/courses", "/about", "/books", "/assistant", "/notices"]
  const [notices, courses, settings] = await Promise.all([
    getPublicNoticeSitemapRows(),
    getPublicCourses(),
    getLandingPageSettings(),
  ])
  const publicBooks = settings.books.filter((book) => book.published)
  return [
    ...staticPages.map((path) => ({ url: `${root}${path}`, changeFrequency: "weekly" as const, priority: path === "/courses" ? 1 : 0.7 })),
    ...courses.map((course) => ({ url: `${root}/courses/${encodeURIComponent(course.id)}`, changeFrequency: "weekly" as const, priority: 0.8 })),
    ...publicBooks.map((book) => ({ url: `${root}/books/${encodeURIComponent(book.id)}`, changeFrequency: "monthly" as const, priority: 0.7 })),
    ...notices.map((notice) => ({ url: `${root}/notices/${notice.slug}`, lastModified: notice.updatedAt ?? notice.publishedAt ?? undefined, changeFrequency: "monthly" as const, priority: 0.6 })),
  ]
}
