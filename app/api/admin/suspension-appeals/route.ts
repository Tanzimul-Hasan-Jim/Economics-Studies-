import { NextResponse } from "next/server"
import { z } from "zod"

import { getCurrentUser } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { revalidateYoutubeCommunityStatistics } from "@/lib/youtube-community-cache"

export const dynamic = "force-dynamic"

async function requireAdmin() {
  const user = await getCurrentUser()
  if (!user) return { response: NextResponse.json({ error: "Sign in to continue." }, { status: 401 }) }
  if (user.role !== "ADMIN") return { response: NextResponse.json({ error: "Administrator access required." }, { status: 403 }) }
  return { user }
}

export async function GET() {
  const auth = await requireAdmin()
  if ("response" in auth) return auth.response
  const appeals = await prisma.suspensionAppeal.findMany({
    where: { status: "PENDING" }, orderBy: { submittedAt: "asc" },
    include: { student: { select: { id: true, name: true, email: true, suspendedUntil: true } } },
  })
  return NextResponse.json({ appeals })
}

export async function PUT(request: Request) {
  const auth = await requireAdmin()
  if ("response" in auth) return auth.response
  const parsed = z.object({ id: z.string().uuid(), decision: z.enum(["APPROVED", "REJECTED"]) }).safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: "Choose an appeal and a valid decision." }, { status: 400 })
  const result = await prisma.$transaction(async (tx) => {
    const appeal = await tx.suspensionAppeal.findUnique({ where: { id: parsed.data.id } })
    if (!appeal || appeal.status !== "PENDING") return false
    if (parsed.data.decision === "APPROVED") {
      await tx.user.update({ where: { id: appeal.studentId }, data: { suspendedUntil: null } })
      await tx.session.deleteMany({ where: { userId: appeal.studentId } })
    }
    await tx.suspensionAppeal.update({ where: { id: appeal.id }, data: { status: parsed.data.decision, reviewedAt: new Date(), reviewedBy: auth.user.id } })
    return true
  })
  if (!result) return NextResponse.json({ error: "This request was already reviewed." }, { status: 409 })
  if (parsed.data.decision === "APPROVED") revalidateYoutubeCommunityStatistics()
  return NextResponse.json({ success: true })
}
