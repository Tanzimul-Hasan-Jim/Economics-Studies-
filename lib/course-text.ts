import type { LocalizedText } from "@/lib/i18n/types"

type CourseTextField = "title" | "category" | "description" | "shortDescription" | "batch"
type LocalizedCourseTextField = "title" | "category" | "description" | "shortDescription" | "batchName"
type LocalizedCourseText = Partial<Record<LocalizedCourseTextField, LocalizedText>> & { version: 1 }

const localizedFields: Record<CourseTextField, LocalizedCourseTextField> = {
  title: "title",
  category: "category",
  description: "description",
  shortDescription: "shortDescription",
  batch: "batchName",
}

export function synchronizeCourseText(
  input: Record<CourseTextField, string> & { localized?: Partial<Record<LocalizedCourseTextField, LocalizedText>> },
  existing?: { localized?: Partial<Record<LocalizedCourseTextField, LocalizedText>> },
) {
  const localized: LocalizedCourseText = { version: 1, ...existing?.localized, ...input.localized }
  const canonical = {} as Record<CourseTextField, string>

  for (const baseField of Object.keys(localizedFields) as CourseTextField[]) {
    const localizedField = localizedFields[baseField]
    const baseValue = input[baseField].trim()
    const supplied = input.localized?.[localizedField]
    const previous = existing?.localized?.[localizedField]
    const english = supplied && Object.hasOwn(supplied, "en")
      ? supplied.en?.trim() || ""
      : baseValue || previous?.en?.trim() || ""
    const bengali = supplied && Object.hasOwn(supplied, "bn")
      ? supplied.bn?.trim() || ""
      : previous?.bn?.trim() || ""

    localized[localizedField] = {
      ...(english ? { en: english } : {}),
      ...(bengali ? { bn: bengali } : {}),
    }
    canonical[baseField] = english || bengali || baseValue
  }

  return { localized, canonical }
}
