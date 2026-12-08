import { isAcademicLevel, normalizeAcademicLevel } from "./academic-level.ts"

type BookLevelRecord = { id: string; title: string; level: string }

export class InvalidBookAcademicLevelError extends Error {
  constructor(title: string) {
    super(`Select SSC, HSC, Honours, or Masters for the academic level of “${title || "untitled book"}”.`)
    this.name = "InvalidBookAcademicLevelError"
  }
}

export function assertBookAcademicLevels(books: BookLevelRecord[], previousBooks: BookLevelRecord[]) {
  const previousById = new Map(previousBooks.map((book) => [book.id, book]))

  for (const book of books) {
    if (isAcademicLevel(book.level)) continue
    const previous = previousById.get(book.id)
    // Keep ambiguous legacy values intact until an administrator classifies them.
    if (previous && previous.level === book.level && !normalizeAcademicLevel(book.level)) continue
    throw new InvalidBookAcademicLevelError(book.title)
  }
}
