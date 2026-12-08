import { NextResponse } from "next/server"
import { z } from "zod"

import { getCurrentUser } from "@/lib/auth"
import { boundedJsonError, readBoundedJson } from "@/lib/request-guards"
import { omitKeys } from "@/lib/utils"
import { triggerDueCourseNotifications } from "@/lib/course-notifications"
import { getCourses, type CourseQuiz } from "@/lib/course-store"
import { getUserEnrollments } from "@/lib/learning"
import { getQuizAttempt, startQuizAttempt, submitQuizAttempt } from "@/lib/quiz-store"
import type { QuizAttempt } from "@/lib/quiz-store"
import { getQuizDeadline } from "@/lib/grading"

export const dynamic = "force-dynamic"
const submissionGraceMs = 5_000

const submissionSchema = z.object({
  action: z.enum(["start", "submit"]),
  answers: z.array(z.number().int()).optional(),
})

async function getQuizContext(courseId: string, weekIndexText: string) {
  const weekIndex = Number(weekIndexText)
  if (!Number.isSafeInteger(weekIndex) || weekIndex < 0) return null
  const course = (await getCourses()).find((item) => item.id === courseId)
  const courseModule = course?.content?.[weekIndex]
  if (!course || !courseModule?.quiz) return null
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())
  return { course, module: courseModule, quiz: courseModule.quiz, weekIndex, isAvailable: courseModule.quiz.practice === true || today >= courseModule.quiz.availableOn }
}

async function requireStudentEnrollment(userId: string, courseId: string) {
  return (await getUserEnrollments(userId)).some((enrollment) => enrollment.courseId === courseId)
}

function getAttemptQuiz(attempt: QuizAttempt | null, currentQuiz: CourseQuiz) {
  return attempt?.quizSnapshot ?? currentQuiz
}

function withoutQuizSnapshot(attempt: QuizAttempt | null) {
  if (!attempt) return null
  return omitKeys(attempt, ["quizSnapshot"])
}

function buildReview(quiz: Pick<CourseQuiz, "questions">, answers: number[]) {
  return quiz.questions.map((question, index) => {
    const selectedOption = answers[index] ?? -1
    return {
      prompt: question.prompt,
      localizedPrompt: question.localizedPrompt,
      options: question.options,
      localizedOptions: question.localizedOptions,
      selectedOption,
      correctOption: question.correctOption,
      explanation: question.explanation ?? "",
      localizedExplanation: question.localizedExplanation,
      stimulusImageUrl: question.stimulusImageUrl,
      isCorrect: selectedOption === question.correctOption,
    }
  })
}

function buildAttemptReview(attempt: QuizAttempt | null, quiz: Pick<CourseQuiz, "questions">) {
  return attempt?.submittedAt ? buildReview(quiz, attempt.answers ?? []) : null
}

function getSubmissionPolicy(quiz: CourseQuiz) {
  return {
    deadline: getQuizDeadline(quiz),
    latePenaltyPercent: quiz.latePenaltyPercent ?? 10,
  }
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ courseId: string; weekIndex: string }> },
) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to take this quiz." }, { status: 401 })
  if (user.role !== "STUDENT") return NextResponse.json({ error: "Student access required." }, { status: 403 })
  const { courseId, weekIndex: weekIndexText } = await params
  const context = await getQuizContext(courseId, weekIndexText)
  if (!context) return NextResponse.json({ error: "Quiz not found." }, { status: 404 })
  if (!(await requireStudentEnrollment(user.id, courseId))) return NextResponse.json({ error: "Enroll in this course to take its quiz." }, { status: 403 })
  let attempt = await getQuizAttempt(user.id, courseId, context.weekIndex)
  if (!context.isAvailable && !attempt) return NextResponse.json({ error: "This quiz is not open yet in Dhaka time." }, { status: 403 })
  let quiz = getAttemptQuiz(attempt, context.quiz)
  if (attempt && !attempt.submittedAt && Date.now() >= new Date(attempt.startedAt).getTime() + quiz.durationMinutes * 60_000 + submissionGraceMs) {
    attempt = await submitQuizAttempt(user.id, courseId, context.weekIndex, Array(quiz.questions.length).fill(-1), 0, getSubmissionPolicy(quiz))
    quiz = getAttemptQuiz(attempt, context.quiz)
    await triggerDueCourseNotifications(courseId)
  }
  const remainingMs = attempt && !attempt.submittedAt
    ? Math.max(0, new Date(attempt.startedAt).getTime() + quiz.durationMinutes * 60_000 - Date.now())
    : 0
  return NextResponse.json({
    quiz: { title: quiz.title, localizedTitle: quiz.localizedTitle, durationMinutes: quiz.durationMinutes, practice: quiz.practice ?? false, deadlineAt: getQuizDeadline(quiz), latePenaltyPercent: quiz.latePenaltyPercent ?? 10, questions: quiz.questions.map(({ prompt, localizedPrompt, options, localizedOptions, stimulusImageUrl }) => ({ prompt, localizedPrompt, options, localizedOptions, stimulusImageUrl })) },
    attempt: withoutQuizSnapshot(attempt),
    review: buildAttemptReview(attempt, quiz),
    remainingMs,
  })
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ courseId: string; weekIndex: string }> },
) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to take this quiz." }, { status: 401 })
  if (user.role !== "STUDENT") return NextResponse.json({ error: "Student access required." }, { status: 403 })
  const { courseId, weekIndex: weekIndexText } = await params
  const context = await getQuizContext(courseId, weekIndexText)
  if (!context) return NextResponse.json({ error: "Quiz not found." }, { status: 404 })
  if (!(await requireStudentEnrollment(user.id, courseId))) return NextResponse.json({ error: "Enroll in this course to take its quiz." }, { status: 403 })

  const body = await readBoundedJson(request, 32 * 1024)
  if (!body.ok) {
    const error = boundedJsonError(body)
    return NextResponse.json({ error: error.message }, { status: error.status })
  }
  const parsed = submissionSchema.safeParse(body.value)
  if (!parsed.success) return NextResponse.json({ error: "Invalid quiz request." }, { status: 400 })
  if (parsed.data.action === "start") {
    const existing = await getQuizAttempt(user.id, courseId, context.weekIndex)
    const existingQuiz = getAttemptQuiz(existing, context.quiz)
    if (existing?.submittedAt) {
      return NextResponse.json({
        error: "This quiz attempt has already been submitted. Retakes are not allowed.",
        attempt: withoutQuizSnapshot(existing),
        review: buildAttemptReview(existing, existingQuiz),
      }, { status: 409 })
    }
    if (!context.isAvailable && !existing) return NextResponse.json({ error: "This quiz is not open yet in Dhaka time." }, { status: 403 })
    const attempt = await startQuizAttempt(user.id, courseId, context.weekIndex, context.quiz)
    return NextResponse.json({ attempt: withoutQuizSnapshot(attempt) })
  }

  const attempt = await getQuizAttempt(user.id, courseId, context.weekIndex)
  if (!attempt) return NextResponse.json({ error: "Start the quiz before submitting answers." }, { status: 409 })
  const quiz = getAttemptQuiz(attempt, context.quiz)
  if (attempt.submittedAt) {
    return NextResponse.json({
      error: "This quiz attempt has already been submitted. Retakes are not allowed.",
      attempt: withoutQuizSnapshot(attempt),
      review: buildAttemptReview(attempt, quiz),
    }, { status: 409 })
  }
  const deadline = new Date(attempt.startedAt).getTime() + quiz.durationMinutes * 60_000
  const isExpired = Date.now() >= deadline + submissionGraceMs
  if (parsed.data.answers && (parsed.data.answers.length > quiz.questions.length ||
    parsed.data.answers.some((answer, index) => answer < -1 || answer >= quiz.questions[index].options.length))) {
    return NextResponse.json({ error: "One or more selected answers are invalid." }, { status: 400 })
  }
  if (!isExpired && (!parsed.data.answers || parsed.data.answers.length !== quiz.questions.length ||
    parsed.data.answers.some((answer) => answer < 0))) {
    return NextResponse.json({ error: "Answer every question before submitting." }, { status: 400 })
  }

  const answers = quiz.questions.map((_, index) => parsed.data.answers?.[index] ?? -1)
  const rawScore = answers.reduce((total, answer, index) => total + Number(answer === quiz.questions[index].correctOption), 0)
  const savedAttempt = await submitQuizAttempt(user.id, courseId, context.weekIndex, answers, rawScore, getSubmissionPolicy(quiz))
  if (!savedAttempt) return NextResponse.json({ error: "Quiz attempt could not be saved." }, { status: 409 })
  await triggerDueCourseNotifications(courseId)
  return NextResponse.json({
    attempt: withoutQuizSnapshot(savedAttempt),
    review: buildAttemptReview(savedAttempt, quiz),
  })
}
