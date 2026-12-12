import crypto from "node:crypto"
import { NextResponse } from "next/server"
import { z } from "zod"

import { getCurrentUser, readUsers } from "@/lib/auth"
import { dispatchDueCourseNotifications } from "@/lib/course-notifications"
import { getCourses } from "@/lib/course-store"
import { prisma } from "@/lib/prisma"
import { smtpConfigured } from "@/lib/email"

export const dynamic = "force-dynamic"

const createNoticeSchema = z.object({
  courseId: z.string().trim().min(1).max(120),
  audience: z.enum(["course", "student"]),
  studentId: z.string().uuid().optional(),
  titleEn: z.string().trim().max(200),
  titleBn: z.string().trim().max(200),
  messageEn: z.string().trim().max(2000),
  messageBn: z.string().trim().max(2000),
}).superRefine((value, context) => {
  if (!(value.titleEn || value.titleBn)) context.addIssue({ code: "custom", message: "Enter a notice title in English or Bengali." })
  if (!(value.messageEn || value.messageBn)) context.addIssue({ code: "custom", message: "Enter a notice message in English or Bengali." })
  if (value.audience === "student" && !value.studentId) context.addIssue({ code: "custom", message: "Choose a student for an individual notice." })
})

async function requireAdmin() {
  const user = await getCurrentUser()
  if (!user) return { error: NextResponse.json({ error: "Sign in to continue." }, { status: 401 }) }
  if (user.role !== "ADMIN") return { error: NextResponse.json({ error: "Administrator access required." }, { status: 403 }) }
  return { user }
}

export async function GET() {
  const auth = await requireAdmin()
  if (auth.error) return auth.error
  const [allCourses, users] = await Promise.all([getCourses(), readUsers()])
  const courses = allCourses.filter((course) => course.ownerId === auth.user.id)
  if (!courses.length) return NextResponse.json({ courses: [] })

  const enrollments = await prisma.enrollment.findMany({
    where: { courseId: { in: courses.map((course) => course.id) } },
    select: { courseId: true, userId: true },
  })
  const userById = new Map(users.filter((user) => user.role === "STUDENT").map((user) => [user.id, user]))
  const enrolledByCourse = new Map<string, Array<{ id: string; name: string; email: string }>>()
  for (const enrollment of enrollments) {
    const student = userById.get(enrollment.userId)
    if (!student) continue
    const students = enrolledByCourse.get(enrollment.courseId) ?? []
    students.push({ id: student.id, name: student.name, email: student.email })
    enrolledByCourse.set(enrollment.courseId, students)
  }

  return NextResponse.json({
    courses: courses.map((course) => ({ id: course.id, title: course.title, students: enrolledByCourse.get(course.id) ?? [] })),
  })
}

export async function POST(request: Request) {
  const auth = await requireAdmin()
  if (auth.error) return auth.error
  const parsed = createNoticeSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Enter a valid notice.", issues: parsed.error.issues.map((issue) => ({ path: issue.path, message: issue.message })) }, { status: 400 })

  const [courses, users] = await Promise.all([getCourses(), readUsers()])
  const course = courses.find((item) => item.id === parsed.data.courseId && item.ownerId === auth.user.id)
  if (!course) return NextResponse.json({ error: "Course not found." }, { status: 404 })

  const enrollments = await prisma.enrollment.findMany({
    where: {
      courseId: course.id,
      ...(parsed.data.audience === "student" ? { userId: parsed.data.studentId } : {}),
    },
    select: { userId: true },
  })
  const studentIds = [...new Set(enrollments
    .map((item) => item.userId)
    .filter((id) => users.some((user) => user.id === id && user.role === "STUDENT")))]
  if (parsed.data.audience === "student" && !studentIds.includes(parsed.data.studentId!)) {
    return NextResponse.json({ error: "Choose a student enrolled in this course." }, { status: 404 })
  }
  if (!studentIds.length) return NextResponse.json({ error: "There are no enrolled students to notify." }, { status: 409 })

  const now = new Date()
  const notices = studentIds.map((userId) => ({
    id: crypto.randomUUID(),
    userId,
    courseId: course.id,
    kind: "notice",
    title: parsed.data.titleEn || parsed.data.titleBn,
    message: JSON.stringify({
      format: "localized-urgent-notice-v1",
      title: { en: parsed.data.titleEn, bn: parsed.data.titleBn },
      message: { en: parsed.data.messageEn, bn: parsed.data.messageBn },
    }),
    href: `/courses/${encodeURIComponent(course.id)}`,
    availableAt: now,
  }))

  await prisma.studentNotification.createMany({ data: notices })

  let emailSent = 0
  let emailWarning = ""
  if (!smtpConfigured()) {
    emailWarning = "Notice saved for in-app notifications, but SMTP email is not configured."
  } else {
    try {
      const result = await dispatchDueCourseNotifications({
        courseId: course.id,
        recipientIds: studentIds,
        eventIds: notices.map((notice) => notice.id),
      })
      emailSent = result.sent
    } catch (error) {
      console.error("Urgent course notice email dispatch failed.", error)
      emailWarning = "Notice saved for in-app notifications, but one or more emails could not be sent."
    }
  }

  return NextResponse.json({ success: true, recipients: studentIds.length, emailSent, emailWarning }, { status: 201 })
}
