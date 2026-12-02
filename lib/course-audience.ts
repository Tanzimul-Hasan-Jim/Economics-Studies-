const defaultStudentLevelOrder = ["SSC", "HSC", "Honours", "Masters"]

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
