import { timingSafeEqual } from "crypto"
import { NextResponse } from "next/server"

import { dispatchDueCourseNotifications } from "@/lib/course-notifications"
import { deleteExpiredLessonQuestions } from "@/lib/lesson-questions"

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
    const [notifications, deletedLessonQuestions] = await Promise.all([
      dispatchDueCourseNotifications(),
      deleteExpiredLessonQuestions(),
    ])
    return NextResponse.json({ success: true, ...notifications, deletedLessonQuestions })
  } catch (error) {
    console.error("Cron-triggered learning maintenance failed.", error)
    return NextResponse.json({ error: "Due notifications or expired lesson questions could not be processed." }, { status: 500 })
  }
}
