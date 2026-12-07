import { NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { landingPageSchema } from "@/lib/landing-page"
import { getLandingPageSettings, saveLandingPageSettings } from "@/lib/landing-page-store"

export const dynamic = "force-dynamic"

async function authorize() {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to manage books." }, { status: 401 })
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  return null
}

export async function GET() {
  const denied = await authorize()
  if (denied) return denied
  return NextResponse.json({ books: (await getLandingPageSettings()).books })
}

export async function PUT(request: Request) {
  const denied = await authorize()
  if (denied) return denied
  const body = await request.json().catch(() => null) as { books?: unknown } | null
  const current = await getLandingPageSettings()
  const parsed = landingPageSchema.safeParse({ ...current, books: body?.books })
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid book catalog." }, { status: 400 })
  await saveLandingPageSettings(parsed.data)
  return NextResponse.json({ books: parsed.data.books })
}
