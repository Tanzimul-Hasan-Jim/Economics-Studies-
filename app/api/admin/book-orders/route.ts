import { NextResponse } from "next/server"
import { z } from "zod"
import { getCurrentUser } from "@/lib/auth"
import { getLandingPageSettings } from "@/lib/landing-page-store"
import { prisma } from "@/lib/prisma"

export const dynamic = "force-dynamic"
export async function GET() {
  const user = await getCurrentUser(); if (!user) return NextResponse.json({ error: "Sign in." }, { status: 401 }); if (user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  const [orders, users, settings] = await Promise.all([prisma.bookOrder.findMany({ orderBy: { submittedAt: "desc" } }), prisma.user.findMany({ select: { id: true, name: true, email: true } }), getLandingPageSettings()])
  const userMap = new Map(users.map((item) => [item.id, item])); const bookMap = new Map(settings.books.map((item) => [item.id, item.title]))
  return NextResponse.json({ orders: orders.map((order) => ({ ...order, amount: Number(order.amount), submittedAt: order.submittedAt.toISOString(), reviewedAt: order.reviewedAt?.toISOString(), studentName: userMap.get(order.studentId)?.name ?? "Deleted student", studentEmail: userMap.get(order.studentId)?.email ?? "", bookTitle: bookMap.get(order.bookId) ?? "Removed book" })) })
}
export async function PUT(request: Request) {
  const user = await getCurrentUser(); if (!user) return NextResponse.json({ error: "Sign in." }, { status: 401 }); if (user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  const parsed = z.object({ id: z.string().uuid(), decision: z.enum(["approved", "rejected"]) }).safeParse(await request.json().catch(() => null)); if (!parsed.success) return NextResponse.json({ error: "Choose a valid order and decision." }, { status: 400 })
  const updated = await prisma.bookOrder.updateMany({ where: { id: parsed.data.id, status: "pending" }, data: { status: parsed.data.decision, reviewedAt: new Date(), reviewedBy: user.id } })
  if (!updated.count) return NextResponse.json({ error: "Pending book order not found or already reviewed." }, { status: 409 })
  const order = await prisma.bookOrder.findUnique({ where: { id: parsed.data.id } })
  return NextResponse.json({ success: true, order })
}
