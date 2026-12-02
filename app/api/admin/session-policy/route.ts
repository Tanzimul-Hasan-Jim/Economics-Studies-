import { NextResponse } from "next/server"
import { z } from "zod"

import { getCurrentUser } from "@/lib/auth"
import { getSessionPolicy, saveSessionPolicy } from "@/lib/session-policy"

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
  return NextResponse.json(await getSessionPolicy())
}

export async function PUT(request: Request) {
  const denied = await requireAdmin()
  if (denied) return denied
  let body: unknown
  try { body = await request.json() } catch { return NextResponse.json({ error: "Submit valid settings." }, { status: 400 }) }
  const parsed = z.object({ suspensionHours: z.number().int().min(1).max(720) }).safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: "Suspension duration must be from 1 to 720 hours." }, { status: 400 })
  return NextResponse.json(await saveSessionPolicy(parsed.data.suspensionHours))
}
