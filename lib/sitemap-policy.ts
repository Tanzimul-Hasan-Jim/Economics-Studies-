export type SitemapCourseRecord = {
  id: string
  title?: string
  shortDescription?: string
  description?: string
  published?: boolean
  deletedAt?: Date | string | null
  artworkVersion?: string
}

function normalizeComparisonText(value: string | undefined) {
  return (value ?? "").normalize("NFKC").replace(/\s+/gu, " ").trim().toLocaleLowerCase()
}

/** A demo-like ID is insufficient evidence: match the known fixture's actual content too. */
export function isKnownSyntheticCourse<T extends SitemapCourseRecord>(course: T, fixtures: readonly SitemapCourseRecord[]) {
  const fixture = fixtures.find((item) => item.id === course.id)
  if (!fixture) return false
  const sameTitle = normalizeComparisonText(course.title) !== "" && normalizeComparisonText(course.title) === normalizeComparisonText(fixture.title)
  const sameShortDescription = normalizeComparisonText(course.shortDescription) !== "" && normalizeComparisonText(course.shortDescription) === normalizeComparisonText(fixture.shortDescription)
  const sameDescription = normalizeComparisonText(course.description) !== "" && normalizeComparisonText(course.description) === normalizeComparisonText(fixture.description)
  return sameTitle && (sameShortDescription || sameDescription)
}

/** Apply visibility and content-confirmed synthetic rules before a course reaches XML. */
export function selectIndexableCourses<T extends SitemapCourseRecord>(courses: T[], syntheticCourseFixtures: readonly SitemapCourseRecord[]) {
  return courses.filter((course) => course.published !== false && !course.deletedAt && !isKnownSyntheticCourse(course, syntheticCourseFixtures))
}

/** Return only valid provider timestamps; never substitute the current build time. */
export function validSitemapLastModified(value: Date | string | null | undefined): Date | undefined {
  if (!value) return undefined
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? undefined : date
}
