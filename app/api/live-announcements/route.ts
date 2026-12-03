import crypto from "crypto"
import { NextResponse } from "next/server"
import { z } from "zod"

import { getCurrentUser } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

export const dynamic = "force-dynamic"

const createSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(1).max(160),
  message: z.string().trim().min(1).max(1000),
  category: z.string().trim().min(1).max(40).default("notice"),
})

export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user) {
    return NextResponse.json({ error: "Sign in to post announcements." }, { status: 401 })
  }
  if (user.role !== "ADMIN") {
    return NextResponse.json({ error: "Only administrators can publish announcements." }, { status: 403 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 })
  }

  const parsed = createSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: "Provide a valid title and message." }, { status: 400 })
  }

  const id = parsed.data.id ?? crypto.randomUUID()
  const rows = await prisma.$queryRaw<Array<{ txid: string }>>`
    INSERT INTO "live_announcements" ("id", "title", "message", "category", "created_at")
    VALUES (${id}::uuid, ${parsed.data.title}, ${parsed.data.message}, ${parsed.data.category}, NOW())
    RETURNING pg_current_xact_id()::text AS txid
  `
  const row = rows[0]

  return NextResponse.json(
    row ? { kind: "committed" as const, txid: row.txid, id } : { kind: "unchanged" as const }
  )
}
