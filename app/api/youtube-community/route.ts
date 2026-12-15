import { NextResponse } from "next/server"
import { unstable_cache } from "next/cache"

import { getLandingPageSettings } from "@/lib/landing-page-store"
import { prisma } from "@/lib/prisma"
import { getPublicCourses } from "@/lib/course-store"
import { activeStudentAccountCountWhere } from "@/lib/youtube-community-counts"

export const dynamic = "force-dynamic"

const getRegisteredStudentCount = unstable_cache(async () => prisma.user.count({
  where: activeStudentAccountCountWhere(new Date()),
}), ["youtube-community-registered-student-count-v1"], {
  revalidate: 900,
  tags: ["youtube-community-statistics"],
})

const getPublishedCourseCount = unstable_cache(async () => (await getPublicCourses()).length, ["youtube-community-public-course-count-v1"], {
  revalidate: 900,
  tags: ["youtube-community-statistics", "public-courses"],
})

export async function GET() {
  const [{ youtubeCommunity }, studentCount, courseCount] = await Promise.all([
    getLandingPageSettings(),
    getRegisteredStudentCount(),
    getPublishedCourseCount(),
  ])
  const visibility = youtubeCommunity.statisticsVisibility
  const channels = youtubeCommunity.enabled
    ? youtubeCommunity.channels.filter((channel) => channel.enabled).map(({
      id, url, channelId, name, handle, description, avatarUrl, subscriberCount, videoCount,
      videos, lastSyncedAt, statsSyncedAt, videosSyncedAt, lastSyncStatus, lastSyncAttemptAt,
    }) => ({
      id, url, channelId, name, handle, description, avatarUrl,
      subscriberCount: visibility.subscribers ? subscriberCount : null,
      videoCount: visibility.videos ? videoCount : null,
      videos, lastSyncedAt, statsSyncedAt, videosSyncedAt, lastSyncStatus, lastSyncAttemptAt,
    }))
    : []
  return NextResponse.json({
    enabled: youtubeCommunity.enabled,
    statisticsVisibility: visibility,
    studentCount: visibility.students ? studentCount : null,
    courseCount: visibility.courses ? courseCount : null,
    channels,
  }, { headers: { "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=1800" } })
}
