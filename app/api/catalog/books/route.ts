import { NextResponse } from "next/server"

import { getLandingPageSettings } from "@/lib/landing-page-store"
import { normalizeAcademicLevel } from "@/lib/academic-level"
import { getCatalogPage, parseCatalogPage } from "@/lib/catalog-pagination"
import { demoBooks } from "@/lib/demo-books"
import { allowDemoContentFallback } from "@/lib/runtime-safety"

export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const url = new URL(request.url)
  const { offset, limit } = parseCatalogPage(url.searchParams)
  const requestedLevel = url.searchParams.get("level")?.trim()
  const normalizedLevel = normalizeAcademicLevel(requestedLevel)
  const query = url.searchParams.get("q")?.trim().slice(0, 160).toLocaleLowerCase() ?? ""
  const category = url.searchParams.get("category") ?? "All"
  const requestedSort = url.searchParams.get("sort") ?? "recommended"
  const sort = ["recommended", "price-low", "price-high", "title"].includes(requestedSort) ? requestedSort : "recommended"

  const settings = await getLandingPageSettings()
  const isDemo = allowDemoContentFallback() && settings.books.length === 0
  const source = isDemo ? demoBooks : settings.books.filter((book) => book.published)
  const filtered = source.filter((book) => {
    if (requestedLevel && (!normalizedLevel || normalizeAcademicLevel(book.level) !== normalizedLevel)) return false
    if (category !== "All" && book.category !== category) return false
    if (query && ![book.title, book.author, book.category, book.level, book.description].some((value) => value.toLocaleLowerCase().includes(query))) return false
    return true
  })
  const sorted = [...filtered]
  if (sort === "price-low") sorted.sort((a, b) => a.price * (100 - a.discount) - b.price * (100 - b.discount))
  else if (sort === "price-high") sorted.sort((a, b) => b.price * (100 - b.discount) - a.price * (100 - a.discount))
  else if (sort === "title") sorted.sort((a, b) => a.title.localeCompare(b.title))

  const page = getCatalogPage(sorted, offset, limit)
  return NextResponse.json({
    ...page,
    isDemo,
    hasUnpublishedBooks: settings.books.some((book) => !book.published),
    categories: [...new Set(source.map((book) => book.category))],
    items: page.items.map(({ id, title, author, category: bookCategory, level, edition, image, price, discount }) => ({
      id, title, author, category: bookCategory, level, edition, image, price, discount,
    })),
  })
}
