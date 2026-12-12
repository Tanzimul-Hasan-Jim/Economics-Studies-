import { NextResponse } from "next/server"
import { z } from "zod"

import { getCurrentUser } from "@/lib/auth"
import { paymentProviders } from "@/lib/course-payment"
import { getPaymentSettings, savePaymentNumbers } from "@/lib/payment-store"

export const dynamic = "force-dynamic"

const paymentNumber = z.string().trim().max(40)
  .refine((value) => !value || /^[0-9+()\-\s]+$/.test(value), "Enter a valid payment number.")
const settingsSchema = z.object({
  bkash: paymentNumber,
  nagad: paymentNumber,
  rocket: paymentNumber,
}).refine((settings) => paymentProviders.some((provider) => Boolean(settings[provider])), "Enter at least one payment number.")

async function requireAdmin() {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 })
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  return null
}

export async function GET() {
  const denied = await requireAdmin()
  if (denied) return denied
  return NextResponse.json(await getPaymentSettings())
}

export async function PUT(request: Request) {
  const denied = await requireAdmin()
  if (denied) return denied
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Payment settings must be valid JSON." }, { status: 400 })
  }
  const parsed = settingsSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid payment settings.", issues: parsed.error.issues.map((issue) => ({ path: issue.path, message: issue.message })) }, { status: 400 })
  return NextResponse.json(await savePaymentNumbers(parsed.data))
}
