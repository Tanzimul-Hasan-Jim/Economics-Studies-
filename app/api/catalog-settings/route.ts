import { NextResponse } from "next/server"

import { getLandingPageSettings } from "@/lib/landing-page-store"

export const dynamic = "force-dynamic"

export async function GET() {
  const { catalogFilters, localizedContent, heroShowcase, books } = await getLandingPageSettings()
  return NextResponse.json({ ...catalogFilters, localizedContent, heroShowcase, books: books.filter((book) => book.published) })
}
