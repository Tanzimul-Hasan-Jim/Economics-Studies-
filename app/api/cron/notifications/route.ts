import { timingSafeEqual } from "crypto"
import { NextResponse } from "next/server"

import { dispatchDueCourseNotifications } from "@/lib/course-notifications"
import { deleteExpiredLessonQuestions } from "@/lib/lesson-questions"
import { prisma } from "@/lib/prisma"
import { deleteExpiredPendingCourseUploads } from "@/lib/stored-assets"
import { syncYoutubeCommunity } from "@/lib/youtube-sync"

export const dynamic = "force-dynamic"

function isAuthorized(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret) return null
  const authorization = request.headers.get("authorization") ?? ""
  const supplied = authorization.startsWith("Bearer ") ? authorization.slice(7) : ""
  const expectedBytes = Buffer.from(secret)
  const suppliedBytes = Buffer.from(supplied)
  return expectedBytes.length === suppliedBytes.length && timingSafeEqual(expectedBytes, suppliedBytes)
}

export async function GET(request: Request) {
  const authorized = isAuthorized(request)
  if (authorized === null) return NextResponse.json({ error: "Notification scheduler secret is not configured." }, { status: 503 })
  if (!authorized) return NextResponse.json({ error: "Unauthorized." }, { status: 401 })

  try {
    const [notifications, deletedLessonQuestions, deletedPendingCourseUploads, youtubeCommunity] = await Promise.all([
      dispatchDueCourseNotifications(),
      deleteExpiredLessonQuestions(),
      deleteExpiredPendingCourseUploads(),
      syncYoutubeCommunity().catch((error: unknown) => {
        console.error("Scheduled YouTube synchronization failed; existing public channel data was preserved.", error)
        return { synced: 0, skipped: 0, failed: [{ channelId: "scheduled-sync", reason: "YouTube channel data could not be refreshed." }] }
      }),
    ])
    const removedRateLimitBuckets = await prisma.rateLimitBucket.deleteMany({ where: { resetAt: { lt: new Date(Date.now() - 24 * 60 * 60_000) } } })
    return NextResponse.json({ success: true, ...notifications, deletedLessonQuestions, deletedPendingCourseUploads, removedRateLimitBuckets: removedRateLimitBuckets.count, youtubeCommunity })
  } catch (error) {
    console.error("Cron-triggered learning maintenance failed.", error)
    return NextResponse.json({ error: "Due notifications or expired lesson questions could not be processed." }, { status: 500 })
  }
}
