import { NextResponse } from "next/server"
import { z } from "zod"

import { getCurrentUser, readUsers, verifyPassword } from "@/lib/auth"
import { triggerDueCourseNotifications } from "@/lib/course-notifications"
import { getCourses } from "@/lib/course-store"
import { enrollUser, getCourseLessons, getUserEnrollments } from "@/lib/learning"
import { calculateCourseProgress } from "@/lib/course-progress"
import { prisma } from "@/lib/prisma"
import { revalidateYoutubeCommunityStatistics } from "@/lib/youtube-community-cache"

export const dynamic = "force-dynamic"

const REMOVAL_LOG_KEY = "course-enrollment-removals"

export type EnrollmentRemovalRecord = {
  id: string
  userId: string
  studentName: string
  studentEmail: string
  courseId: string
  courseTitle: string
  removedById: string
  removedByName: string
  message: string
  removedAt: string
}

async function readRemovalLog(): Promise<EnrollmentRemovalRecord[]> {
  const row = await prisma.siteSetting.findUnique({ where: { key: REMOVAL_LOG_KEY } })
  return Array.isArray(row?.value) ? (row.value as EnrollmentRemovalRecord[]) : []
}

async function requireAdmin() {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 })
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  return null
}

export async function GET(request: Request) {
  const denied = await requireAdmin()
  if (denied) return denied
  const admin = await getCurrentUser()
  const [users, courses] = await Promise.all([readUsers(), getCourses()])
  const manageableCourses = courses.filter((course) => course.ownerId === admin?.id)
  const manageableIds = new Set(manageableCourses.map((course) => course.id))
  const lessonsByCourseId = new Map(manageableCourses.map((course) => [course.id, getCourseLessons(course.id, true)]))
  const records = await Promise.all(users.filter((user) => user.role === "STUDENT").map(async (user) =>
    Promise.all((await getUserEnrollments(user.id)).filter((enrollment) => manageableIds.has(enrollment.courseId)).map(async (enrollment) => {
      const course = courses.find((item) => item.id === enrollment.courseId)
      const lessons = await lessonsByCourseId.get(enrollment.courseId)!
      return {
        ...enrollment,
        ...calculateCourseProgress(enrollment.completedLessonIds, lessons),
        studentName: user.name,
        studentEmail: user.email,
        courseTitle: course?.title ?? "Deleted course",
      }
    })),
  ))
  const enrollments = records.flat()
  if (new URL(request.url).searchParams.get("include") === "removals") {
    const removals = (await readRemovalLog()).filter((item) => manageableIds.has(item.courseId))
    return NextResponse.json({ enrollments, removals })
  }
  return NextResponse.json(enrollments)
}

export async function POST(request: Request) {
  const denied = await requireAdmin()
  if (denied) return denied
  const admin = await getCurrentUser()
  const parsed = z.object({ userId: z.string().min(1), courseId: z.string().min(1) }).safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: "Choose a student and course.", issues: parsed.error.issues.map((issue) => ({ path: issue.path, message: issue.message })) }, { status: 400 })
  const [users, courses] = await Promise.all([readUsers(), getCourses()])
  const student = users.find((user) => user.id === parsed.data.userId && user.role === "STUDENT")
  if (!student) return NextResponse.json({ error: "Student not found." }, { status: 404 })
  if (!courses.some((course) => course.id === parsed.data.courseId && course.ownerId === admin?.id)) return NextResponse.json({ error: "Course not found." }, { status: 404 })
  const enrollment = await enrollUser(student.id, parsed.data.courseId)
  await triggerDueCourseNotifications({ courseId: parsed.data.courseId, recipientId: student.id })
  return NextResponse.json(enrollment, { status: 201 })
}

export async function DELETE(request: Request) {
  const denied = await requireAdmin()
  if (denied) return denied
  const admin = await getCurrentUser()
  if (!admin) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 })

  const parsed = z.object({
    userId: z.string().min(1),
    courseId: z.string().min(1),
    password: z.string().min(1, "Enter your instructor password to remove this student."),
  }).safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Enter your instructor password to remove this student.", issues: parsed.error.issues.map((issue) => ({ path: issue.path, message: issue.message })) }, { status: 400 })

  const instructor = await prisma.user.findUnique({
    where: { id: admin.id },
    select: { id: true, name: true, role: true, passwordHash: true },
  })
  if (!instructor || instructor.role !== "ADMIN" || !(await verifyPassword(parsed.data.password, instructor.passwordHash))) {
    return NextResponse.json({ error: "Incorrect instructor password. Student was not removed." }, { status: 403 })
  }

  const [courses, users] = await Promise.all([getCourses(), readUsers()])
  const course = courses.find((item) => item.id === parsed.data.courseId && item.ownerId === admin.id)
  if (!course) return NextResponse.json({ error: "Course not found." }, { status: 404 })
  const student = users.find((user) => user.id === parsed.data.userId && user.role === "STUDENT")
  if (!student) return NextResponse.json({ error: "Student not found." }, { status: 404 })

  const removedAt = new Date()
  const removedByMessage = `Removed by ${instructor.name} instructor`
  const removalRecord: EnrollmentRemovalRecord = {
    id: crypto.randomUUID(),
    userId: student.id,
    studentName: student.name,
    studentEmail: student.email,
    courseId: course.id,
    courseTitle: course.title,
    removedById: instructor.id,
    removedByName: instructor.name,
    message: removedByMessage,
    removedAt: removedAt.toISOString(),
  }
  const removed = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM enrollments WHERE user_id = ${student.id}::uuid AND course_id = ${course.id} FOR UPDATE`
    const enrollment = await tx.enrollment.findUnique({ where: { userId_courseId: { userId: student.id, courseId: course.id } }, select: { id: true } })
    if (!enrollment) return false
    await tx.enrollment.delete({ where: { id: enrollment.id } })
    await tx.studentNotification.create({
      data: {
        id: `enrollment-removed:${course.id}:${student.id}:${removedAt.getTime()}`,
        userId: student.id,
        courseId: course.id,
        kind: "course",
        title: `Removed from ${course.title}`,
        message: `${removedByMessage}. You no longer have access to ${course.title}.`,
        href: `/courses/${encodeURIComponent(course.id)}`,
        availableAt: removedAt,
      },
    })
    await tx.$queryRaw<Array<{ locked: boolean }>>`SELECT pg_advisory_xact_lock(824358, hashtext(${REMOVAL_LOG_KEY})) IS NULL AS locked`
    const setting = await tx.siteSetting.findUnique({ where: { key: REMOVAL_LOG_KEY } })
    const prior = Array.isArray(setting?.value) ? setting.value as EnrollmentRemovalRecord[] : []
    const updated = [removalRecord, ...prior]
    await tx.siteSetting.upsert({
      where: { key: REMOVAL_LOG_KEY },
      create: { key: REMOVAL_LOG_KEY, value: updated },
      update: { value: updated },
    })
    return true
  })
  if (!removed) return NextResponse.json({ error: "Enrollment not found." }, { status: 404 })
  revalidateYoutubeCommunityStatistics()
  await triggerDueCourseNotifications({ recipientId: student.id })

  return NextResponse.json({ success: true, message: removedByMessage })
}
