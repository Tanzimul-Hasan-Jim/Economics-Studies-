import { NextResponse } from "next/server"

import { getCurrentUser } from "@/lib/auth"
import { getCourses } from "@/lib/course-store"
import { prisma } from "@/lib/prisma"

export const dynamic = "force-dynamic"

export async function GET() {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 })
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  const courses = await getCourses()
  const manageableCourseIds = courses.filter((course) => !course.ownerId || course.ownerId === user.id).map((course) => course.id)
  const requests = await prisma.paymentRequest.findMany({
    where: { status: "pending", archivedAt: null, courseId: { in: manageableCourseIds } },
    orderBy: { submittedAt: "desc" },
    take: 500,
    select: {
      id: true,
      submittedAt: true,
      amount: true,
      student: { select: { name: true } },
      course: { select: { title: true } },
    },
  })
  return NextResponse.json({ requests: requests.map((request) => ({
    id: request.id,
    submittedAt: request.submittedAt.toISOString(),
    amount: Number(request.amount),
    studentName: request.student?.name ?? "Deleted student",
    courseTitle: request.course.title,
  })) }, { headers: { "Cache-Control": "no-store, max-age=0, must-revalidate" } })
}
