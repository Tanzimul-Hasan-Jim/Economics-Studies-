import { NextResponse } from "next/server"

import { getCurrentUser } from "@/lib/auth"
import { noticeCategoryInputSchema } from "@/lib/general-notices"
import { invalidateGeneralNotices } from "@/lib/general-notice-store"
import { boundedJsonError, readBoundedJson } from "@/lib/request-guards"
import { prisma } from "@/lib/prisma"

export const dynamic = "force-dynamic"

async function authorized() {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to manage notice categories." }, { status: 401 })
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  return null
}

export async function PUT(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const denied = await authorized()
  if (denied) return denied
  const { slug } = await params
  const body = await readBoundedJson(request, 4096)
  if (!body.ok) { const error = boundedJsonError(body); return NextResponse.json({ error: error.message }, { status: error.status }) }
  const parsed = noticeCategoryInputSchema.safeParse(body.value)
  if (!parsed.success || parsed.data.slug !== slug) return NextResponse.json({ error: parsed.success ? "The category URL cannot be changed after creation." : parsed.error.issues[0]?.message ?? "Check the category details.", issues: parsed.success ? [] : parsed.error.issues.map((issue) => ({ path: issue.path, message: issue.message })) }, { status: 400 })
  const existing = await prisma.generalNoticeCategory.findUnique({ where: { slug } })
  if (!existing) return NextResponse.json({ error: "Category not found." }, { status: 404 })
  const category = await prisma.generalNoticeCategory.update({ where: { slug }, data: { nameEn: parsed.data.nameEn, nameBn: parsed.data.nameBn, isActive: parsed.data.isActive, sortOrder: parsed.data.sortOrder } })
  invalidateGeneralNotices()
  return NextResponse.json({ category })
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const denied = await authorized()
  if (denied) return denied
  const { slug } = await params
  const category = await prisma.generalNoticeCategory.findUnique({ where: { slug } })
  if (!category) return NextResponse.json({ error: "Category not found." }, { status: 404 })
  if (category.isSystem) return NextResponse.json({ error: "Built-in categories cannot be deleted; you can disable them when unused." }, { status: 409 })
  if (await prisma.generalNotice.count({ where: { categorySlug: slug } })) return NextResponse.json({ error: "Move or delete the notices using this category first." }, { status: 409 })
  await prisma.generalNoticeCategory.delete({ where: { slug } })
  invalidateGeneralNotices()
  return NextResponse.json({ success: true })
}
