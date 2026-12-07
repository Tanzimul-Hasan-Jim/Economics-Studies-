import { NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { getLandingPageSettings } from "@/lib/landing-page-store"
import { prisma } from "@/lib/prisma"
import { googleDrivePreviewUrl, parseGoogleDriveFileId } from "@/lib/google-drive"

export const dynamic = "force-dynamic"
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser(); if (!user) return NextResponse.json({ error: "Sign in to read this book." }, { status: 401 })
  const { id } = await params; const [settings, order] = await Promise.all([getLandingPageSettings(), prisma.bookOrder.findFirst({ where: { studentId: user.id, bookId: id, status: "approved" } })])
  const book = settings.books.find((item) => item.id === id && item.published); if (!book) return NextResponse.json({ error: "Book not found." }, { status: 404 }); if (!order && user.role !== "ADMIN") return NextResponse.json({ error: "Purchase this book to read it." }, { status: 403 })
  const fileId = parseGoogleDriveFileId(book.pdfUrl)
  if (!fileId) return NextResponse.json({ error: "The saved book link is not a valid Google Drive file link." }, { status: 422 })
  return NextResponse.redirect(googleDrivePreviewUrl(fileId), {
    status: 307,
    headers: { "Cache-Control": "private, no-store" },
  })
}
