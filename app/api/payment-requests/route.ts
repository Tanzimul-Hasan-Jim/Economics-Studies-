import { NextResponse } from "next/server"
import { z } from "zod"

import { getCurrentUser } from "@/lib/auth"
import { boundedJsonError, readBoundedJson } from "@/lib/request-guards"
import { consumeRateLimit } from "@/lib/shared-rate-limit"
import { getCoursePaymentCode, paymentProviders } from "@/lib/course-payment"
import { triggerDueCourseNotifications } from "@/lib/course-notifications"
import { getPublicCourses } from "@/lib/course-store"
import { getUserEnrollments } from "@/lib/learning"
import { createPaymentRequest, getPaymentSettings, getStudentPaymentRequest } from "@/lib/payment-store"

export const dynamic = "force-dynamic"

const requestSchema = z.object({
  courseId: z.string().trim().min(1).max(120),
  provider: z.enum(paymentProviders),
  transactionId: z.string().trim().min(3).max(100),
  senderNumber: z.string().trim().min(7).max(24).regex(/^[+0-9()\s-]+$/, "Enter a valid sender mobile number."),
  reference: z.string().trim().min(1).max(40),
})

export async function GET(request: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to check your payment request." }, { status: 401 })
  if (user.role !== "STUDENT") return NextResponse.json({ error: "Student access required." }, { status: 403 })
  const courseId = new URL(request.url).searchParams.get("courseId")?.trim()
  if (!courseId) return NextResponse.json({ error: "Course id is required." }, { status: 400 })
  return NextResponse.json(await getStudentPaymentRequest(user.id, courseId))
}

export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in before submitting payment details." }, { status: 401 })
  if (user.role !== "STUDENT") return NextResponse.json({ error: "Student access required." }, { status: 403 })
  try {
    const rate = await consumeRateLimit(`payment-manual:${user.id}`, 8, 10 * 60_000)
    if (!rate.allowed) return NextResponse.json({ error: "Too many payment submissions. Try again later." }, { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } })
  } catch (error) {
    console.error("Manual payment rate limiter is unavailable.", error)
    return NextResponse.json({ error: "Payment submission is temporarily unavailable. Please try again shortly." }, { status: 503 })
  }

  const body = await readBoundedJson(request, 8 * 1024)
  if (!body.ok) {
    const error = boundedJsonError(body)
    return NextResponse.json({ error: error.message }, { status: error.status })
  }
  const parsed = requestSchema.safeParse(body.value)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Complete all payment fields.", issues: parsed.error.issues.map((issue) => ({ path: issue.path, message: issue.message })) }, { status: 400 })

  const course = (await getPublicCourses()).find((item) => item.id === parsed.data.courseId)
  if (!course) return NextResponse.json({ error: "Course not found." }, { status: 404 })
  if (course.enrollmentOpen === false) return NextResponse.json({ error: "Enrollment for this course is currently closed." }, { status: 403 })
  if ((await getUserEnrollments(user.id)).some((item) => item.courseId === course.id)) {
    return NextResponse.json({ error: "You are already enrolled in this course." }, { status: 409 })
  }
  const expectedReference = getCoursePaymentCode(course.id)
  if (parsed.data.reference.toUpperCase() !== expectedReference) {
    return NextResponse.json({ error: `Enter this course's reference code exactly: ${expectedReference}.` }, { status: 400 })
  }
  if (!Number.isFinite(course.finalPrice) || course.finalPrice <= 0) {
    return NextResponse.json({ error: "This course does not have a payable price yet. Please contact the administrator." }, { status: 400 })
  }
  const paymentSettings = await getPaymentSettings()
  if (!paymentSettings[parsed.data.provider].number) {
    return NextResponse.json({ error: "This payment method is not currently available." }, { status: 400 })
  }

  const result = await createPaymentRequest({
    studentId: user.id,
    courseId: course.id,
    provider: parsed.data.provider,
    transactionId: parsed.data.transactionId,
    senderNumber: parsed.data.senderNumber,
    reference: parsed.data.reference.toUpperCase(),
    amount: course.finalPrice,
  })
  if ("error" in result) {
    if (result.error === "already_enrolled") return NextResponse.json({ error: "You are already enrolled in this course." }, { status: 409 })
    if (result.error === "student_missing") return NextResponse.json({ error: "Student account not found." }, { status: 404 })
    if (result.error === "duplicate_transaction") {
      return NextResponse.json({ error: "এই TrxID আগেই ব্যবহার করা হয়েছে। একই TrxID দিয়ে অন্য course-এর payment request জমা দেওয়া যাবে না।" }, { status: 409 })
    }
    return NextResponse.json({ error: "You already have an active payment request for this course." }, { status: 409 })
  }
  await triggerDueCourseNotifications(course.id)
  return NextResponse.json({ success: true, requestId: result.request.id }, { status: 201 })
}
