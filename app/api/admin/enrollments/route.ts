import { NextResponse } from "next/server"
import { z } from "zod"

import { getCurrentUser } from "@/lib/auth"
import { enrollUser, getUserEnrollments, removeUserEnrollment } from "@/lib/learning"
import { getCourses } from "@/lib/course-store"
import { readUsers } from "@/lib/auth"

export const dynamic = "force-dynamic"

async function requireAdmin() {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 })
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  return null
}

export async function GET() {
  const denied = await requireAdmin()
  if (denied) return denied
  const admin = await getCurrentUser()
  const [users, courses] = await Promise.all([readUsers(), getCourses()])
  const manageableCourses = courses.filter((course) => !course.ownerId || course.ownerId === admin?.id)
  const records = await Promise.all(users.filter((user) => user.role === "STUDENT").map(async (user) =>
    (await getUserEnrollments(user.id)).filter((enrollment) => manageableCourses.some((course) => course.id === enrollment.courseId)).map((enrollment) => ({
      ...enrollment,
      studentName: user.name,
      studentEmail: user.email,
      courseTitle: courses.find((course) => course.id === enrollment.courseId)?.title ?? "Deleted course",
    })),
  ))
  return NextResponse.json(records.flat())
}

export async function POST(request: Request) {
  const denied = await requireAdmin()
  if (denied) return denied
  const admin = await getCurrentUser()
  const parsed = z.object({ userId: z.string().min(1), courseId: z.string().min(1) }).safeParse(await request.json())
  if (!parsed.success) return NextResponse.json({ error: "Choose a student and course." }, { status: 400 })
  const [users, courses] = await Promise.all([readUsers(), getCourses()])
  const student = users.find((user) => user.id === parsed.data.userId && user.role === "STUDENT")
  if (!student) return NextResponse.json({ error: "Student not found." }, { status: 404 })
  if (!courses.some((course) => course.id === parsed.data.courseId && (!course.ownerId || course.ownerId === admin?.id))) return NextResponse.json({ error: "Course not found." }, { status: 404 })
  return NextResponse.json(await enrollUser(student.id, parsed.data.courseId), { status: 201 })
}

export async function DELETE(request: Request) {
  const denied = await requireAdmin()
  if (denied) return denied
  const admin = await getCurrentUser()
  const parsed = z.object({ userId: z.string().min(1), courseId: z.string().min(1) }).safeParse(await request.json())
  if (!parsed.success) return NextResponse.json({ error: "Choose an enrollment to remove." }, { status: 400 })
  if (!(await getCourses()).some((course) => course.id === parsed.data.courseId && (!course.ownerId || course.ownerId === admin?.id))) return NextResponse.json({ error: "Course not found." }, { status: 404 })
  await removeUserEnrollment(parsed.data.userId, parsed.data.courseId)
  return NextResponse.json({ success: true })
}
