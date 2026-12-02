import { NextResponse } from "next/server"

import { getCurrentUser } from "@/lib/auth"
import { getUserEnrollments } from "@/lib/learning"
import { getPublicCourses } from "@/lib/course-store"

export const dynamic = "force-dynamic"

export async function GET() {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to view your courses." }, { status: 401 })

  const [enrollments, courses] = await Promise.all([getUserEnrollments(user.id), getPublicCourses()])
  return NextResponse.json(
    enrollments.map((enrollment) => ({
      ...enrollment,
      course: courses.find((course) => course.id === enrollment.courseId) ?? null,
    })),
  )
}

export async function POST() {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to enroll in a course." }, { status: 401 })

  if (user.role !== "STUDENT") return NextResponse.json({ error: "Only student accounts can enroll." }, { status: 403 })
  return NextResponse.json({ error: "Submit your payment details first. An administrator must approve your enrollment." }, { status: 403 })
}
