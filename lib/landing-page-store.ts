import { defaultLandingPageSettings, landingPageSchema, type LandingPageSettings } from "@/lib/landing-page"
import { normalizeAcademicLevel } from "@/lib/academic-level"
import { assertBookAcademicLevels } from "@/lib/book-academic-level-policy"
import { prisma } from "@/lib/prisma"

function normalizeKnownBookLevels(settings: LandingPageSettings): LandingPageSettings {
  return {
    ...settings,
    books: settings.books.map((book) => ({
      ...book,
      level: normalizeAcademicLevel(book.level) ?? book.level,
    })),
  }
}

export async function getLandingPageSettings(): Promise<LandingPageSettings> {
  const config = await prisma.landingPageConfiguration.findUnique({ where: { id: 1 } })
  return config ? normalizeKnownBookLevels(landingPageSchema.parse(config.settings)) : defaultLandingPageSettings
}

export async function saveLandingPageSettings(settings: LandingPageSettings): Promise<LandingPageSettings> {
  const current = await prisma.landingPageConfiguration.findUnique({ where: { id: 1 } })
  const previousBooks = current ? landingPageSchema.parse(current.settings).books : defaultLandingPageSettings.books
  assertBookAcademicLevels(settings.books, previousBooks)

  await prisma.landingPageConfiguration.upsert({ where: { id: 1 }, create: { id: 1, settings: settings as never }, update: { settings: settings as never } })
  return getLandingPageSettings()
}
