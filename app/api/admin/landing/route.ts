import { NextResponse } from "next/server"
import { revalidatePath } from "next/cache"

import { getCurrentUser } from "@/lib/auth"
import { landingPageSchema } from "@/lib/landing-page"
import { getLandingPageSettings, saveLandingPageSettings } from "@/lib/landing-page-store"
import { InvalidBookAcademicLevelError } from "@/lib/book-academic-level-policy"

export const dynamic = "force-dynamic"

async function requireAdmin() {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 })
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  return null
}

export async function GET() {
  const denied = await requireAdmin()
  if (denied) return denied
  return NextResponse.json(await getLandingPageSettings())
}

export async function PUT(request: Request) {
  const denied = await requireAdmin()
  if (denied) return denied

  const body: unknown = await request.json().catch(() => null)
  const parsed = landingPageSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid landing page settings.", issues: parsed.error.issues.map((issue) => ({ path: issue.path, message: issue.message })) }, { status: 400 })
  }

  try {
    await saveLandingPageSettings(parsed.data)
  } catch (error) {
    if (error instanceof InvalidBookAcademicLevelError) return NextResponse.json({ error: error.message }, { status: 400 })
    throw error
  }
  revalidatePath("/")
  revalidatePath("/courses")
  revalidatePath("/books")
  revalidatePath("/books/[id]", "page")
  revalidatePath("/api/catalog-settings")
  return NextResponse.json(parsed.data)
}
