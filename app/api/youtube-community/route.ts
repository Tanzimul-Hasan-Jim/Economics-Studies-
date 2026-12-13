import { NextResponse } from "next/server"
import { unstable_cache } from "next/cache"

import { getLandingPageSettings } from "@/lib/landing-page-store"
import { prisma } from "@/lib/prisma"

export const dynamic = "force-dynamic"

const getVerifiedEnrollmentCount = unstable_cache(async () => {
  const rows = await prisma.$queryRaw<Array<{ count: number }>>`
    SELECT COUNT(DISTINCT e.user_id)::int AS count
    FROM enrollments e
    INNER JOIN users u ON u.id = e.user_id
    INNER JOIN courses c ON c.id = e.course_id
    WHERE u.role = 'STUDENT'
      AND u.account_status = 'APPROVED'
      AND (u.suspended_until IS NULL OR u.suspended_until <= NOW())
      AND c.published = TRUE
      AND (c.publish_at IS NULL OR c.publish_at <= NOW())
      AND COALESCE(LOWER(c.data->>'isDemo'), 'false') <> 'true'
      AND COALESCE(LOWER(c.data->>'synthetic'), 'false') <> 'true'
  `
  return rows[0]?.count ?? 0
}, ["youtube-community-unique-enrollment-count-v1"], {
  revalidate: 900,
  tags: ["youtube-community-statistics"],
})

const getPublishedCourseCount = unstable_cache(async () => {
  const rows = await prisma.$queryRaw<Array<{ count: number }>>`
    SELECT COUNT(*)::int AS count
    FROM courses c
    WHERE c.published = TRUE
      AND (c.publish_at IS NULL OR c.publish_at <= NOW())
      AND COALESCE(LOWER(c.data->>'isDemo'), 'false') <> 'true'
      AND COALESCE(LOWER(c.data->>'synthetic'), 'false') <> 'true'
  `
  return rows[0]?.count ?? 0
}, ["youtube-community-published-course-count-v1"], {
  revalidate: 900,
  tags: ["youtube-community-statistics"],
})

export async function GET() {
  const [{ youtubeCommunity }, studentCount, courseCount] = await Promise.all([
    getLandingPageSettings(),
    getVerifiedEnrollmentCount(),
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
