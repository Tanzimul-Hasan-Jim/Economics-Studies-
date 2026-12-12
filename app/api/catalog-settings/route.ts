import { NextResponse } from "next/server"

import { getLandingPageSettings } from "@/lib/landing-page-store"
import { getVisibleShowcaseItems } from "@/lib/landing-page"
import { normalizeAcademicLevel } from "@/lib/academic-level"

export const dynamic = "force-dynamic"

export async function GET() {
  const { catalogFilters, localizedContent, heroShowcase, books } = await getLandingPageSettings()
  const now = new Date()
  const visibleShowcaseItems = new Map([
    ...getVisibleShowcaseItems(heroShowcase.items, "left", now),
    ...getVisibleShowcaseItems(heroShowcase.items, "right", now),
  ].map((item) => [item.id, item]))
  const publicBooks = books.filter((book) => book.published)
  const previewBooks = new Map(publicBooks.slice(0, 4).map((book) => [book.id, book]))
  for (const level of ["SSC", "HSC", "HONOURS", "MASTERS"]) {
    for (const book of publicBooks.filter((item) => normalizeAcademicLevel(item.level) === level).slice(0, 4)) previewBooks.set(book.id, book)
  }
  return NextResponse.json({
    ...catalogFilters,
    localizedContent,
    heroShowcase: { ...heroShowcase, items: [...visibleShowcaseItems.values()] },
    books: [...previewBooks.values()],
  })
}
