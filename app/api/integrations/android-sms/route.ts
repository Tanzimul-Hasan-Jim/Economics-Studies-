import crypto from "node:crypto"
import { NextResponse } from "next/server"
import { z } from "zod"

import { paymentProviders } from "@/lib/course-payment"
import { getPaymentReviewMode, recordPaymentSmsReceipt } from "@/lib/payment-store"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const smsSchema = z.object({
  provider: z.enum(paymentProviders),
  transactionId: z.string().trim().min(3).max(100).regex(/^[a-zA-Z0-9-]+$/),
  senderId: z.string().trim().min(2).max(40).regex(/^[\p{L}\p{N}._+ -]+$/u),
  amount: z.number().positive().max(10_000_000),
  receivedAt: z.string().datetime().optional(),
})

function validSecret(candidate: string, expected: string) {
  const left = Buffer.from(candidate)
  const right = Buffer.from(expected)
  return left.length === right.length && crypto.timingSafeEqual(left, right)
}

export async function POST(request: Request) {
  const secret = process.env.ANDROID_SMS_WEBHOOK_SECRET
  if (!secret || secret.length < 32) {
    return NextResponse.json({ error: "Android SMS webhook is not configured." }, { status: 503 })
  }
  const authorization = request.headers.get("authorization") ?? ""
  const providedSecret = authorization.startsWith("Bearer ") ? authorization.slice(7) : ""
  if (!validSecret(providedSecret, secret)) return NextResponse.json({ error: "Unauthorized." }, { status: 401 })
  const bodyBytes = await request.arrayBuffer()
  if (bodyBytes.byteLength > 8_192) return NextResponse.json({ error: "Request is too large." }, { status: 413 })

  let body: unknown
  try { body = JSON.parse(new TextDecoder().decode(bodyBytes)) } catch { return NextResponse.json({ error: "Submit valid JSON." }, { status: 400 }) }
  const parsed = smsSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: "SMS payment data is incomplete or invalid." }, { status: 400 })
  if (await getPaymentReviewMode() !== "sms_assisted") {
    return NextResponse.json({ error: "Android SMS-assisted review is currently switched off by the administrator." }, { status: 409 })
  }

  const receipt = await recordPaymentSmsReceipt({
    ...parsed.data,
    receivedAt: parsed.data.receivedAt ? new Date(parsed.data.receivedAt) : new Date(),
  })
  if (receipt.duplicate) return NextResponse.json({ accepted: true, duplicate: true })
  return NextResponse.json({
    accepted: true,
    matchedPendingRequest: Boolean(receipt.matchedRequestId),
    requiresAdminApproval: true,
  }, { status: 201 })
}
