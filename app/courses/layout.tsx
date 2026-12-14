import type { Metadata } from "next"
import { cookies } from "next/headers"

import { StructuredData } from "@/components/structured-data"
import { getPublicCourses } from "@/lib/course-store"
import { getLandingPageSettings } from "@/lib/landing-page-store"
import { publicSiteUrl } from "@/lib/public-site-url"
import { resolveLocalizedField } from "@/lib/i18n/types"
import { absolutePublicUrl } from "@/lib/seo"
import { getCourseCatalogMetadata } from "@/lib/public-catalog-seo"
import { demoCourses } from "@/lib/demo-courses"
import { selectIndexableCourses } from "@/lib/sitemap-policy"
import { buildSiteIdentityJsonLd } from "@/lib/site-identity-schema"
import { publicFacebookCommunity } from "@/lib/public-community"

export async function generateMetadata(): Promise<Metadata> {
  const language = (await cookies()).get("economics-language")?.value === "bn" ? "bn" : "en"
  const courses = await getPublicCourses()
  const indexableCourses = selectIndexableCourses(courses, demoCourses)
  const { title, description } = getCourseCatalogMetadata(indexableCourses, language)
  const url = publicSiteUrl()
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: { type: "website", title, description, url, siteName: "BD Economics", images: [{ url: `${publicSiteUrl()}/social-share.png`, width: 1200, height: 630, alt: "BD Economics" }] },
    twitter: { card: "summary_large_image", title, description, images: [`${publicSiteUrl()}/social-share.png`] },
  }
}

export default async function CoursesSeoLayout({ children }: { children: React.ReactNode }) {
  const [courses, settings, cookieStore] = await Promise.all([getPublicCourses(), getLandingPageSettings(), cookies()])
  const language = cookieStore.get("economics-language")?.value === "bn" ? "bn" : "en"
  const indexableCourses = selectIndexableCourses(courses, demoCourses)
  const siteUrl = publicSiteUrl()
  const siteIdentity = buildSiteIdentityJsonLd({
    siteUrl,
    logoUrl: settings.logoUrl || "/icon.svg",
    youtubeUrls: settings.youtubeCommunity?.enabled ? settings.youtubeCommunity.channels.filter((channel) => channel.enabled).map((channel) => channel.url) : [],
    facebookUrls: publicFacebookCommunity(settings.facebookCommunity).map((entry) => entry.url),
  })
  const orgId = `${siteUrl}/#organization`
  const courseItems = indexableCourses.slice(0, 20)
  const courseList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: language === "bn" ? "প্রকাশিত অর্থনীতি কোর্স" : "Published economics courses",
    itemListElement: courseItems.map((course, index) => ({
      "@type": "ListItem",
      position: index + 1,
      item: {
        "@type": "Course",
        name: resolveLocalizedField(course.localized?.title, language, course.title, "Course"),
        description: resolveLocalizedField(course.localized?.shortDescription, language, course.shortDescription || course.description),
        url: `${siteUrl}/courses/${encodeURIComponent(course.id)}`,
        ...(absolutePublicUrl(course.image, siteUrl) ? { image: absolutePublicUrl(course.image, siteUrl) } : {}),
        provider: { "@id": orgId },
      },
    })),
  }
  return <>
    <StructuredData data={[...siteIdentity, courseList]} />
    <noscript>
      <section className="mx-auto max-w-6xl px-4 py-6" aria-label={language === "bn" ? "প্রকাশিত কোর্স" : "Published courses"}>
        <h1>{language === "bn" ? "বাংলাদেশে অর্থনীতি শেখার কোর্স" : "Economics courses for learners in Bangladesh"}</h1>
        <ul>{courseItems.map((course) => <li key={course.id}><a href={`/courses/${encodeURIComponent(course.id)}`}>{resolveLocalizedField(course.localized?.title, language, course.title, "Course")}</a>{course.shortDescription || course.description ? ` — ${resolveLocalizedField(course.localized?.shortDescription, language, course.shortDescription || course.description)}` : ""}</li>)}</ul>
      </section>
    </noscript>
    {children}
  </>
}
