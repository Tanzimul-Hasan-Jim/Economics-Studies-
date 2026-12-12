import { NextResponse } from "next/server"
import { z } from "zod"
import { getCurrentUser } from "@/lib/auth"
import { getLandingPageSettings } from "@/lib/landing-page-store"
import { getPaymentSettings } from "@/lib/payment-store"
import { prisma } from "@/lib/prisma"
import { paymentProviders } from "@/lib/course-payment"
import { boundedJsonError, readBoundedJson } from "@/lib/request-guards"
import { consumeRateLimit } from "@/lib/shared-rate-limit"

export const dynamic = "force-dynamic"
const schema = z.object({ bookId: z.string().min(1).max(100), provider: z.enum(paymentProviders), transactionId: z.string().trim().min(3).max(100), senderNumber: z.string().trim().min(7).max(24).regex(/^[+0-9()\s-]+$/), reference: z.string().trim().min(1).max(40) })
export async function GET(request: Request) {
  const user = await getCurrentUser(); if (!user) return NextResponse.json({ error: "Sign in to check your book order." }, { status: 401 })
  const bookId = new URL(request.url).searchParams.get("bookId") ?? ""
  const order = await prisma.bookOrder.findFirst({ where: { studentId: user.id, bookId }, orderBy: { submittedAt: "desc" } })
  const settings = await getPaymentSettings()
  return NextResponse.json({ order, paymentNumbers: Object.fromEntries(Object.entries(settings).map(([key, value]) => [key, value.number])) })
}
export async function POST(request: Request) {
  const user = await getCurrentUser(); if (!user) return NextResponse.json({ error: "Sign in before ordering." }, { status: 401 }); if (user.role !== "STUDENT") return NextResponse.json({ error: "Student access required." }, { status: 403 })
  try { const rate = await consumeRateLimit(`book-order:${user.id}`, 5, 10 * 60_000); if (!rate.allowed) return NextResponse.json({ error: "Too many order attempts. Try again later." }, { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }) }
  catch (error) { console.error("Book order rate limiter is unavailable.", error); return NextResponse.json({ error: "Book ordering is temporarily unavailable. Please try again shortly." }, { status: 503 }) }
  const body = await readBoundedJson(request, 8 * 1024); if (!body.ok) { const error = boundedJsonError(body); return NextResponse.json({ error: error.message }, { status: error.status }) }
  const parsed = schema.safeParse(body.value); if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Complete all payment fields with valid details.", issues: parsed.error.issues.map((issue) => ({ path: issue.path, message: issue.message })) }, { status: 400 })
  const settings = await getLandingPageSettings(); const book = settings.books.find((item) => item.id === parsed.data.bookId && item.published); if (!book) return NextResponse.json({ error: "Book is not available." }, { status: 404 })
  if (!book.inStock) return NextResponse.json({ error: "This book is currently unavailable to order." }, { status: 409 })
  const ref = `BK-${book.id.slice(0, 8).toUpperCase()}`; if (parsed.data.reference.toUpperCase() !== ref) return NextResponse.json({ error: `Use this payment reference: ${ref}` }, { status: 400 })
  const paymentSettings = await getPaymentSettings(); if (!paymentSettings[parsed.data.provider].number) return NextResponse.json({ error: "That payment method is not configured." }, { status: 400 })
  try {
    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw<Array<{ locked: boolean }>>`SELECT pg_advisory_xact_lock(hashtext(${user.id}), hashtext(${book.id})) IS NULL AS locked`
      const duplicate = await tx.bookOrder.findFirst({ where: { studentId: user.id, bookId: book.id, status: "pending" }, select: { id: true } })
      if (duplicate) return { pending: true as const }
      const order = await tx.bookOrder.create({ data: { studentId: user.id, bookId: book.id, provider: parsed.data.provider, transactionId: parsed.data.transactionId, senderNumber: parsed.data.senderNumber, reference: ref, amount: Math.round(book.price * (100 - book.discount) / 100) } })
      return { order }
    })
    if ("pending" in result) return NextResponse.json({ error: "You already have a payment awaiting review for this book." }, { status: 409 })
    return NextResponse.json({ success: true, orderId: result.order.id }, { status: 201 })
  }
  catch (error) { if ((error as { code?: string }).code === "P2002") return NextResponse.json({ error: "That transaction ID has already been submitted." }, { status: 409 }); throw error }
}
