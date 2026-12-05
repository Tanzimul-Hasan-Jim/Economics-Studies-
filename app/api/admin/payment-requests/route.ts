import { NextResponse } from "next/server"
import { z } from "zod"

import { getCurrentUser, readUsers } from "@/lib/auth"
import { getCourses } from "@/lib/course-store"
import { dispatchDueCourseNotifications } from "@/lib/course-notifications"
import { archivePaymentRequest, getPaymentRequests, getPaymentSmsReceipts, reviewPaymentRequest } from "@/lib/payment-store"
import { smtpConfigured } from "@/lib/email"

export const dynamic = "force-dynamic"

const reviewSchema = z.object({
  requestId: z.string().min(1),
  decision: z.enum(["approved", "rejected"]),
})

async function requireAdmin() {
  const user = await getCurrentUser()
  if (!user) return { error: NextResponse.json({ error: "Sign in to continue." }, { status: 401 }) }
  if (user.role !== "ADMIN") return { error: NextResponse.json({ error: "Administrator access required." }, { status: 403 }) }
  return { user }
}

export async function GET() {
  const auth = await requireAdmin()
  if (auth.error) return auth.error
  const [allRequests, allSmsReceipts, users, courses] = await Promise.all([getPaymentRequests(true), getPaymentSmsReceipts(), readUsers(), getCourses()])
  const manageableCourseIds = new Set(courses.filter((course) => course.ownerId === auth.user.id).map((course) => course.id))
  const requests = allRequests.filter((request) => manageableCourseIds.has(request.courseId))
  const manageableRequestIds = new Set(requests.map((request) => request.id))
  const smsReceipts = allSmsReceipts.filter((receipt) => receipt.matchedRequestId && manageableRequestIds.has(receipt.matchedRequestId))
  const userById = new Map(users.map((user) => [user.id, user]))
  const courseById = new Map(courses.map((course) => [course.id, course]))
  return NextResponse.json({
    emailConfigured: smtpConfigured(),
    smsReceipts: smsReceipts.map((receipt) => {
      const matched = requests.find((request) => request.id === receipt.matchedRequestId)
      return {
        ...receipt,
        studentName: matched ? matched.studentId ? userById.get(matched.studentId)?.name ?? "Deleted student" : "Deleted student" : "",
        courseTitle: matched ? courseById.get(matched.courseId)?.title ?? "Deleted course" : "",
      }
    }),
    requests: requests.map((request) => ({
      ...request,
      studentName: request.studentId ? userById.get(request.studentId)?.name ?? "Deleted student" : "Deleted student",
      studentEmail: request.studentId ? userById.get(request.studentId)?.email ?? "" : "",
      courseTitle: courseById.get(request.courseId)?.title ?? "Deleted course",
      reviewedByName: request.reviewedBy ? userById.get(request.reviewedBy)?.name ?? "Former admin" : null,
    })),
  })
}

export async function PUT(request: Request) {
  const auth = await requireAdmin()
  if (auth.error) return auth.error
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Submit a valid review decision." }, { status: 400 })
  }
  const parsed = reviewSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: "Choose a valid payment request and decision." }, { status: 400 })

  const [requests, users, courses] = await Promise.all([getPaymentRequests(), readUsers(), getCourses()])
  const pendingRequest = requests.find((item) => item.id === parsed.data.requestId)
  if (!pendingRequest) return NextResponse.json({ error: "Payment request not found." }, { status: 404 })
  if (pendingRequest.archivedAt) return NextResponse.json({ error: "This request is archived and cannot be reviewed." }, { status: 409 })
  if (pendingRequest.status !== "pending") return NextResponse.json({ error: "This payment request has already been reviewed." }, { status: 409 })
  if (!pendingRequest.studentId) return NextResponse.json({ error: "The student account for this payment record no longer exists." }, { status: 404 })
  const student = users.find((item) => item.id === pendingRequest.studentId && item.role === "STUDENT")
  const course = courses.find((item) => item.id === pendingRequest.courseId)
  if (!student || !course || course.ownerId !== auth.user.id) return NextResponse.json({ error: "The student or course no longer exists." }, { status: 404 })

  const result = await reviewPaymentRequest(pendingRequest.id, parsed.data.decision, auth.user.id)
  if ("error" in result) {
    if (result.error === "already_reviewed") return NextResponse.json({ error: "This payment request has already been reviewed." }, { status: 409 })
    if (result.error === "duplicate_transaction") return NextResponse.json({ error: "This TrxID appears on another payment request. Verify the provider statement before approving either request." }, { status: 409 })
    if (result.error === "already_enrolled") return NextResponse.json({ error: "The student is already enrolled, so this payment request cannot grant access again." }, { status: 409 })
    if (result.error === "enrollment_closed") return NextResponse.json({ error: "Enrollment is closed for this course. The payment request was not approved." }, { status: 409 })
    if (result.error === "course_full") return NextResponse.json({ error: "This course has no seats left. The payment request was not approved." }, { status: 409 })
    if (result.error === "gateway_unverified") return NextResponse.json({ error: "The gateway has not confirmed this payment yet." }, { status: 409 })
    if (result.error === "archived") return NextResponse.json({ error: "This request was archived before it could be reviewed." }, { status: 409 })
    return NextResponse.json({ error: "Payment request not found." }, { status: 404 })
  }

  let emailWarning = ""
  try {
    const delivery = await dispatchDueCourseNotifications()
    if (!delivery.configured) {
      emailWarning = `${parsed.data.decision === "approved" ? "Enrollment approved" : "Payment request reviewed"}, but email is not configured. Configure SMTP to notify students.`
    }
  } catch (error) {
    console.error("Payment review notification email could not be sent.", error)
    emailWarning = "Payment decision was saved, but notification email could not be sent. Check SMTP configuration and server logs."
  }
  return NextResponse.json({ request: result.request, emailWarning })
}

export async function DELETE(request: Request) {
  const auth = await requireAdmin()
  if (auth.error) return auth.error
  let body: unknown
  try { body = await request.json() } catch { return NextResponse.json({ error: "Choose a payment request to archive." }, { status: 400 }) }
  const parsed = z.object({ requestId: z.string().uuid() }).safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: "Choose a valid payment request." }, { status: 400 })
  const [requests, courses] = await Promise.all([getPaymentRequests(true), getCourses()])
  const requestToArchive = requests.find((item) => item.id === parsed.data.requestId)
  const course = requestToArchive && courses.find((item) => item.id === requestToArchive.courseId)
  if (!requestToArchive || !course || course.ownerId !== auth.user.id) {
    return NextResponse.json({ error: "Payment request not found." }, { status: 404 })
  }
  const result = await archivePaymentRequest(parsed.data.requestId, auth.user.id)
  if ("error" in result) {
    if (result.error === "already_archived") return NextResponse.json({ error: "This request is already archived." }, { status: 409 })
    return NextResponse.json({ error: "Payment request not found." }, { status: 404 })
  }
  return NextResponse.json({ archived: true, request: result.request })
}
