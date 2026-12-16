import { defaultLandingPageSettings, landingPageReadSchema, type LandingPageSettings } from "@/lib/landing-page"
import { normalizeAcademicLevel } from "@/lib/academic-level"
import { youtubeCommunitySchema, type YoutubeCommunity } from "@/lib/youtube-community"
import { assertBookAcademicLevels } from "@/lib/book-academic-level-policy"
import { prisma } from "@/lib/prisma"
import { revalidateTag, unstable_cache } from "next/cache"
import { revalidateYoutubeCommunityStatistics } from "@/lib/youtube-community-cache"
import { normalizeLandingPageCommunityFields } from "@/lib/landing-page-community-normalization"
import { normalizeSocialShareSettings } from "@/lib/social-share-settings"

function normalizeKnownBookLevels(settings: LandingPageSettings): LandingPageSettings {
  return {
    ...settings,
    books: settings.books.map((book) => ({
      ...book,
      level: normalizeAcademicLevel(book.level) ?? book.level,
    })),
  }
}

async function loadLandingPageData(): Promise<{ settings: LandingPageSettings; updatedAt: Date | null }> {
  const config = await prisma.landingPageConfiguration.findUnique({ where: { id: 1 } })
  return config
    ? { settings: normalizeKnownBookLevels(landingPageReadSchema.parse(config.settings)), updatedAt: config.updatedAt }
    : { settings: defaultLandingPageSettings, updatedAt: null }
}

const getCachedLandingPageData = unstable_cache(loadLandingPageData, ["public-landing-settings-v8"], {
  revalidate: 30 * 24 * 60 * 60,
  tags: ["landing-settings"],
})

export async function getLandingPageSettings(): Promise<LandingPageSettings> {
  const settings = (await getCachedLandingPageData()).settings
  return {
    ...settings,
    socialShare: normalizeSocialShareSettings((settings as { socialShare?: unknown }).socialShare),
    ...normalizeLandingPageCommunityFields(settings),
  }
}

/** Cached settings and their database row timestamp for accurate sitemap lastmod. */
export function getLandingPageSitemapData() {
  return getCachedLandingPageData()
}

export async function saveLandingPageSettings(settings: LandingPageSettings): Promise<LandingPageSettings> {
  const current = await prisma.landingPageConfiguration.findUnique({ where: { id: 1 } })
  const previousBooks = current ? landingPageReadSchema.parse(current.settings).books : defaultLandingPageSettings.books
  assertBookAcademicLevels(settings.books, previousBooks)

  await prisma.landingPageConfiguration.upsert({ where: { id: 1 }, create: { id: 1, settings: settings as never }, update: { settings: settings as never } })
  revalidateTag("landing-settings")
  revalidateYoutubeCommunityStatistics()
  return getLandingPageSettings()
}

export async function saveYoutubeCommunity(value: YoutubeCommunity): Promise<YoutubeCommunity> {
  const youtubeCommunity = youtubeCommunitySchema.parse(value)
  const config = await prisma.landingPageConfiguration.findUnique({ where: { id: 1 } })
  const current = config ? landingPageReadSchema.parse(config.settings) : defaultLandingPageSettings
  const next = { ...current, youtubeCommunity }
  await prisma.landingPageConfiguration.upsert({
    where: { id: 1 },
    create: { id: 1, settings: next as never },
    update: { settings: next as never },
  })
  revalidateTag("landing-settings")
  revalidateTag("youtube-community-public-sync")
  revalidateYoutubeCommunityStatistics()
  return youtubeCommunity
}
