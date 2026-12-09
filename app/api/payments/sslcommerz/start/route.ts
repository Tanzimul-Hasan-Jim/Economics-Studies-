import crypto from "node:crypto"
import { NextResponse } from "next/server"

import { getCurrentUser } from "@/lib/auth"
import { getCoursePaymentCode } from "@/lib/course-payment"
import { getPublicCourses } from "@/lib/course-store"
import { getUserEnrollments } from "@/lib/learning"
import { createPaymentRequest, getPaymentReviewMode } from "@/lib/payment-store"
import { prisma } from "@/lib/prisma"
import { getSslCommerzSiteUrl, sslCommerzConfigured, sslCommerzGatewayUrl } from "@/lib/sslcommerz"
import { boundedJsonError, readBoundedJson } from "@/lib/request-guards"
import { consumeRateLimit } from "@/lib/shared-rate-limit"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in before paying." }, { status: 401 })
  if (user.role !== "STUDENT") return NextResponse.json({ error: "Student access required." }, { status: 403 })
  try {
    const rate = await consumeRateLimit(`payment-start:${user.id}`, 5, 10 * 60_000)
    if (!rate.allowed) return NextResponse.json({ error: "Too many checkout attempts. Try again later." }, { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } })
  } catch (error) {
    console.error("Payment checkout rate limiter is unavailable.", error)
    return NextResponse.json({ error: "Checkout is temporarily unavailable. Please try again shortly." }, { status: 503 })
  }
  const reviewMode = await getPaymentReviewMode()
  if (reviewMode !== "gateway" && reviewMode !== "both") return NextResponse.json({ error: "Online gateway checkout is currently switched off." }, { status: 409 })
  if (!sslCommerzConfigured()) return NextResponse.json({ error: "The administrator has not configured the payment gateway yet." }, { status: 503 })

  const result = await readBoundedJson(request, 4 * 1024)
  if (!result.ok) {
    const error = boundedJsonError(result)
    return NextResponse.json({ error: error.message }, { status: error.status })
  }
  const body = result.value
  const courseId = typeof body === "object" && body !== null && "courseId" in body && typeof body.courseId === "string" ? body.courseId.trim() : ""
  const phone = typeof body === "object" && body !== null && "phone" in body && typeof body.phone === "string" ? body.phone.trim() : ""
  if (!courseId || !/^[+0-9()\s-]{7,24}$/.test(phone)) return NextResponse.json({ error: "Enter a valid mobile number for the gateway checkout." }, { status: 400 })

  const course = (await getPublicCourses()).find((item) => item.id === courseId)
  if (!course) return NextResponse.json({ error: "Course not found." }, { status: 404 })
  if (course.enrollmentOpen === false) return NextResponse.json({ error: "Enrollment is closed for this course." }, { status: 403 })
  if ((await getUserEnrollments(user.id)).some((item) => item.courseId === course.id)) return NextResponse.json({ error: "You are already enrolled in this course." }, { status: 409 })
  if (!Number.isFinite(course.finalPrice) || course.finalPrice <= 0) return NextResponse.json({ error: "The course price is not available." }, { status: 400 })

  let baseUrl: string
  try {
    baseUrl = getSslCommerzSiteUrl()
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "A public HTTPS SITE_URL is required for gateway checkout." }, { status: 503 })
  }

  const tranId = `ES${crypto.randomUUID().replaceAll("-", "")}`
  const created = await createPaymentRequest({
    studentId: user.id,
    courseId: course.id,
    provider: "sslcommerz",
    transactionId: tranId,
    senderNumber: null,
    reference: getCoursePaymentCode(course.id),
    amount: course.finalPrice,
  })
  if ("error" in created) {
    if (created.error === "already_enrolled") return NextResponse.json({ error: "You are already enrolled in this course." }, { status: 409 })
    if (created.error === "student_missing") return NextResponse.json({ error: "Student account not found." }, { status: 404 })
    return NextResponse.json({ error: "There is already an active payment request for this course. Ask the administrator to review it first." }, { status: 409 })
  }

  const post = new URLSearchParams({
    store_id: process.env.SSLCOMMERZ_STORE_ID!,
    store_passwd: process.env.SSLCOMMERZ_STORE_PASSWORD!,
    total_amount: course.finalPrice.toFixed(2),
    currency: "BDT",
    tran_id: tranId,
    success_url: `${baseUrl}/api/payments/sslcommerz/return`,
    fail_url: `${baseUrl}/api/payments/sslcommerz/return`,
    cancel_url: `${baseUrl}/api/payments/sslcommerz/return`,
    ipn_url: `${baseUrl}/api/payments/sslcommerz/ipn`,
    product_name: course.title.slice(0, 200),
    product_category: "Online course",
    product_profile: "non-physical-goods",
    shipping_method: "NO",
    num_of_item: "1",
    cus_name: user.name,
    cus_email: user.email,
    cus_add1: "Bangladesh",
    cus_city: "Dhaka",
    cus_country: "Bangladesh",
    cus_phone: phone,
    value_a: created.request.id,
    value_b: course.id,
  })

  try {
    const response = await fetch(sslCommerzGatewayUrl(), {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: post,
      signal: AbortSignal.timeout(20_000),
      cache: "no-store",
    })
    const result = await response.json() as { status?: string; GatewayPageURL?: string; sessionkey?: string }
    if (!response.ok || result.status !== "SUCCESS" || !result.GatewayPageURL || !result.sessionkey) throw new Error("Gateway did not create a checkout session.")
    const checkoutUrl = new URL(result.GatewayPageURL)
    if (checkoutUrl.protocol !== "https:" || !(checkoutUrl.hostname === "sslcommerz.com" || checkoutUrl.hostname.endsWith(".sslcommerz.com"))) throw new Error("Gateway returned an invalid checkout address.")
    await prisma.paymentRequest.update({ where: { id: created.request.id }, data: { gatewaySessionKey: result.sessionkey } })
    return NextResponse.json({ checkoutUrl: checkoutUrl.toString() })
  } catch (error) {
    try {
      await prisma.paymentRequest.updateMany({ where: { id: created.request.id }, data: { status: "rejected", reviewedAt: new Date() } })
    } catch (cleanupError) {
      console.error("Could not mark the failed SSLCOMMERZ request as rejected.", cleanupError)
    }
    console.error("SSLCOMMERZ checkout initiation failed.", error)
    return NextResponse.json({ error: "Could not start secure gateway checkout. Please try again or contact the administrator." }, { status: 502 })
  }
}
