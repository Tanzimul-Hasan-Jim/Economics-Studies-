type QuizQuestionSnapshot = {
  prompt: string
  localizedPrompt?: unknown
  options: string[]
  localizedOptions?: unknown
  correctOption: number
  explanation?: string
  localizedExplanation?: unknown
  stimulusImageUrl?: string
}

type QuizSnapshot = {
  title: string
  localizedTitle?: unknown
  availableOn: string
  deadlineAt?: string
  durationMinutes: number
  practice?: boolean
  latePenaltyPercent?: number
  questions: QuizQuestionSnapshot[]
}

type CurriculumModule = { quiz?: QuizSnapshot }

function quizFingerprint(quiz?: QuizSnapshot) {
  if (!quiz) return "none"
  return JSON.stringify([
    quiz.title, quiz.localizedTitle ?? null, quiz.availableOn, quiz.deadlineAt ?? null,
    quiz.durationMinutes, quiz.practice ?? false, quiz.latePenaltyPercent ?? 0,
    quiz.questions.map((question) => [question.prompt, question.localizedPrompt ?? null, question.options,
      question.localizedOptions ?? null, question.correctOption, question.explanation ?? "",
      question.localizedExplanation ?? null, question.stimulusImageUrl ?? null]),
  ])
}

/** A weekIndex-bound quiz attempt must not silently point to a different quiz. */
export function hasChangedAttemptedQuiz(
  previousContent: CurriculumModule[],
  nextContent: CurriculumModule[],
  attemptedWeekIndexes: number[],
) {
  return attemptedWeekIndexes.some((weekIndex) =>
    quizFingerprint(previousContent[weekIndex]?.quiz) !== quizFingerprint(nextContent[weekIndex]?.quiz),
  )
}
