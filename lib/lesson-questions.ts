import { prisma } from "@/lib/prisma"

const hourInMilliseconds = 60 * 60 * 1000

export function getUnansweredLessonQuestionExpiry(createdAt: Date) {
  return new Date(createdAt.getTime() + 48 * hourInMilliseconds)
}

export function getAnsweredLessonQuestionExpiry(answeredAt: Date) {
  return new Date(answeredAt.getTime() + 24 * hourInMilliseconds)
}

export async function deleteExpiredLessonQuestions(now = new Date()) {
  const result = await prisma.lessonQuestion.deleteMany({
    where: { expiresAt: { lte: now } },
  })
  return result.count
}
