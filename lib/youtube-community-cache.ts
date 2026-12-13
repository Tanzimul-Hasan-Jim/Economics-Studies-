import { revalidatePath, revalidateTag } from "next/cache"

/** Targeted invalidation for the public aggregate counts; never creates notification records. */
export function revalidateYoutubeCommunityStatistics() {
  revalidateTag("youtube-community-statistics")
  revalidatePath("/api/youtube-community")
}
