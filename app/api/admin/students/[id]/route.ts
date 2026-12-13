import { NextResponse } from "next/server"
import { z } from "zod"

import { getCurrentUser, verifyPassword } from "@/lib/auth"
import { requestBodyTooLarge } from "@/lib/request-guards"
import { deleteStudentSubmissions } from "@/lib/assignment-store"
import { getUserEnrollments, removeUserEnrollment } from "@/lib/learning"
import { deleteStudentPaymentRequests } from "@/lib/payment-store"
import { deleteSiteImage, saveSiteImage, SiteImageValidationError, siteImageFilename } from "@/lib/site-image-store"
import { prisma } from "@/lib/prisma"
import { getCourses } from "@/lib/course-store"
import { revalidateYoutubeCommunityStatistics } from "@/lib/youtube-community-cache"

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const current = await getCurrentUser()
  if (!current) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 })
  if (current.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  if (requestBodyTooLarge(request, 5 * 1024 * 1024 + 64 * 1024)) return NextResponse.json({ error: "Profile image must be 5 MB or smaller." }, { status: 413 })
  const isMultipart = request.headers.get("content-type")?.includes("multipart/form-data") ?? false
  const formData = isMultipart ? await request.formData() : null
  const body = formData
    ? (formData.get("accountStatus") ? { accountStatus: formData.get("accountStatus") } : {})
    : await request.json()
  const parsed = z.object({ accountStatus: z.enum(["APPROVED", "REJECTED"]).optional() }).safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: "Invalid student update." }, { status: 400 })
  const file = formData?.get("profileImage")
  if (!parsed.data.accountStatus && !(file instanceof File)) return NextResponse.json({ error: "Choose an account status or profile picture to update." }, { status: 400 })
  const { id } = await params
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "Student not found." }, { status: 404 })
  const student = await prisma.user.findFirst({ where: { id, role: "STUDENT" }, select: { id: true, accountStatus: true, profileImage: true } })
  if (!student) return NextResponse.json({ error: "Student not found." }, { status: 404 })
  let uploaded: { url: string; filename: string } | null = null
  if (file instanceof File) {
    try {
      uploaded = await saveSiteImage(file)
    } catch (error) {
      if (error instanceof SiteImageValidationError) return NextResponse.json({ error: error.message }, { status: 400 })
      throw error
    }
  }
  let updatedStudent: { accountStatus: "PENDING" | "APPROVED" | "REJECTED"; profileImage: string | null }
  try {
    updatedStudent = await prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id },
        data: {
          ...(parsed.data.accountStatus ? { accountStatus: parsed.data.accountStatus } : {}),
          ...(uploaded ? { profileImage: uploaded.url } : {}),
        },
        select: { accountStatus: true, profileImage: true },
      })
      if (parsed.data.accountStatus === "REJECTED") await tx.session.deleteMany({ where: { userId: id } })
      return updated
    })
  } catch (error) {
    if (uploaded) await deleteSiteImage(uploaded.filename)
    throw error
  }
  if (uploaded && student.profileImage) {
    const previousFilename = siteImageFilename(student.profileImage)
    if (previousFilename) await deleteSiteImage(previousFilename)
  }
  if (parsed.data.accountStatus) revalidateYoutubeCommunityStatistics()
  return NextResponse.json({ success: true, accountStatus: updatedStudent.accountStatus, profileImage: updatedStudent.profileImage })
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const current = await getCurrentUser()
  if (!current) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 })
  if (current.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  const parsed = z.object({ password: z.string().min(1, "Enter your instructor password to delete this student.") }).safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Enter your instructor password to delete this student." }, { status: 400 })
  const instructor = await prisma.user.findUnique({ where: { id: current.id }, select: { id: true, passwordHash: true } })
  if (!instructor || !(await verifyPassword(parsed.data.password, instructor.passwordHash))) {
    return NextResponse.json({ error: "Incorrect instructor password. Student was not deleted." }, { status: 403 })
  }
  const { id } = await params
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "Student not found." }, { status: 404 })
  const student = await prisma.user.findFirst({ where: { id, role: "STUDENT" }, select: { id: true, profileImage: true } })
  if (!student) return NextResponse.json({ error: "Student not found." }, { status: 404 })
  const [enrollmentRecords, paymentRequests, submissions, reviews, quizAttempts, questions, notifications, courses] = await Promise.all([
    prisma.enrollment.findMany({ where: { userId: id }, select: { courseId: true } }),
    prisma.paymentRequest.findMany({ where: { studentId: id }, select: { courseId: true } }),
    prisma.assignmentSubmission.findMany({ where: { studentId: id }, select: { assignment: { select: { courseId: true } } } }),
    prisma.courseReview.findMany({ where: { userId: id }, select: { courseId: true } }),
    prisma.quizAttempt.findMany({ where: { userId: id }, select: { courseId: true } }),
    prisma.lessonQuestion.findMany({ where: { studentId: id }, select: { courseId: true } }),
    prisma.studentNotification.findMany({ where: { userId: id, courseId: { not: null } }, select: { courseId: true } }),
    getCourses(),
  ])
  const ownedCourseIds = new Set(courses.filter((course) => course.ownerId === current.id).map((course) => course.id))
  const relatedCourseIds = [
    ...enrollmentRecords.map((record) => record.courseId),
    ...paymentRequests.map((record) => record.courseId),
    ...submissions.map((record) => record.assignment.courseId),
    ...reviews.map((record) => record.courseId),
    ...quizAttempts.map((record) => record.courseId),
    ...questions.map((record) => record.courseId),
    ...notifications.flatMap((record) => record.courseId ? [record.courseId] : []),
  ]
  if (relatedCourseIds.some((courseId) => !ownedCourseIds.has(courseId))) {
    return NextResponse.json({ error: "This student has records in courses you do not manage. Ask an administrator who manages all of those courses to delete the student account." }, { status: 403 })
  }
  await deleteStudentSubmissions(id)
  const enrollments = await getUserEnrollments(id)
  for (const enrollment of enrollments) await removeUserEnrollment(id, enrollment.courseId)
  await deleteStudentPaymentRequests(id)
  await prisma.user.delete({ where: { id } })
  revalidateYoutubeCommunityStatistics()
  const profileImageFilename = student.profileImage ? siteImageFilename(student.profileImage) : undefined
  if (profileImageFilename) await deleteSiteImage(profileImageFilename)
  return NextResponse.json({ success: true })
}
