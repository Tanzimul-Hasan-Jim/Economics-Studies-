import type { CourseQuiz } from "@/lib/course-store"
import { applyLatePenalty, isSubmittedLate } from "@/lib/grading"
import { prisma } from "@/lib/prisma"

export type QuizAttempt = {
  userId: string
  courseId: string
  weekIndex: number
  startedAt: string
  submittedAt?: string
  answers?: number[]
  score?: number
  rawScore?: number
  isLate?: boolean
  latePenaltyPercent?: number
  totalQuestions: number
  quizSnapshot?: Pick<CourseQuiz, "title" | "localizedTitle" | "availableOn" | "deadlineAt" | "latePenaltyPercent" | "durationMinutes" | "practice" | "questions">
}

type QuizAttemptRow = NonNullable<Awaited<ReturnType<typeof prisma.quizAttempt.findFirst>>>
const toQuizAttempt = (row: QuizAttemptRow): QuizAttempt => ({
  ...row,
  startedAt: row.startedAt.toISOString(),
  submittedAt: row.submittedAt?.toISOString(),
  score: row.score ?? undefined,
  rawScore: row.rawScore ?? undefined,
  latePenaltyPercent: row.latePenaltyPercent ?? undefined,
  quizSnapshot: (row.quizSnapshot ?? undefined) as QuizAttempt["quizSnapshot"],
})

export async function getQuizAttempt(userId: string, courseId: string, weekIndex: number) {
  const row = await prisma.quizAttempt.findUnique({ where: { userId_courseId_weekIndex: { userId, courseId, weekIndex } } })
  return row ? toQuizAttempt(row) : null
}

export async function getQuizAttempts() {
  return (await prisma.quizAttempt.findMany()).map(toQuizAttempt)
}

export async function startQuizAttempt(
  userId: string,
  courseId: string,
  weekIndex: number,
  quizSnapshot: Pick<CourseQuiz, "title" | "localizedTitle" | "availableOn" | "deadlineAt" | "latePenaltyPercent" | "durationMinutes" | "practice" | "questions">,
) {
  try {
    return toQuizAttempt(await prisma.quizAttempt.create({ data: { userId, courseId, weekIndex, startedAt: new Date(), totalQuestions: quizSnapshot.questions.length, quizSnapshot: quizSnapshot as never } }))
  } catch (error) {
    if ((error as { code?: string }).code !== "P2002") throw error
    const existing = await getQuizAttempt(userId, courseId, weekIndex)
    if (!existing) throw error
    return existing
  }
}

export async function submitQuizAttempt(
  userId: string,
  courseId: string,
  weekIndex: number,
  answers: number[],
  rawScore: number,
  policy: { deadline: string; latePenaltyPercent: number },
) {
  const where = { userId_courseId_weekIndex: { userId, courseId, weekIndex } }
  const attempt = await prisma.quizAttempt.findUnique({ where })
  if (!attempt) return null
  if (attempt.submittedAt) return toQuizAttempt(attempt)
  const submittedAt = new Date()
  const isLate = isSubmittedLate(submittedAt.toISOString(), policy.deadline)
  await prisma.quizAttempt.updateMany({ where: { ...where.userId_courseId_weekIndex, submittedAt: null }, data: {
    answers, score: applyLatePenalty(rawScore, isLate ? policy.latePenaltyPercent : 0), rawScore,
    isLate, latePenaltyPercent: policy.latePenaltyPercent, submittedAt,
  } })
  return toQuizAttempt(await prisma.quizAttempt.findUniqueOrThrow({ where }))
}
