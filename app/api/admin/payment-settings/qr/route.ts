import { NextResponse } from "next/server"

import { getCurrentUser } from "@/lib/auth"
import { requestBodyTooLarge } from "@/lib/request-guards"
import { paymentProviders, type ManualPaymentProvider } from "@/lib/course-payment"
import { savePaymentQr } from "@/lib/payment-store"

export const runtime = "nodejs"

export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to upload a payment QR code." }, { status: 401 })
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  if (requestBodyTooLarge(request, 5 * 1024 * 1024 + 64 * 1024)) return NextResponse.json({ error: "QR images must be 5 MB or smaller." }, { status: 413 })

  let formData: FormData
  try {
    formData = await request.formData()
  } catch {
    return NextResponse.json({ error: "Upload a PNG or JPEG QR image." }, { status: 400 })
  }
  const providerValue = formData.get("provider")
  const file = formData.get("file")
  if (typeof providerValue !== "string" || !paymentProviders.includes(providerValue as ManualPaymentProvider)) {
    return NextResponse.json({ error: "Choose bKash, Nagad, or Rocket." }, { status: 400 })
  }
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose a QR image to upload." }, { status: 400 })
  if (!["image/png", "image/jpeg"].includes(file.type)) {
    return NextResponse.json({ error: "Payment QR codes must be PNG or JPEG images." }, { status: 400 })
  }
  if (file.size === 0 || file.size > 5 * 1024 * 1024) {
    return NextResponse.json({ error: "QR images must be between 1 byte and 5 MB." }, { status: 400 })
  }

  const bytes = Buffer.from(await file.arrayBuffer())
  const isPng = file.type === "image/png" && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  const isJpeg = file.type === "image/jpeg" && bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255]))
  if (!isPng && !isJpeg) return NextResponse.json({ error: "The uploaded file is not a valid PNG or JPEG image." }, { status: 400 })

  const settings = await savePaymentQr(providerValue as ManualPaymentProvider, file.type, bytes)
  return NextResponse.json(settings, { status: 201 })
}
