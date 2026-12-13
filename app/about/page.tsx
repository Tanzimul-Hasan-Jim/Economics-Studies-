import type { Metadata } from "next"
import { AboutPageView } from "@/components/about-page-view"

import { getLandingPageSettings } from "@/lib/landing-page-store"
import { getHomeNoticeBoard } from "@/lib/general-notice-store"

export const metadata: Metadata = {
  title: "About Us",
  description: "Learn about Economics Studies, our mission, learning values, and latest updates.",
}

export const dynamic = "force-dynamic"

export default async function AboutPage() {
  const [landing, noticeBoard] = await Promise.all([getLandingPageSettings(), getHomeNoticeBoard()])
  return <AboutPageView about={landing.about} noticeBoard={noticeBoard} />
}
