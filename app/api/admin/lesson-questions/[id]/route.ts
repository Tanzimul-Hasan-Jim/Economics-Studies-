import { NextResponse } from "next/server"
import { z } from "zod"

import { getCurrentUser } from "@/lib/auth"
import { triggerDueCourseNotifications } from "@/lib/course-notifications"
import { getAnsweredLessonQuestionExpiry } from "@/lib/lesson-questions"
import { deleteExpiredLessonQuestions } from "@/lib/lesson-questions"
import { prisma } from "@/lib/prisma"

const answerSchema = z.object({
  answer: z.string().trim().min(1).max(4000),
})

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to answer lesson questions." }, { status: 401 })
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })

  const { id } = await params
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "Choose a valid question." }, { status: 400 })
  const parsed = answerSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Write an answer before sending.", issues: parsed.error.issues.map((issue) => ({ path: issue.path, message: issue.message })) }, { status: 400 })
  }

  const now = new Date()
  await deleteExpiredLessonQuestions(now)
  const manageableCourses = await prisma.course.findMany({
    where: { ownerId: user.id },
    select: { id: true },
  })
  const updated = await prisma.lessonQuestion.updateMany({
    where: { id, courseId: { in: manageableCourses.map((course) => course.id) }, answeredAt: null, expiresAt: { gt: now } },
    data: {
      answer: parsed.data.answer,
      answeredAt: now,
      expiresAt: getAnsweredLessonQuestionExpiry(now),
    },
  })
  if (!updated.count) return NextResponse.json({ error: "This question has expired or has already been answered." }, { status: 409 })

  await triggerDueCourseNotifications()
  return NextResponse.json({ success: true, answeredAt: now.toISOString(), expiresAt: getAnsweredLessonQuestionExpiry(now).toISOString() })
}
