import crypto from "crypto"

import { prisma } from "@/lib/prisma"
import { revalidateTag } from "next/cache"
import type { ManualPaymentProvider, PaymentProvider } from "@/lib/course-payment"
import { deleteStoredObject, putStoredObject, readStoredObject } from "@/lib/object-storage"
import { registerStoredAsset, removeStoredAsset } from "@/lib/stored-assets"
import { omitKeys } from "@/lib/utils"
import { revalidateYoutubeCommunityStatistics } from "@/lib/youtube-community-cache"

export type PaymentMethodSettings = { number: string; qrKey: string; qrMimeType: string }
export type PaymentSettings = Record<ManualPaymentProvider, PaymentMethodSettings>
export type PaymentRequestStatus = "pending" | "approved" | "rejected"
export type PaymentReviewMode = "admin" | "sms_assisted" | "gateway" | "both"
export type PaymentRequest = {
  id: string
  studentId: string | null
  courseId: string
  provider: PaymentProvider
  transactionId: string
  senderNumber: string | null
  reference: string
  amount: number
  submittedAt: string
  status: PaymentRequestStatus
  reviewedAt?: string
  reviewedBy?: string
  gatewayVerifiedAt?: string
  gatewayBankTransactionId?: string
  gatewayPaymentChannel?: string
  archivedAt?: string
  archivedBy?: string
}

const emptyMethod = (): PaymentMethodSettings => ({ number: "", qrKey: "", qrMimeType: "" })
const emptySettings = (): PaymentSettings => ({ bkash: emptyMethod(), nagad: emptyMethod(), rocket: emptyMethod() })
const fromSetting = (row?: { number: string; qrKey: string | null; qrMimeType: string | null } | null): PaymentMethodSettings => ({ number: row?.number ?? "", qrKey: row?.qrKey ?? "", qrMimeType: row?.qrMimeType ?? "" })
type PaymentRequestRow = NonNullable<Awaited<ReturnType<typeof prisma.paymentRequest.findFirst>>>
const fromRequest = (row: PaymentRequestRow): PaymentRequest => {
  const safeRequest = omitKeys(row, ["gatewaySessionKey"])
  return {
    ...safeRequest,
    provider: row.provider as PaymentProvider,
    status: row.status as PaymentRequestStatus,
    amount: Number(row.amount),
    submittedAt: row.submittedAt.toISOString(),
    reviewedAt: row.reviewedAt?.toISOString(),
    reviewedBy: row.reviewedBy ?? undefined,
    gatewayVerifiedAt: row.gatewayVerifiedAt?.toISOString(),
    gatewayBankTransactionId: row.gatewayBankTransactionId ?? undefined,
    gatewayPaymentChannel: row.gatewayPaymentChannel ?? undefined,
    archivedAt: row.archivedAt?.toISOString(),
    archivedBy: row.archivedBy ?? undefined,
  }
}

export function getPaymentSettings() {
  return (async () => {
    const rows = await prisma.paymentMethodSetting.findMany()
    const settings = emptySettings()
    for (const provider of ["bkash", "nagad", "rocket"] as const) settings[provider] = fromSetting(rows.find((row) => row.provider === provider))
    return settings
  })()
}

export function savePaymentNumbers(numbers: Record<ManualPaymentProvider, string>) {
  return prisma.$transaction(async (tx) => {
    for (const provider of ["bkash", "nagad", "rocket"] as const) await tx.paymentMethodSetting.upsert({ where: { provider }, create: { provider, number: numbers[provider] }, update: { number: numbers[provider] } })
    const rows = await tx.paymentMethodSetting.findMany()
    const settings = emptySettings()
    for (const provider of ["bkash", "nagad", "rocket"] as const) settings[provider] = fromSetting(rows.find((row) => row.provider === provider))
    return settings
  })
}

export async function getPaymentReviewMode(): Promise<PaymentReviewMode> {
  const setting = await prisma.siteSetting.findUnique({ where: { key: "payment_review_mode" } })
  return setting?.value === "sms_assisted" || setting?.value === "gateway" || setting?.value === "both" ? setting.value : "admin"
}

export async function savePaymentReviewMode(mode: PaymentReviewMode) {
  await prisma.siteSetting.upsert({
    where: { key: "payment_review_mode" },
    create: { key: "payment_review_mode", value: mode },
    update: { value: mode },
  })
  return mode
}

export async function recordPaymentSmsReceipt(input: {
  provider: ManualPaymentProvider
  transactionId: string
  senderId: string
  amount: number
  receivedAt: Date
}) {
  const transactionId = input.transactionId.trim().toUpperCase()
  const matching = await prisma.paymentRequest.findFirst({
    where: { provider: input.provider, transactionId, amount: input.amount, status: "pending" },
    select: { id: true },
  })
  try {
    await prisma.paymentSmsReceipt.create({ data: {
      ...input,
      transactionId,
      matchedRequestId: matching?.id ?? null,
    } })
    return { duplicate: false, matchedRequestId: matching?.id ?? null }
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") return { duplicate: true, matchedRequestId: null }
    throw error
  }
}

export function getPaymentSmsReceipts() {
  return prisma.paymentSmsReceipt.findMany({ orderBy: { receivedAt: "desc" }, take: 100 }).then((rows) => rows.map((row) => ({
    ...row,
    amount: Number(row.amount),
    receivedAt: row.receivedAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
  })))
}

export function savePaymentQr(provider: ManualPaymentProvider, mimeType: string, bytes: Buffer) {
  return (async () => {
    const key = crypto.randomUUID()
    const extension = mimeType === "image/png" ? ".png" : ".jpg"
    const storageKey = `payment-qr/${key}${extension}`
    await putStoredObject(storageKey, bytes, mimeType)
    try {
      await registerStoredAsset({ storageKey, originalName: `${provider} QR${extension}`, mimeType, sizeBytes: bytes.length, purpose: "payment-qr" })
    } catch (error) {
      await deleteStoredObject(storageKey)
      throw error
    }

    const previous = await prisma.paymentMethodSetting.findUnique({ where: { provider } })
    try {
      await prisma.paymentMethodSetting.upsert({ where: { provider }, create: { provider, number: "", qrKey: key, qrMimeType: mimeType }, update: { qrKey: key, qrMimeType: mimeType } })
    } catch (error) {
      await deleteStoredObject(storageKey)
      await removeStoredAsset(storageKey)
      throw error
    }
    if (previous?.qrKey && /^[0-9a-f-]{36}$/i.test(previous.qrKey)) {
      const previousExtension = previous.qrMimeType === "image/png" ? ".png" : ".jpg"
      const previousStorageKey = `payment-qr/${previous.qrKey}${previousExtension}`
      await deleteStoredObject(previousStorageKey)
      await removeStoredAsset(previousStorageKey)
    }
    return fromSetting(await prisma.paymentMethodSetting.findUnique({ where: { provider } }))
  })()
}

export function getPaymentQr(provider: ManualPaymentProvider) {
  return (async () => {
    const method = fromSetting(await prisma.paymentMethodSetting.findUnique({ where: { provider } }))
    if (!/^[0-9a-f-]{36}$/i.test(method.qrKey) || !["image/png", "image/jpeg"].includes(method.qrMimeType)) return null
    const extension = method.qrMimeType === "image/png" ? ".png" : ".jpg"
    const bytes = await readStoredObject(`payment-qr/${method.qrKey}${extension}`)
    if (!bytes) return null
    return { bytes, mimeType: method.qrMimeType }
  })()
}

export function getPaymentRequests(includeArchived = false) {
  return prisma.paymentRequest.findMany({ where: includeArchived ? undefined : { archivedAt: null }, orderBy: { submittedAt: "desc" } }).then((items) => items.map(fromRequest))
}

export function deleteStudentPaymentRequests(studentId: string) {
  return prisma.paymentRequest.updateMany({ where: { studentId, archivedAt: null }, data: { archivedAt: new Date() } }).then(() => undefined)
}

export function getStudentPaymentRequest(studentId: string, courseId: string) {
  return prisma.paymentRequest.findFirst({ where: { studentId, courseId, archivedAt: null }, orderBy: { submittedAt: "desc" } }).then((item) => item ? fromRequest(item) : null)
}

export function createPaymentRequest(input: Omit<PaymentRequest, "id" | "submittedAt" | "status" | "studentId"> & { studentId: string }) {
  return prisma.$transaction(async (tx) => {
    const lockedUsers = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM users WHERE id = ${input.studentId}::uuid FOR UPDATE`
    if (!lockedUsers.length) return { error: "student_missing" as const }

    const enrollment = await tx.enrollment.findUnique({
      where: { userId_courseId: { userId: input.studentId, courseId: input.courseId } },
      select: { id: true },
    })
    if (enrollment) return { error: "already_enrolled" as const }

    const transactionId = input.transactionId.trim().toUpperCase()
    const duplicateTransaction = await tx.paymentRequest.findFirst({ where: { transactionId: { equals: transactionId, mode: "insensitive" } } })
    if (duplicateTransaction) return { error: "duplicate_transaction" as const }
    const existing = await tx.paymentRequest.findFirst({ where: { studentId: input.studentId, courseId: input.courseId, status: { not: "rejected" }, archivedAt: null }, orderBy: { submittedAt: "desc" } })
    if (existing) return { error: "already_exists" as const, request: fromRequest(existing) }
    const request = await tx.paymentRequest.create({ data: { ...input, transactionId } })
    return { request: fromRequest(request) }
  }).catch((error) => {
    if ((error as { code?: string }).code === "P2002") return { error: "duplicate_transaction" as const }
    throw error
  })
}

export function reviewPaymentRequest(id: string, decision: "approved" | "rejected", adminId: string) {
  return prisma.$transaction(async (tx) => {
    const existingRequest = await tx.paymentRequest.findUnique({ where: { id } })
    if (!existingRequest) return { error: "not_found" as const }
    // Serialize reviews of the same payment, then re-read its status after any wait.
    await tx.$queryRaw`SELECT id FROM payment_requests WHERE id = ${id}::uuid FOR UPDATE`
    const request = await tx.paymentRequest.findUnique({ where: { id } })
    if (!request) return { error: "not_found" as const }
    if (request.archivedAt) return { error: "archived" as const }
    if (request.status !== "pending") return { error: "already_reviewed" as const }
    const duplicateTransaction = await tx.paymentRequest.findFirst({
      where: { id: { not: request.id }, transactionId: { equals: request.transactionId, mode: "insensitive" } },
      select: { id: true },
    })
    if (duplicateTransaction) return { error: "duplicate_transaction" as const }
    if (request.provider === "sslcommerz" && !request.gatewayVerifiedAt) return { error: "gateway_unverified" as const }
    if (decision === "approved" && !request.studentId) return { error: "student_missing" as const }
    if (decision === "approved") {
      // The course row lock prevents two simultaneous approvals from taking the final seat.
      const lockedCourses = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM courses WHERE id = ${request.courseId} FOR UPDATE`
      if (!lockedCourses.length) return { error: "not_found" as const }
      const course = await tx.course.findUnique({ where: { id: request.courseId }, select: { data: true } })
      if (!course) return { error: "not_found" as const }
      const settings = course.data && typeof course.data === "object" && !Array.isArray(course.data)
        ? course.data as Record<string, unknown>
        : {}
      const enrollment = await tx.enrollment.findUnique({ where: { userId_courseId: { userId: request.studentId!, courseId: request.courseId } }, select: { id: true } })
      if (enrollment) return { error: "already_enrolled" as const }
      if (settings.enrollmentOpen === false) return { error: "enrollment_closed" as const }
      if (typeof settings.seatCapacity === "number") {
        const enrolledCount = await tx.enrollment.count({ where: { courseId: request.courseId } })
        if (enrolledCount >= settings.seatCapacity) return { error: "course_full" as const }
      }
      await tx.enrollment.create({ data: { userId: request.studentId!, courseId: request.courseId } })
    }
    const updated = await tx.paymentRequest.update({ where: { id }, data: { status: decision, reviewedAt: new Date(), reviewedBy: adminId } })
    return { request: fromRequest(updated) }
  }).then((result) => {
    if (decision === "approved" && "request" in result) {
      revalidateTag("course-enrollment-counts")
      revalidateYoutubeCommunityStatistics()
    }
    return result
  })
}

export function archivePaymentRequest(id: string, adminId: string) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM payment_requests WHERE id = ${id}::uuid FOR UPDATE`
    const request = await tx.paymentRequest.findUnique({ where: { id } })
    if (!request) return { error: "not_found" as const }
    if (request.archivedAt) return { error: "already_archived" as const }
    const archived = await tx.paymentRequest.update({ where: { id }, data: { archivedAt: new Date(), archivedBy: adminId } })
    return { request: fromRequest(archived) }
  })
}
