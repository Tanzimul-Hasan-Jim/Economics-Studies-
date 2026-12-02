import { NextResponse } from "next/server"

import { getCourseEnrollmentCount, getPublicCourses } from "@/lib/course-store"

export async function GET(_request: Request, { params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params
  const course = (await getPublicCourses()).find((item) => item.id === courseId)
  if (!course) return NextResponse.json({ error: "Course not found." }, { status: 404 })
  if (course.seatCapacity == null) return NextResponse.json({ seatsLeft: null }, { headers: { "Cache-Control": "no-store" } })

  const enrolledCount = await getCourseEnrollmentCount(courseId)
  const seatsLeft = Math.max(0, course.seatCapacity - enrolledCount)
  return NextResponse.json({ seatsLeft }, { headers: { "Cache-Control": "no-store" } })
}
