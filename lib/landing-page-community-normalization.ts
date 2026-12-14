import { z } from "zod"

import { facebookCommunitySchema, instructorProfilesSchema } from "./public-community.ts"
import { normalizeYoutubeCommunitySettings, youtubeCommunitySchema } from "./youtube-community.ts"
import { withCommunityDemos } from "./public-community-demo.ts"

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
  instructorDemosDismissed?: unknown
  communityDemosDismissed?: unknown
}) {
  return withCommunityDemos({
    youtubeCommunity: normalizeYoutubeCommunitySettings(youtubeCommunitySchema.parse(settings.youtubeCommunity)),
    instructorsEnabled: z.boolean().default(true).parse(settings.instructorsEnabled),
    facebookCommunityEnabled: z.boolean().default(true).parse(settings.facebookCommunityEnabled),
    instructors: instructorProfilesSchema.parse(settings.instructors),
    facebookCommunity: facebookCommunitySchema.parse(settings.facebookCommunity),
    instructorDemosDismissed: z.boolean().default(false).parse(settings.instructorDemosDismissed),
    communityDemosDismissed: z.boolean().default(false).parse(settings.communityDemosDismissed),
  })
}
