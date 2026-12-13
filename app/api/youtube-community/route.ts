import { NextResponse } from "next/server"
import { unstable_cache } from "next/cache"

import { getLandingPageSettings } from "@/lib/landing-page-store"
import { prisma } from "@/lib/prisma"

export const dynamic = "force-dynamic"

const getApprovedStudentCount = unstable_cache(
  () => prisma.user.count({ where: { role: "STUDENT", accountStatus: "APPROVED" } }),
  ["youtube-community-approved-student-count-v1"],
  { revalidate: 900 },
)

export async function GET() {
  const [{ youtubeCommunity }, studentCount] = await Promise.all([getLandingPageSettings(), getApprovedStudentCount()])
  const visibleChannels = youtubeCommunity.channels.filter((channel) => channel.enabled).map(({ id, url, channelId, name, handle, description, avatarUrl, subscriberCount, videoCount, videos, lastSyncedAt }) => ({
    id, url, channelId, name, handle, description, avatarUrl, subscriberCount, videoCount, videos, lastSyncedAt,
  }))
  return NextResponse.json({ channels: visibleChannels, studentCount }, { headers: { "Cache-Control": "public, max-age=300, stale-while-revalidate=3600" } })
}
