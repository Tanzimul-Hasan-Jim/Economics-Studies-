import { NextResponse } from "next/server"

import { getLandingPageSettings } from "@/lib/landing-page-store"

export const dynamic = "force-dynamic"

export async function GET() {
  const { catalogFilters, localizedContent } = await getLandingPageSettings()
  return NextResponse.json({ ...catalogFilters, localizedContent })
}
