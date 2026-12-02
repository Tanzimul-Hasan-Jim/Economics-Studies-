import { NextResponse } from "next/server"

import { getPublicCourses } from "@/lib/course-store"
import { getCourseEnrollmentCounts } from "@/lib/learning"

export const dynamic = "force-dynamic"

export async function GET() {
  const [courses, enrollmentCounts] = await Promise.all([getPublicCourses(), getCourseEnrollmentCounts()])
  return NextResponse.json(courses.map(({ content: _privateContent, whatsappGroupUrl: _privateGroupUrl, ...course }) => ({ ...course, students: enrollmentCounts.get(course.id) ?? 0 })))
}
