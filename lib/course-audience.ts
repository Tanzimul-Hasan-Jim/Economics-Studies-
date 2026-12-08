import { normalizeAcademicLevel, type AcademicLevel } from "./academic-level.ts"

const defaultStudentLevelOrder = ["SSC", "HSC", "Honours", "Masters"]

export const topStudentClasses = ["HSC", "SSC", "Honours", "Masters"] as const
export type TopStudentClass = typeof topStudentClasses[number]

const topClassValues: Record<TopStudentClass, AcademicLevel> = {
  HSC: "HSC",
  SSC: "SSC",
  Honours: "HONOURS",
  Masters: "MASTERS",
}

export function academicLevelForTopStudentClass(topClass: TopStudentClass): AcademicLevel {
  return topClassValues[topClass]
}

export function matchesTopStudentClass(studentLevel: string, topClass: TopStudentClass) {
  const academicLevel = normalizeAcademicLevel(studentLevel)
  if (academicLevel) return academicLevel === topClassValues[topClass]

  const value = studentLevel.trim().toLowerCase()
  if (topClass === "HSC") return /^hsc(?:\b|\s)/.test(value)
  if (topClass === "SSC") return /^ssc(?:\b|\s)/.test(value)
  if (topClass === "Honours") return /^(?:honou?rs?|bachelor)(?:\b|\s)/.test(value)
  return /^(?:masters?|master['’]s)(?:\b|\s)/.test(value)
}

export function topStudentClassForLevel(studentLevel: string): TopStudentClass | null {
  return topStudentClasses.find((topClass) => matchesTopStudentClass(studentLevel, topClass)) ?? null
}

export function sortStudentLevels(levels: string[]): string[] {
  const uniqueLevels = [...new Set(levels.map((level) => level.trim()).filter(Boolean))]

  return uniqueLevels.sort((a, b) => {
    const aIndex = defaultStudentLevelOrder.indexOf(a)
    const bIndex = defaultStudentLevelOrder.indexOf(b)
    const aOrder = aIndex < 0 ? Number.MAX_SAFE_INTEGER : aIndex
    const bOrder = bIndex < 0 ? Number.MAX_SAFE_INTEGER : bIndex
    return aOrder - bOrder || a.localeCompare(b)
  })
}
