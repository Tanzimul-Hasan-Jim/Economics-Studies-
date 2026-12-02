import { getAssignments } from "@/lib/assignment-store"
import { readUsers } from "@/lib/auth"
import { getCourses } from "@/lib/course-store"
import { applyLatePenalty, getDeadlineTimestamp, getQuizDeadline, isSubmittedLate } from "@/lib/grading"
import { getCourseEnrollments } from "@/lib/learning"
import { getQuizAttempts } from "@/lib/quiz-store"

export type CourseLeaderboardRow = {
  userId: string
  name: string
  rank: number
  marks: number
  possibleMarks: number
  percentage: number
  lateSubmissions: number
  pendingGrades: number
}

export async function getCourseLeaderboard(courseId: string) {
  const [courses, enrollments, assignmentData, quizAttempts, users] = await Promise.all([
    getCourses(),
    getCourseEnrollments(courseId),
    getAssignments(),
    getQuizAttempts(),
    readUsers(),
  ])
  const course = courses.find((item) => item.id === courseId)
  if (!course) return null

  const studentNames = new Map(users.filter((user) => user.role === "STUDENT").map((user) => [user.id, user.name]))
  const rows = new Map<string, Omit<CourseLeaderboardRow, "rank" | "percentage">>()
  for (const enrollment of enrollments) {
    const name = studentNames.get(enrollment.userId)
    if (name && !rows.has(enrollment.userId)) {
      rows.set(enrollment.userId, {
        userId: enrollment.userId,
        name,
        marks: 0,
        possibleMarks: 0,
        lateSubmissions: 0,
        pendingGrades: 0,
      })
    }
  }

  const now = Date.now()
  const assignments = assignmentData.assignments.filter((assignment) =>
    assignment.courseId === courseId && (getDeadlineTimestamp(assignment.dueDate) ?? Infinity) <= now,
  )
  const submissionsByStudentAndAssignment = new Map(
    assignmentData.submissions
      .filter((submission) => assignments.some((assignment) => assignment.id === submission.assignmentId))
      .map((submission) => [`${submission.studentId}:${submission.assignmentId}`, submission]),
  )

  for (const assignment of assignments) {
    for (const row of rows.values()) {
      row.possibleMarks += assignment.maxMarks
      const submission = submissionsByStudentAndAssignment.get(`${row.userId}:${assignment.id}`)
      if (!submission) continue
      const isLate = submission.isLate ?? isSubmittedLate(submission.submittedAt, assignment.dueDate)
      if (isLate) row.lateSubmissions += 1
      if (submission.marks === null) {
        row.pendingGrades += 1
        continue
      }
      const marks = submission.isLate === undefined && isLate
        ? applyLatePenalty(submission.rawMarks ?? submission.marks, assignment.latePenaltyPercent)
        : submission.marks
      row.marks += marks
    }
  }

  const quizzes = (course.content ?? []).flatMap((module, weekIndex) => {
    if (!module.quiz) return []
    const deadline = getQuizDeadline(module.quiz)
    const deadlineTimestamp = getDeadlineTimestamp(deadline)
    if (deadlineTimestamp !== null && deadlineTimestamp > now) return []
    if (deadlineTimestamp === null && !module.quiz.practice) return []
    return [{ quiz: module.quiz, weekIndex, deadline }]
  })

  for (const { quiz, weekIndex, deadline } of quizzes) {
    for (const row of rows.values()) {
      row.possibleMarks += quiz.questions.length
      const attempt = quizAttempts.find((item) =>
        item.userId === row.userId && item.courseId === courseId && item.weekIndex === weekIndex,
      )
      if (!attempt?.submittedAt || attempt.score === undefined) continue
      const isLate = attempt.isLate ?? isSubmittedLate(attempt.submittedAt, deadline)
      if (isLate) row.lateSubmissions += 1
      const marks = attempt.isLate === undefined && isLate
        ? applyLatePenalty(attempt.rawScore ?? attempt.score, quiz.latePenaltyPercent ?? 10)
        : attempt.score
      row.marks += marks
    }
  }

  const ranked = [...rows.values()]
    .map((row) => ({
      ...row,
      percentage: row.possibleMarks ? Math.round(row.marks / row.possibleMarks * 10000) / 100 : 0,
    }))
    .sort((left, right) =>
      right.marks - left.marks ||
      right.percentage - left.percentage ||
      left.name.localeCompare(right.name),
    )

  let currentRank = 0
  let previousMarks: number | null = null
  const leaderboard = ranked.map((row, index) => {
    if (previousMarks === null || row.marks !== previousMarks) currentRank = index + 1
    previousMarks = row.marks
    return { ...row, rank: currentRank }
  })

  return {
    courseId: course.id,
    courseTitle: course.title,
    assessmentCount: assignments.length + quizzes.length,
    rows: leaderboard,
  }
}
