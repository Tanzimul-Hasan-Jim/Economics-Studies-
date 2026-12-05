import { NextResponse } from "next/server"

import { getCurrentUser } from "@/lib/auth"
import { deleteExpiredLessonQuestions } from "@/lib/lesson-questions"
import { prisma } from "@/lib/prisma"

export async function GET() {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to view lesson questions." }, { status: 401 })
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })

  const now = new Date()
  const courses = await prisma.course.findMany({
    where: { OR: [{ ownerId: user.id }, { ownerId: null }] },
    select: { id: true },
  })
  await deleteExpiredLessonQuestions(now)
  const questions = await prisma.lessonQuestion.findMany({
    where: { courseId: { in: courses.map((course) => course.id) }, answeredAt: null, expiresAt: { gt: now } },
    orderBy: { createdAt: "asc" },
    include: {
      course: { select: { title: true } },
      student: { select: { name: true } },
    },
  })

  return NextResponse.json({
    questions: questions.map((question) => ({
      id: question.id,
      courseId: question.courseId,
      courseTitle: question.course.title,
      lessonId: question.lessonId,
      lessonTitle: question.lessonTitle,
      studentName: question.student.name,
      question: question.question,
      createdAt: question.createdAt.toISOString(),
      expiresAt: question.expiresAt.toISOString(),
    })),
  })
}
