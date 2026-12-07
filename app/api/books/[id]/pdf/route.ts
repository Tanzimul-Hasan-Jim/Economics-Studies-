import { NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { getLandingPageSettings } from "@/lib/landing-page-store"
import { prisma } from "@/lib/prisma"
import { parseGoogleDriveFileId, verifyPublicDriveFile } from "@/lib/google-drive"

export const dynamic = "force-dynamic"
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser(); if (!user) return NextResponse.json({ error: "Sign in to read this book." }, { status: 401 })
  const { id } = await params; const [settings, order] = await Promise.all([getLandingPageSettings(), prisma.bookOrder.findFirst({ where: { studentId: user.id, bookId: id, status: "approved" } })])
  const book = settings.books.find((item) => item.id === id && item.published); if (!book) return NextResponse.json({ error: "Book not found." }, { status: 404 }); if (!order && user.role !== "ADMIN") return NextResponse.json({ error: "Purchase this book to read it." }, { status: 403 })
  const fileId = parseGoogleDriveFileId(book.pdfUrl); if (!fileId || !(await verifyPublicDriveFile(fileId, "pdf")).ok) return NextResponse.json({ error: "Book PDF is unavailable." }, { status: 502 })
  const response = await fetch(`https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`, { cache: "no-store", redirect: "follow", signal: AbortSignal.timeout(20000) }); if (!response.ok || !(response.headers.get("content-type") ?? "").toLowerCase().includes("pdf")) return NextResponse.json({ error: "Book PDF is unavailable." }, { status: 502 })
  return new Response(response.body, { headers: { "Content-Type": "application/pdf", "Content-Disposition": "inline; filename=book.pdf", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } })
}
