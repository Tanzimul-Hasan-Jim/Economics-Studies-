import { NextResponse } from "next/server"

import { verifyAndRecordGatewayPayment } from "@/lib/sslcommerz-callback"
import { prisma } from "@/lib/prisma"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function POST(request: Request) {
  let form: FormData
  try { form = await request.formData() } catch { return NextResponse.redirect(new URL("/courses", request.url), 303) }
  const validationId = String(form.get("val_id") ?? "")
  const transactionId = String(form.get("tran_id") ?? "")
  const requestRow = transactionId ? await prisma.paymentRequest.findUnique({ where: { transactionId }, select: { courseId: true } }) : null
  if (validationId && transactionId) {
    try {
      const verified = await verifyAndRecordGatewayPayment(validationId, transactionId)
      if (verified.ok) return NextResponse.redirect(new URL(`/courses/${encodeURIComponent(verified.courseId)}/enroll?payment=received`, request.url), 303)
    } catch (error) {
      console.error("SSLCOMMERZ return validation failed.", error)
    }
  }
  if (requestRow) return NextResponse.redirect(new URL(`/courses/${encodeURIComponent(requestRow.courseId)}/enroll?payment=unverified`, request.url), 303)
  return NextResponse.redirect(new URL("/courses?payment=unverified", request.url), 303)
}
