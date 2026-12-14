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

function containsExplicitUnpublishedMarker(course: SitemapCourseRecord) {
  const text = normalizeComparisonText(`${course.title ?? ""} ${course.shortDescription ?? ""} ${course.description ?? ""}`)
  const bengaliDraftMarker = normalizeComparisonText("প্রকাশের আগে অ্যাডমিন থেকে শিক্ষক, মূল্য ও ব্যাচের তথ্য নিশ্চিত করুন")
  const englishDraftMarker = /before publishing.{0,120}(?:confirm|verify).{0,120}(?:teacher|instructor).{0,80}price.{0,80}batch/i
  return text.includes(bengaliDraftMarker) || englishDraftMarker.test(text)
}

/** A demo-like ID is insufficient evidence; explicit draft copy or matching fixture content is. */
export function isKnownSyntheticCourse<T extends SitemapCourseRecord>(course: T, fixtures: readonly SitemapCourseRecord[]) {
  if (containsExplicitUnpublishedMarker(course)) return true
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
