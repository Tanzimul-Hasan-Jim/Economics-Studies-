import { NextResponse } from "next/server"

import { getCurrentUser } from "@/lib/auth"
import { getCourses } from "@/lib/course-store"
import { getUserEnrollments } from "@/lib/learning"

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ courseId: string; weekIndex: string; liveIndex: string }> },
) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to join this class." }, { status: 401 })
  if (user.role !== "STUDENT") return NextResponse.json({ error: "Student access required." }, { status: 403 })

  const { courseId, weekIndex: weekIndexValue, liveIndex: liveIndexValue } = await params
  const weekIndex = Number(weekIndexValue)
  const liveIndex = Number(liveIndexValue)
  if (!Number.isSafeInteger(weekIndex) || weekIndex < 0 || !Number.isSafeInteger(liveIndex) || liveIndex < 0) {
    return NextResponse.json({ error: "Live class not found." }, { status: 404 })
  }
  if (!(await getUserEnrollments(user.id)).some((item) => item.courseId === courseId)) {
    return NextResponse.json({ error: "Enroll in this course to join its live class." }, { status: 403 })
  }
  const liveClass = (await getCourses()).find((course) => course.id === courseId)?.content?.[weekIndex]?.liveClasses?.[liveIndex]
  if (!liveClass?.url || !liveClass.startAt) return NextResponse.json({ error: "The instructor has not made this class available yet." }, { status: 404 })
  if (Date.now() < new Date(liveClass.startAt).getTime()) return NextResponse.json({ error: "This live class opens at its scheduled date and time." }, { status: 403 })
  try {
    const meeting = new URL(liveClass.url)
    if (meeting.protocol !== "https:") return NextResponse.json({ error: "This meeting link is invalid." }, { status: 400 })
    return NextResponse.redirect(meeting, 307)
  } catch {
    return NextResponse.json({ error: "This meeting link is invalid." }, { status: 400 })
  }
}
