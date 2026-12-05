export function calculateCourseProgress(completedLessonIds: string[], lessons: Array<{ id: string }>) {
  const completed = new Set(completedLessonIds)
  const completedLessonCount = lessons.reduce((count, lesson) => count + Number(completed.has(lesson.id)), 0)
  const totalLessonCount = lessons.length
  return {
    completedLessonCount,
    totalLessonCount,
    progressPercent: totalLessonCount ? Math.round(completedLessonCount / totalLessonCount * 100) : 0,
  }
}
