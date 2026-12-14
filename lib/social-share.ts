import type { Metadata } from "next"

import type { LandingPageSettings } from "@/lib/landing-page"
import type { Language } from "@/lib/i18n/types"
import { googleDriveImageUrlFromShareLink } from "./google-drive.ts"
import { normalizeSocialShareSettings } from "./social-share-settings.ts"

type SocialPreviewInput = {
  title?: string | null
  description?: string | null
  image?: string | null
  url: string
  type?: "website" | "article" | "profile"
  imageAlt?: string
}

/** Page-specific public information wins; admin-configured share defaults fill missing fields. */
export function buildSocialPreview(settings: LandingPageSettings, language: Language, input: SocialPreviewInput, siteUrl = "https://bdeconomics.com") {
  const defaults = normalizeSocialShareSettings(settings.socialShare)
  const title = input.title?.trim() || (language === "bn" ? defaults.titleBn : defaults.titleEn)
  const description = input.description?.trim() || (language === "bn" ? defaults.descriptionBn : defaults.descriptionEn)
  const candidate = input.image || defaults.imageUrl || "/social-share.png"
  const driveImage = googleDriveImageUrlFromShareLink(candidate)
  let image = driveImage || `${siteUrl}/social-share.png`
  if (!driveImage) {
    try {
      const parsed = new URL(candidate, siteUrl)
      image = parsed.protocol === "https:" && !parsed.username && !parsed.password ? parsed.href : `${siteUrl}/social-share.png`
    } catch {
      image = `${siteUrl}/social-share.png`
    }
  }
  const alt = input.imageAlt || title
  const openGraph: NonNullable<Metadata["openGraph"]> = {
    type: input.type || "website",
    title,
    description,
    url: input.url,
    siteName: "BD Economics",
    images: [{ url: image, alt }],
  }
  const twitter: NonNullable<Metadata["twitter"]> = {
    card: "summary_large_image",
    title,
    description,
    images: [{ url: image, alt }],
  }
  return { title, description, image, openGraph, twitter }
}
