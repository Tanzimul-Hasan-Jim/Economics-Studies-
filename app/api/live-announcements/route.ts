import crypto from "crypto"
import { NextResponse } from "next/server"
import { z } from "zod"

import { getCurrentUser } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { boundedJsonError, readBoundedJson } from "@/lib/request-guards"

export const dynamic = "force-dynamic"

const createSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().max(160).optional().default(""),
  message: z.string().trim().max(1000).optional().default(""),
  titleBn: z.string().trim().max(160).optional().default(""),
  messageBn: z.string().trim().max(1000).optional().default(""),
  category: z.string().trim().min(1).max(40).default("notice"),
}).refine((data) => Boolean(data.title || data.titleBn) && Boolean(data.message || data.messageBn), "Enter a title and message in at least one language.")

export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user) {
    return NextResponse.json({ error: "Sign in to post announcements." }, { status: 401 })
  }
  if (user.role !== "ADMIN") {
    return NextResponse.json({ error: "Only administrators can publish announcements." }, { status: 403 })
  }

  const body = await readBoundedJson(request, 8 * 1024)
  if (!body.ok) {
    const error = boundedJsonError(body)
    return NextResponse.json({ error: error.message }, { status: error.status })
  }

  const parsed = createSchema.safeParse(body.value)
  if (!parsed.success) {
    return NextResponse.json({ error: "Provide a valid title and message." }, { status: 400 })
  }

  const id = parsed.data.id ?? crypto.randomUUID()
  const rows = await prisma.$queryRaw<Array<{ txid: string }>>`
    INSERT INTO "live_announcements" ("id", "title", "message", "title_bn", "message_bn", "category", "created_at")
    VALUES (${id}::uuid, ${parsed.data.title || parsed.data.titleBn}, ${parsed.data.message || parsed.data.messageBn}, ${parsed.data.titleBn || null}, ${parsed.data.messageBn || null}, ${parsed.data.category}, NOW())
    RETURNING pg_current_xact_id()::text AS txid
  `
  const row = rows[0]

  return NextResponse.json(
    row ? { kind: "committed" as const, txid: row.txid, id } : { kind: "unchanged" as const }
  )
}
