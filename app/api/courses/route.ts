import { NextResponse } from "next/server"

import { getPublicCourses } from "@/lib/course-store"
import { getCourseEnrollmentCounts } from "@/lib/learning"
import { omitKeys } from "@/lib/utils"

export const dynamic = "force-dynamic"

export async function GET() {
  const [courses, enrollmentCounts] = await Promise.all([getPublicCourses(), getCourseEnrollmentCounts()])
  return NextResponse.json(courses.map((course) => ({
    ...omitKeys(course, ["content", "whatsappGroupUrl", "ownerId"]),
    students: enrollmentCounts.get(course.id) ?? 0,
  })))
}
