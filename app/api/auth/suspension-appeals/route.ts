import crypto from "node:crypto"
import { NextResponse } from "next/server"
import { z } from "zod"

import { verifyPassword } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { boundedJsonError, readBoundedJson } from "@/lib/request-guards"
import { consumeRateLimit, getRequestClientKey } from "@/lib/shared-rate-limit"
import { triggerDueCourseNotifications } from "@/lib/course-notifications"

export const dynamic = "force-dynamic"

const agreement = "I will use this student account on no more than two devices at the same time. If I need to use a new device, I will first sign out from an existing device."

export async function POST(request: Request) {
  const body = await readBoundedJson(request, 4 * 1024)
  if (!body.ok) {
    const error = boundedJsonError(body)
    return NextResponse.json({ error: error.message }, { status: error.status })
  }
  const parsed = z.object({ email: z.string().trim().email(), password: z.string().min(6), agreementAccepted: z.literal(true) }).safeParse(body.value)
  if (!parsed.success) return NextResponse.json({ error: "Confirm the device agreement and enter your sign-in details." }, { status: 400 })
  const email = parsed.data.email.toLowerCase()
  const ipRate = await consumeRateLimit(`suspension-appeal:ip:${getRequestClientKey(request)}`, 15, 15 * 60_000)
  if (!ipRate.allowed) return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429, headers: { "Retry-After": String(ipRate.retryAfterSeconds) } })
  const emailRate = await consumeRateLimit(`suspension-appeal:email:${email}`, 5, 15 * 60_000)
  if (!emailRate.allowed) return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429, headers: { "Retry-After": String(emailRate.retryAfterSeconds) } })
  const user = await prisma.user.findUnique({ where: { email } })
  if (!user || user.role !== "STUDENT" || !(await verifyPassword(parsed.data.password, user.passwordHash))) return NextResponse.json({ error: "Could not verify this student account." }, { status: 401 })
  if (!user.suspendedUntil || user.suspendedUntil <= new Date()) return NextResponse.json({ error: "This account is not currently suspended. Please sign in again." }, { status: 409 })
  const existing = await prisma.suspensionAppeal.findFirst({ where: { studentId: user.id, status: "PENDING" }, select: { id: true } })
  if (existing) return NextResponse.json({ pending: true, message: "Your request is already waiting for admin review." })
  await prisma.suspensionAppeal.create({ data: { id: crypto.randomUUID(), studentId: user.id, agreementText: agreement } })
  await triggerDueCourseNotifications()
  return NextResponse.json({ pending: true, message: "Your request was sent to the admin for review." }, { status: 201 })
}
