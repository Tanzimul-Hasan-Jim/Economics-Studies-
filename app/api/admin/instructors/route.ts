import { NextResponse } from "next/server"
import { z } from "zod"

import { createUser, getCurrentUser, readUsers } from "@/lib/auth"
import { omitKeys } from "@/lib/utils"

export const dynamic = "force-dynamic"

export async function GET() {
  const current = await getCurrentUser()
  if (!current) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 })
  if (current.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  const users = await readUsers()
  return NextResponse.json(users.filter((user) => user.role === "ADMIN").map((user) => omitKeys(user, ["passwordHash"])))
}

export async function POST(request: Request) {
  const current = await getCurrentUser()
  if (!current) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 })
  if (current.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  const parsed = z.object({
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(254),
    password: z.string().min(14).max(200),
  }).safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid instructor details." }, { status: 400 })
  try {
    return NextResponse.json(await createUser({ ...parsed.data, role: "ADMIN", accountStatus: "APPROVED" }), { status: 201 })
  } catch (error) {
    if (error instanceof Error && error.message === "An account with this email already exists.") {
      return NextResponse.json({ error: error.message }, { status: 409 })
    }
    throw error
  }
}
