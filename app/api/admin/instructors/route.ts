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
    phoneNumber: z.string().trim().min(7, "Enter a valid mobile number.").max(24).regex(/^[+0-9()\s-]+$/, "Enter a valid mobile number.").refine((value) => { const digits = value.replace(/\D/g, "").length; return digits >= 7 && digits <= 20 }, "Enter a valid mobile number."),
    password: z.string().min(14).max(200),
  }).safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid instructor details.", issues: parsed.error.issues.map((issue) => ({ path: issue.path, message: issue.message })) }, { status: 400 })
  try {
    return NextResponse.json(await createUser({ ...parsed.data, role: "ADMIN", accountStatus: "APPROVED" }), { status: 201 })
  } catch (error) {
    if (error instanceof Error && error.message === "An account with this email already exists.") {
      return NextResponse.json({ error: error.message }, { status: 409 })
    }
    throw error
  }
}
