import { NextResponse } from "next/server"

import { getLandingPageSettings } from "@/lib/landing-page-store"

export const dynamic = "force-dynamic"

export async function GET() {
  const { support } = await getLandingPageSettings()
  return NextResponse.json(
    { whatsappUrl: support.whatsappUrl },
    { headers: { "Cache-Control": "no-store" } },
  )
}
