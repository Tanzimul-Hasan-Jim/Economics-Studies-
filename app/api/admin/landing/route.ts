import { after, NextResponse } from "next/server"
import { revalidatePath } from "next/cache"

import { getCurrentUser } from "@/lib/auth"
import { canManageAdminAccounts } from "@/lib/main-admin-policy"
import { landingPageSchema } from "@/lib/landing-page"
import { getLandingPageSettings, saveLandingPageSettings } from "@/lib/landing-page-store"
import { InvalidBookAcademicLevelError } from "@/lib/book-academic-level-policy"
import { publicFacebookCommunity, publicRealInstructorProfiles } from "@/lib/public-community"
import { submitIndexNowUrls } from "@/lib/indexnow"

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
  const currentUser = await getCurrentUser()
  if (!currentUser) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 })
  if (currentUser.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })

  const body: unknown = await request.json().catch(() => null)
  const parsed = landingPageSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid landing page settings.", issues: parsed.error.issues.map((issue) => ({ path: issue.path, message: issue.message })) }, { status: 400 })
  }
  const current = await getLandingPageSettings()
  if (JSON.stringify(current.instructors) !== JSON.stringify(parsed.data.instructors) && !canManageAdminAccounts(currentUser.id)) {
    return NextResponse.json({ error: "Only the Main Admin can manage instructor profiles." }, { status: 403 })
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
  revalidatePath("/courses/[id]", "page")
  revalidatePath("/instructors/[slug]", "page")
  revalidatePath("/instructors")
  revalidatePath("/notices/[slug]", "page")
  revalidatePath("/about")
  revalidatePath("/assistant")
  revalidatePath("/notices")
  revalidatePath("/api/catalog-settings")
  const next = parsed.data
  const urls = new Set<string>()
  const oldInstructors = new Map(publicRealInstructorProfiles(current.instructors).map((profile) => [profile.slug, profile]))
  const nextInstructors = new Map(publicRealInstructorProfiles(next.instructors).map((profile) => [profile.slug, profile]))
  const changedInstructorSlugs = [...new Set([...oldInstructors.keys(), ...nextInstructors.keys()])]
    .filter((slug) => JSON.stringify(oldInstructors.get(slug)) !== JSON.stringify(nextInstructors.get(slug)))
  if (changedInstructorSlugs.length) {
    urls.add("/about")
    urls.add("/instructors")
    for (const slug of changedInstructorSlugs) {
      const path = `/instructors/${encodeURIComponent(slug)}`
      urls.add(path)
      revalidatePath(path)
    }
  }
  if (JSON.stringify(current.about) !== JSON.stringify(next.about)
    || current.instructorsEnabled !== next.instructorsEnabled
    || current.instructorsIntroEn !== next.instructorsIntroEn
    || current.instructorsIntroBn !== next.instructorsIntroBn
    || JSON.stringify(current.instructorCarousel) !== JSON.stringify(next.instructorCarousel)
    || current.facebookCommunityIntroEn !== next.facebookCommunityIntroEn
    || current.facebookCommunityIntroBn !== next.facebookCommunityIntroBn
    || current.facebookCommunityEnabled !== next.facebookCommunityEnabled
    || JSON.stringify(publicFacebookCommunity(current.facebookCommunity)) !== JSON.stringify(publicFacebookCommunity(next.facebookCommunity))
    || JSON.stringify(current.youtubeCommunity) !== JSON.stringify(next.youtubeCommunity)) urls.add("/about")
  if (current.logoUrl !== next.logoUrl) {
    urls.add("/")
    urls.add("/about")
  }
  if (urls.size) after(() => submitIndexNowUrls([...urls]))
  return NextResponse.json(parsed.data)
}
