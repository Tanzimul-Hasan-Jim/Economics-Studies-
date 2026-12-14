import type { Metadata } from "next"
import { cookies } from "next/headers"

import { PersonalAssistant } from "@/components/personal-assistant"
import { publicSiteUrl } from "@/lib/public-site-url"
import { breadcrumbJsonLd } from "@/lib/seo"
import { StructuredData } from "@/components/structured-data"
import { getLandingPageSettings } from "@/lib/landing-page-store"
import { buildSocialPreview } from "@/lib/social-share"

export async function generateMetadata(): Promise<Metadata> {
  const language = (await cookies()).get("economics-language")?.value === "bn" ? "bn" : "en"
  const title = "BD Economics AI Tutor"
  const description = language === "bn"
    ? "বাংলাদেশের SSC, HSC, অনার্স ও মাস্টার্স শিক্ষার্থীদের জন্য বাংলায় বা ইংরেজিতে অর্থনীতি ব্যাখ্যা, পড়ার পরিকল্পনা ও অনুশীলনে সহায়তা নিন।"
    : "Get Bengali or English explanations, study plans and practice support for SSC, HSC, Honours and Masters economics from BD Economics."
  const url = `${publicSiteUrl()}/assistant`
  const social = buildSocialPreview(await getLandingPageSettings(), language, { title, description, url })
  return { title: { absolute: social.title }, description: social.description, alternates: { canonical: url }, openGraph: social.openGraph, twitter: social.twitter }
}

export const dynamic = "force-dynamic"

export default async function AssistantPage() {
  const isBengali = (await cookies()).get("economics-language")?.value === "bn"
  const breadcrumbs = breadcrumbJsonLd(publicSiteUrl(), [
    { name: isBengali ? "হোম" : "Home", path: "/" },
    { name: isBengali ? "AI টিউটর" : "AI Tutor", path: "/assistant" },
  ])
  return <><StructuredData data={breadcrumbs} /><PersonalAssistant /></>
}
