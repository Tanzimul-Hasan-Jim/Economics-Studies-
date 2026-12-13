import { Prisma } from "@prisma/client"
import { NextResponse } from "next/server"

import { getCurrentUser } from "@/lib/auth"
import { noticeCategoryInputSchema } from "@/lib/general-notices"
import { getAdminNoticeCategories, invalidateGeneralNotices } from "@/lib/general-notice-store"
import { boundedJsonError, readBoundedJson } from "@/lib/request-guards"
import { prisma } from "@/lib/prisma"

export const dynamic = "force-dynamic"

async function admin() {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to manage notice categories." }, { status: 401 })
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  return null
}

export async function GET() {
  const denied = await admin()
  if (denied) return denied
  return NextResponse.json({ categories: await getAdminNoticeCategories() }, { headers: { "Cache-Control": "private, no-store" } })
}

export async function POST(request: Request) {
  const denied = await admin()
  if (denied) return denied
  const body = await readBoundedJson(request, 4096)
  if (!body.ok) { const error = boundedJsonError(body); return NextResponse.json({ error: error.message }, { status: error.status }) }
  const parsed = noticeCategoryInputSchema.safeParse(body.value)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the category details.", issues: parsed.error.issues.map((issue) => ({ path: issue.path, message: issue.message })) }, { status: 400 })
  try {
    const category = await prisma.generalNoticeCategory.create({ data: { ...parsed.data, isSystem: false } })
    invalidateGeneralNotices()
    return NextResponse.json({ category }, { status: 201 })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return NextResponse.json({ error: "That category URL is already in use." }, { status: 409 })
    throw error
  }
}
