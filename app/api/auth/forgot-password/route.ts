import crypto from "crypto"
import { NextResponse } from "next/server"
import { z } from "zod"

import { getUserByEmail } from "@/lib/auth"
import { sendPasswordResetEmail, smtpConfigured } from "@/lib/email"
import { issuePasswordReset } from "@/lib/password-reset"
import { boundedJsonError, readBoundedJson } from "@/lib/request-guards"
import { consumeRateLimit, getRequestClientKey } from "@/lib/shared-rate-limit"

export const dynamic = "force-dynamic"

const schema = z.object({ email: z.string().trim().email().max(254) })
const genericMessage = "If an account exists for that email, password reset instructions have been sent."

export async function POST(request: Request) {
  const body = await readBoundedJson(request, 2 * 1024)
  if (!body.ok) {
    const error = boundedJsonError(body)
    return NextResponse.json({ error: error.message }, { status: error.status })
  }
  const parsed = schema.safeParse(body.value)
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 })
  const ipRate = await consumeRateLimit(`password-reset:ip:${getRequestClientKey(request)}`, 20, 60 * 60_000)
  if (!ipRate.allowed) return NextResponse.json({ error: "Too many reset requests. Try again later." }, { status: 429, headers: { "Retry-After": String(ipRate.retryAfterSeconds) } })
  const emailRate = await consumeRateLimit(`password-reset:email:${parsed.data.email.toLowerCase()}`, 3, 60 * 60_000)
  if (!emailRate.allowed) return NextResponse.json({ error: "Too many reset requests. Try again later." }, { status: 429, headers: { "Retry-After": String(emailRate.retryAfterSeconds) } })
  if (!smtpConfigured()) return NextResponse.json({ error: "Password recovery email is not configured yet. Please contact the site administrator." }, { status: 503 })

  try {
    const user = await getUserByEmail(parsed.data.email)
    if (user) {
      const token = await issuePasswordReset(user.email)
      const baseUrl = process.env.SITE_URL?.trim() || new URL(request.url).origin
      const resetUrl = new URL(`/reset-password?token=${encodeURIComponent(token)}`, baseUrl).toString()
      await sendPasswordResetEmail(user.email, resetUrl)
    } else {
      // Keep timing similar so the response does not reveal whether an account exists.
      await new Promise((resolve) => setTimeout(resolve, 120 + crypto.randomInt(80)))
    }
    return NextResponse.json({ message: genericMessage })
  } catch (error) {
    console.error("Password reset email could not be sent.", error)
    return NextResponse.json({ error: "Password reset email could not be sent. Please try again later." }, { status: 503 })
  }
}
