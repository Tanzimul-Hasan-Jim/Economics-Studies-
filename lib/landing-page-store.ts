import { defaultLandingPageSettings, landingPageSchema, type LandingPageSettings } from "@/lib/landing-page"
import { prisma } from "@/lib/prisma"

export async function getLandingPageSettings(): Promise<LandingPageSettings> {
  const config = await prisma.landingPageConfiguration.findUnique({ where: { id: 1 } })
  return config ? landingPageSchema.parse(config.settings) : defaultLandingPageSettings
}

export async function saveLandingPageSettings(settings: LandingPageSettings): Promise<LandingPageSettings> {
  await prisma.landingPageConfiguration.upsert({ where: { id: 1 }, create: { id: 1, settings: settings as never }, update: { settings: settings as never } })
  return getLandingPageSettings()
}
