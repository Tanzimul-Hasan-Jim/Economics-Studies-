import { NextResponse } from "next/server"

import { getCurrentUser } from "@/lib/auth"
import { noticeBoardSettingsSchema } from "@/lib/general-notices"
import { getNoticeBoardSettings, invalidateGeneralNotices } from "@/lib/general-notice-store"
import { boundedJsonError, readBoundedJson } from "@/lib/request-guards"
import { prisma } from "@/lib/prisma"

export const dynamic = "force-dynamic"

export async function GET() {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to manage notice board settings." }, { status: 401 })
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  return NextResponse.json(await getNoticeBoardSettings(), { headers: { "Cache-Control": "private, no-store" } })
}

export async function PUT(request: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to manage notice board settings." }, { status: 401 })
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  const body = await readBoundedJson(request, 4096)
  if (!body.ok) { const error = boundedJsonError(body); return NextResponse.json({ error: error.message }, { status: error.status }) }
  const parsed = noticeBoardSettingsSchema.safeParse(body.value)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the notice board settings.", issues: parsed.error.issues.map((issue) => ({ path: issue.path, message: issue.message })) }, { status: 400 })
  const settings = await prisma.generalNoticeBoardSettings.upsert({ where: { id: 1 }, create: { id: 1, ...parsed.data }, update: parsed.data })
  invalidateGeneralNotices()
  return NextResponse.json(settings)
}
