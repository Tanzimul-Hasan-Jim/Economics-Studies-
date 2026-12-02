import { NextResponse } from "next/server"

import { paymentProviders, type ManualPaymentProvider } from "@/lib/course-payment"
import { getPaymentQr } from "@/lib/payment-store"

export const dynamic = "force-dynamic"

export async function GET(_request: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params
  if (!paymentProviders.includes(provider as ManualPaymentProvider)) {
    return NextResponse.json({ error: "Payment QR code not found." }, { status: 404 })
  }
  const image = await getPaymentQr(provider as ManualPaymentProvider)
  if (!image) return NextResponse.json({ error: "Payment QR code not found." }, { status: 404 })
  return new Response(new Uint8Array(image.bytes), {
    headers: {
      "Content-Type": image.mimeType,
      "Content-Length": String(image.bytes.byteLength),
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  })
}
