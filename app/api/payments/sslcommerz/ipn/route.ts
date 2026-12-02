import { NextResponse } from "next/server"

import { verifyAndRecordGatewayPayment } from "@/lib/sslcommerz-callback"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function POST(request: Request) {
  let form: FormData
  try { form = await request.formData() } catch { return NextResponse.json({ error: "Invalid notification." }, { status: 400 }) }
  const validationId = String(form.get("val_id") ?? "")
  const transactionId = String(form.get("tran_id") ?? "")
  if (!validationId || !transactionId || validationId.length > 50 || transactionId.length > 100) {
    return NextResponse.json({ error: "Missing gateway transaction data." }, { status: 400 })
  }
  try {
    const verified = await verifyAndRecordGatewayPayment(validationId, transactionId)
    return verified.ok ? NextResponse.json({ received: true }) : NextResponse.json({ received: false, reason: verified.reason }, { status: 400 })
  } catch (error) {
    console.error("SSLCOMMERZ IPN validation failed.", error)
    return NextResponse.json({ error: "Could not validate the gateway notification." }, { status: 502 })
  }
}
