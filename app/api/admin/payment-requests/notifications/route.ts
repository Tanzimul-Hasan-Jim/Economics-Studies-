import { NextResponse } from "next/server"

import { getCurrentUser } from "@/lib/auth"
import { getCourses } from "@/lib/course-store"
import { prisma } from "@/lib/prisma"
import { getLandingPageSettings } from "@/lib/landing-page-store"

export const dynamic = "force-dynamic"

export async function GET() {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 })
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  const courses = await getCourses()
  const manageableCourseIds = courses.filter((course) => course.ownerId === user.id).map((course) => course.id)
  const requests = await prisma.paymentRequest.findMany({
    where: { status: "pending", archivedAt: null, courseId: { in: manageableCourseIds } },
    orderBy: { submittedAt: "desc" },
    take: 500,
    select: {
      id: true,
      submittedAt: true,
      amount: true,
      student: { select: { name: true } },
      course: { select: { title: true } },
    },
  })
  const [bookOrders, settings] = await Promise.all([
    prisma.bookOrder.findMany({ where: { status: "pending" }, orderBy: { submittedAt: "desc" }, take: 500 }),
    getLandingPageSettings(),
  ])
  const bookTitles = new Map(settings.books.map((book) => [book.id, book.title]))
  const students = new Map((await prisma.user.findMany({ where: { id: { in: [...new Set(bookOrders.map((order) => order.studentId))] } }, select: { id: true, name: true } })).map((student) => [student.id, student.name]))
  return NextResponse.json({ requests: requests.map((request) => ({
    id: request.id,
    submittedAt: request.submittedAt.toISOString(),
    amount: Number(request.amount),
    studentName: request.student?.name ?? "Deleted student",
    courseTitle: request.course.title,
  })), bookOrders: bookOrders.map((order) => ({
    id: order.id,
    submittedAt: order.submittedAt.toISOString(),
    amount: Number(order.amount),
    studentName: students.get(order.studentId) ?? "Deleted student",
    bookTitle: bookTitles.get(order.bookId) ?? "Removed book",
  })) }, { headers: { "Cache-Control": "no-store, max-age=0, must-revalidate" } })
}
