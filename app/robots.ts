import type { MetadataRoute } from "next"

import { publicSiteUrl } from "@/lib/public-site-url"

export default function robots(): MetadataRoute.Robots {
  const preview = process.env.VERCEL_ENV === "preview" || ["preview", "staging"].includes(process.env.APP_ENV?.trim().toLowerCase() ?? "")
  if (preview) return { rules: [{ userAgent: "*", disallow: "/" }] }
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/dashboard", "/profile", "/learn/", "/quizzes/", "/leaderboard/", "/login", "/signup", "/forgot-password", "/reset-password", "/courses/*/enroll"] }],
    sitemap: `${publicSiteUrl()}/sitemap.xml`,
  }
}
