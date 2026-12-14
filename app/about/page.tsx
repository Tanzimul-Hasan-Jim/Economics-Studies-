import type { Metadata } from "next"
import { cookies } from "next/headers"
import { AboutPageView } from "@/components/about-page-view"

import { getLandingPageSettings } from "@/lib/landing-page-store"
import { getHomeNoticeBoard } from "@/lib/general-notice-store"
import { publicSiteUrl } from "@/lib/public-site-url"
import { breadcrumbJsonLd } from "@/lib/seo"
import { StructuredData } from "@/components/structured-data"
import { publicFacebookCommunity, publicInstructorProfiles } from "@/lib/public-community"

export async function generateMetadata(): Promise<Metadata> {
  const language = (await cookies()).get("economics-language")?.value === "bn" ? "bn" : "en"
  const title = language === "bn" ? "আমাদের সম্পর্কে | BD Economics" : "About BD Economics"
  const description = language === "bn"
    ? "বাংলাদেশে শিক্ষার্থীদের জন্য অর্থনীতি শিক্ষা, আমাদের লক্ষ্য এবং শেখার পদ্ধতি সম্পর্কে জানুন।"
    : "Learn about BD Economics, our mission, and how we support economics learners across Bangladesh."
  const url = `${publicSiteUrl()}/about`
  return { title: { absolute: title }, description, alternates: { canonical: url }, openGraph: { type: "website", title, description, url, siteName: "BD Economics", images: [{ url: `${publicSiteUrl()}/social-share.png`, alt: "BD Economics" }] }, twitter: { card: "summary_large_image", title, description, images: [`${publicSiteUrl()}/social-share.png`] } }
}

export const dynamic = "force-dynamic"

export default async function AboutPage() {
  const [landing, noticeBoard, cookieStore] = await Promise.all([getLandingPageSettings(), getHomeNoticeBoard(), cookies()])
  const isBengali = cookieStore.get("economics-language")?.value === "bn"
  const breadcrumbs = breadcrumbJsonLd(publicSiteUrl(), [
    { name: isBengali ? "হোম" : "Home", path: "/" },
    { name: isBengali ? "আমাদের সম্পর্কে" : "About", path: "/about" },
  ])
  return <><StructuredData data={breadcrumbs} /><AboutPageView about={landing.about} noticeBoard={noticeBoard} instructors={landing.instructorsEnabled ? publicInstructorProfiles(landing.instructors) : []} facebookCommunity={landing.facebookCommunityEnabled ? publicFacebookCommunity(landing.facebookCommunity) : []} /></>
}
