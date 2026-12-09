import { NextResponse } from "next/server"

import { getLandingPageSettings } from "@/lib/landing-page-store"
import { getVisibleShowcaseItems } from "@/lib/landing-page"

export const dynamic = "force-dynamic"

export async function GET() {
  const { catalogFilters, localizedContent, heroShowcase, books } = await getLandingPageSettings()
  const now = new Date()
  const visibleShowcaseItems = new Map([
    ...getVisibleShowcaseItems(heroShowcase.items, "left", now),
    ...getVisibleShowcaseItems(heroShowcase.items, "right", now),
  ].map((item) => [item.id, item]))
  return NextResponse.json({
    ...catalogFilters,
    localizedContent,
    heroShowcase: { ...heroShowcase, items: [...visibleShowcaseItems.values()] },
    books: books.filter((book) => book.published),
  })
}
