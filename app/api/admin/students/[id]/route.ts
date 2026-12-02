import { NextResponse } from "next/server"
import { z } from "zod"

import { getCurrentUser } from "@/lib/auth"
import { requestBodyTooLarge } from "@/lib/request-guards"
import { deleteStudentSubmissions } from "@/lib/assignment-store"
import { getUserEnrollments, removeUserEnrollment } from "@/lib/learning"
import { deleteStudentPaymentRequests } from "@/lib/payment-store"
import { deleteSiteImage, saveSiteImage, SiteImageValidationError, siteImageFilename } from "@/lib/site-image-store"
import { prisma } from "@/lib/prisma"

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
  return NextResponse.json({ success: true, accountStatus: updatedStudent.accountStatus, profileImage: updatedStudent.profileImage })
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const current = await getCurrentUser()
  if (!current) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 })
  if (current.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  const { id } = await params
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "Student not found." }, { status: 404 })
  const student = await prisma.user.findFirst({ where: { id, role: "STUDENT" }, select: { id: true, profileImage: true } })
  if (!student) return NextResponse.json({ error: "Student not found." }, { status: 404 })
  await deleteStudentSubmissions(id)
  const enrollments = await getUserEnrollments(id)
  for (const enrollment of enrollments) await removeUserEnrollment(id, enrollment.courseId)
  await deleteStudentPaymentRequests(id)
  await prisma.user.delete({ where: { id } })
  const profileImageFilename = student.profileImage ? siteImageFilename(student.profileImage) : undefined
  if (profileImageFilename) await deleteSiteImage(profileImageFilename)
  return NextResponse.json({ success: true })
}
