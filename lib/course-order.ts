type PrioritizedCourse = { featuredOrder?: number }

export function orderCoursesByFeaturedPosition<T extends PrioritizedCourse>(
  courses: T[],
  compare?: (a: T, b: T) => number,
): T[] {
  const baseOrder = [...courses]
  if (compare) baseOrder.sort(compare)

  const positions: Array<T | undefined> = Array.from({ length: baseOrder.length })
  const rankedCourses = baseOrder
    .filter((course) => Number.isSafeInteger(course.featuredOrder) && (course.featuredOrder ?? 0) > 0)
    .sort((a, b) => (a.featuredOrder ?? 0) - (b.featuredOrder ?? 0))
  const placedCourses = new Set<T>()

  for (const course of rankedCourses) {
    const requestedPosition = Math.min((course.featuredOrder ?? 1) - 1, positions.length - 1)
    let position = requestedPosition
    while (position < positions.length && positions[position]) position += 1
    if (position >= positions.length) {
      position = positions.length - 1
      while (position >= 0 && positions[position]) position -= 1
    }
    if (position >= 0) {
      positions[position] = course
      placedCourses.add(course)
    }
  }

  let nextCourseIndex = 0
  return positions.map((course) => {
    if (course) return course
    while (placedCourses.has(baseOrder[nextCourseIndex])) nextCourseIndex += 1
    const nextCourse = baseOrder[nextCourseIndex]
    nextCourseIndex += 1
    return nextCourse
  })
}
