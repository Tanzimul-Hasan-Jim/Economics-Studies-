import { NextResponse } from "next/server"
import { z } from "zod"

import { getCurrentUser } from "@/lib/auth"
import { boundedJsonError, readBoundedJson } from "@/lib/request-guards"
import { deleteExpiredLessonQuestions, getUnansweredLessonQuestionExpiry } from "@/lib/lesson-questions"
import { getCourseLessons, getUserEnrollments } from "@/lib/learning"
import { prisma } from "@/lib/prisma"
import { getCourses } from "@/lib/course-store"
import { triggerDueCourseNotifications } from "@/lib/course-notifications"

const questionSchema = z.object({
  question: z.string().trim().min(5).max(2000),
})

async function authorizeLessonQuestions(courseId: string, lessonId: string) {
  const user = await getCurrentUser()
  if (!user) return { response: NextResponse.json({ error: "Sign in to ask a lesson question." }, { status: 401 }) }
  if (user.role !== "ADMIN" && user.role !== "STUDENT") {
    return { response: NextResponse.json({ error: "Student or administrator access required." }, { status: 403 }) }
  }

  if (user.role === "ADMIN" && !(await getCourses()).some((course) => course.id === courseId && course.ownerId === user.id)) {
    return { response: NextResponse.json({ error: "This course is managed by another instructor." }, { status: 404 }) }
  }

  const lesson = (await getCourseLessons(courseId)).find((item) => item.id === lessonId)
  if (!lesson) return { response: NextResponse.json({ error: "This lesson is unavailable." }, { status: 404 }) }
  if (user.role === "STUDENT" && !(await getUserEnrollments(user.id)).some((item) => item.courseId === courseId)) {
    return { response: NextResponse.json({ error: "Enroll in this course to view lesson questions." }, { status: 403 }) }
  }

  return { user, lesson }
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ courseId: string; lessonId: string }> },
) {
  const { courseId, lessonId } = await params
  const access = await authorizeLessonQuestions(courseId, lessonId)
  if ("response" in access) return access.response

  const now = new Date()
  await deleteExpiredLessonQuestions(now)
  const questions = await prisma.lessonQuestion.findMany({
    where: {
      courseId,
      lessonId,
      expiresAt: { gt: now },
      ...(access.user.role === "STUDENT" ? { studentId: access.user.id } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 30,
    select: { id: true, question: true, answer: true, createdAt: true, answeredAt: true, expiresAt: true },
  })

  return NextResponse.json({
    questions: questions.map((question) => ({
      ...question,
      createdAt: question.createdAt.toISOString(),
      answeredAt: question.answeredAt?.toISOString() ?? null,
      expiresAt: question.expiresAt.toISOString(),
    })),
  })
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ courseId: string; lessonId: string }> },
) {
  const { courseId, lessonId } = await params
  const access = await authorizeLessonQuestions(courseId, lessonId)
  if ("response" in access) return access.response
  if (access.user.role !== "STUDENT") {
    return NextResponse.json({ error: "Only enrolled students can ask lesson questions." }, { status: 403 })
  }

  const body = await readBoundedJson(request, 4 * 1024)
  if (!body.ok) {
    const error = boundedJsonError(body)
    return NextResponse.json({ error: error.message }, { status: error.status })
  }
  const parsed = questionSchema.safeParse(body.value)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Write a question before sending.", issues: parsed.error.issues.map((issue) => ({ path: issue.path, message: issue.message })) }, { status: 400 })
  }

  const now = new Date()
  await deleteExpiredLessonQuestions(now)
  const activeQuestionCount = await prisma.lessonQuestion.count({
    where: { studentId: access.user.id, courseId, expiresAt: { gt: now } },
  })
  if (activeQuestionCount >= 10) {
    return NextResponse.json({ error: "You can have up to 10 active questions per course. Wait for older questions to expire." }, { status: 429 })
  }

  const question = await prisma.lessonQuestion.create({
    data: {
      courseId,
      lessonId,
      lessonTitle: access.lesson.title,
      studentId: access.user.id,
      question: parsed.data.question,
      expiresAt: getUnansweredLessonQuestionExpiry(now),
    },
    select: { id: true, question: true, answer: true, createdAt: true, answeredAt: true, expiresAt: true },
  })
  await triggerDueCourseNotifications(courseId)

  return NextResponse.json({
    question: {
      ...question,
      createdAt: question.createdAt.toISOString(),
      answeredAt: null,
      expiresAt: question.expiresAt.toISOString(),
    },
  }, { status: 201 })
}
