import { z } from "zod"

import { facebookCommunitySchema, instructorProfilesSchema } from "./public-community.ts"
import { normalizeYoutubeCommunitySettings, youtubeCommunitySchema } from "./youtube-community.ts"

/**
 * Normalize the community fields after reading cached landing-page settings.
 * Next's Data Cache may retain serialized results from an older deployment,
 * even when the database JSON is valid and the current Zod schema has defaults.
 */
export function normalizeLandingPageCommunityFields(settings: {
  youtubeCommunity?: unknown
  instructorsEnabled?: unknown
  facebookCommunityEnabled?: unknown
  instructors?: unknown
  facebookCommunity?: unknown
}) {
  return {
    youtubeCommunity: normalizeYoutubeCommunitySettings(youtubeCommunitySchema.parse(settings.youtubeCommunity)),
    instructorsEnabled: z.boolean().default(true).parse(settings.instructorsEnabled),
    facebookCommunityEnabled: z.boolean().default(true).parse(settings.facebookCommunityEnabled),
    instructors: instructorProfilesSchema.parse(settings.instructors),
    facebookCommunity: facebookCommunitySchema.parse(settings.facebookCommunity),
  }
}
