export const academicLevels = ["SSC", "HSC", "HONOURS", "MASTERS"] as const

export type AcademicLevel = typeof academicLevels[number]
export type UiLanguage = "en" | "bn"

const aliases: Record<string, AcademicLevel> = {
  ssc: "SSC",
  এসএসসি: "SSC",
  hsc: "HSC",
  এইচএসসি: "HSC",
  honours: "HONOURS",
  honors: "HONOURS",
  অনার্স: "HONOURS",
  master: "MASTERS",
  masters: "MASTERS",
  মাস্টার্স: "MASTERS",
}

export function normalizeAcademicLevel(value: string | null | undefined): AcademicLevel | null {
  if (!value) return null
  const key = value.normalize("NFKC").trim().toLocaleLowerCase().replace(/[\s._\-/’']/g, "")
  return aliases[key] ?? null
}

export function isAcademicLevel(value: string): value is AcademicLevel {
  return academicLevels.includes(value as AcademicLevel)
}

export function academicLevelLabel(level: AcademicLevel, language: UiLanguage): string {
  if (language === "bn") {
    if (level === "SSC") return "এসএসসি"
    if (level === "HSC") return "এইচএসসি"
    if (level === "HONOURS") return "অনার্স"
    return "মাস্টার্স"
  }

  if (level === "HONOURS") return "Honours"
  if (level === "MASTERS") return "Masters"
  return level
}

export function countAcademicLevels(books: Array<{ level: string }>): Record<AcademicLevel, number> {
  const counts: Record<AcademicLevel, number> = { SSC: 0, HSC: 0, HONOURS: 0, MASTERS: 0 }
  for (const book of books) {
    const level = normalizeAcademicLevel(book.level)
    if (level) counts[level] += 1
  }
  return counts
}
