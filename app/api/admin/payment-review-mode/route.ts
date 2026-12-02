import { NextResponse } from "next/server"
import { z } from "zod"

import { getCurrentUser } from "@/lib/auth"
import { getPaymentReviewMode, savePaymentReviewMode } from "@/lib/payment-store"
import { getSslCommerzSiteUrl, sslCommerzConfigured } from "@/lib/sslcommerz"

export const dynamic = "force-dynamic"

async function isAdmin() {
  const user = await getCurrentUser()
  return Boolean(user && user.role === "ADMIN")
}

export async function GET() {
  if (!await isAdmin()) return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  return NextResponse.json({ mode: await getPaymentReviewMode() })
}

export async function PUT(request: Request) {
  if (!await isAdmin()) return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  let body: unknown
  try { body = await request.json() } catch { return NextResponse.json({ error: "Submit valid settings." }, { status: 400 }) }
  const parsed = z.object({ mode: z.enum(["admin", "sms_assisted", "gateway", "both"]) }).safeParse(body)
  if (parsed.success && parsed.data.mode === "sms_assisted" && (process.env.ANDROID_SMS_WEBHOOK_SECRET?.length ?? 0) < 32) {
    return NextResponse.json({ error: "Set ANDROID_SMS_WEBHOOK_SECRET to a random value of at least 32 characters on the server first." }, { status: 400 })
  }
  const needsSslCommerz = parsed.success && (parsed.data.mode === "gateway" || parsed.data.mode === "both")
  if (needsSslCommerz && !sslCommerzConfigured()) {
    return NextResponse.json({ error: "Add SSLCOMMERZ_STORE_ID and SSLCOMMERZ_STORE_PASSWORD to the server environment before enabling automatic checkout." }, { status: 400 })
  }
  if (needsSslCommerz) {
    try {
      getSslCommerzSiteUrl()
    } catch (error) {
      return NextResponse.json({ error: error instanceof Error ? error.message : "Set SITE_URL to the public HTTPS website root before enabling automatic payments." }, { status: 400 })
    }
  }
  if (!parsed.success) return NextResponse.json({ error: "Choose a supported payment review mode." }, { status: 400 })
  return NextResponse.json({ mode: await savePaymentReviewMode(parsed.data.mode) })
}
