import { NextResponse } from "next/server"
import { z } from "zod"

import { consumePasswordReset } from "@/lib/password-reset"
import { boundedJsonError, readBoundedJson } from "@/lib/request-guards"

export const dynamic = "force-dynamic"

const schema = z.object({
  token: z.string().min(32).max(128),
  password: z.string().min(10, "Use at least 10 characters.").max(128),
})

export async function POST(request: Request) {
  const body = await readBoundedJson(request, 4 * 1024)
  if (!body.ok) {
    const error = boundedJsonError(body)
    return NextResponse.json({ error: error.message }, { status: error.status })
  }
  const parsed = schema.safeParse(body.value)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid reset request.", issues: parsed.error.issues.map((issue) => ({ path: issue.path, message: issue.message })) }, { status: 400 })

  try {
    const reset = await consumePasswordReset(parsed.data.token, parsed.data.password)
    if (!reset) return NextResponse.json({ error: "This reset link is invalid or expired. Request a new one." }, { status: 400 })
    return NextResponse.json({ success: true, message: "Password updated. You can now sign in." })
  } catch (error) {
    console.error("Password reset failed.", error)
    return NextResponse.json({ error: "Password could not be updated. Please try again." }, { status: 500 })
  }
}
