import { NextResponse } from "next/server"
import { revalidateTag } from "next/cache"
import { z } from "zod"
import { revalidatePath } from "next/cache"

import { getCurrentUser } from "@/lib/auth"
import { boundedJsonError, readBoundedJson } from "@/lib/request-guards"
import { prisma } from "@/lib/prisma"
import { getPublicCourses } from "@/lib/course-store"

export const dynamic = "force-dynamic"

const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(10, "Write at least 10 characters.").max(1200),
})

export async function GET(_request: Request, { params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params
  const course = (await getPublicCourses()).find((item) => item.id === courseId)
  if (!course) return NextResponse.json({ error: "Course not found." }, { status: 404 })

  const [reviews, user, summary] = await Promise.all([
    prisma.courseReview.findMany({
      where: { courseId },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: { id: true, rating: true, comment: true, createdAt: true, user: { select: { name: true } } },
    }),
    getCurrentUser(),
    prisma.courseReview.aggregate({
      where: { courseId },
      _avg: { rating: true },
      _count: { _all: true },
    }),
  ])

  let canReview = false
  let hasReviewed = false
  let reviewOpensAt: string | null = null
  if (user?.role === "STUDENT") {
    const enrollment = await prisma.enrollment.findUnique({ where: { userId_courseId: { userId: user.id, courseId } } })
    if (enrollment) {
      hasReviewed = Boolean(await prisma.courseReview.findUnique({ where: { userId_courseId: { userId: user.id, courseId } }, select: { id: true } }))
      const adminOpenAt = course.reviewOpenAt ? new Date(course.reviewOpenAt).getTime() : Number.POSITIVE_INFINITY
      const completedAt = enrollment.completedAt?.getTime() ?? Number.POSITIVE_INFINITY
      canReview = !hasReviewed && (Number.isFinite(completedAt) || Date.now() >= adminOpenAt)
      if (!canReview && Number.isFinite(adminOpenAt)) reviewOpensAt = new Date(adminOpenAt).toISOString()
    }
  }

  return NextResponse.json({
    reviews: reviews.map((review) => ({ ...review, createdAt: review.createdAt.toISOString() })),
    canReview,
    hasReviewed,
    reviewOpensAt,
    ratingAverage: summary._avg.rating ?? 0,
    reviewCount: summary._count._all,
  }, { headers: { "Cache-Control": "no-store" } })
}

export async function POST(request: Request, { params }: { params: Promise<{ courseId: string }> }) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to leave a course review." }, { status: 401 })
  if (user.role !== "STUDENT") return NextResponse.json({ error: "Only enrolled students can leave a course review." }, { status: 403 })

  const { courseId } = await params
  const course = (await getPublicCourses()).find((item) => item.id === courseId)
  if (!course) return NextResponse.json({ error: "Course not found." }, { status: 404 })

  const body = await readBoundedJson(request, 8 * 1024)
  if (!body.ok) {
    const error = boundedJsonError(body)
    return NextResponse.json({ error: error.message }, { status: error.status })
  }
  const parsed = reviewSchema.safeParse(body.value)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Enter a rating and review.", issues: parsed.error.issues.map((issue) => ({ path: issue.path, message: issue.message })) }, { status: 400 })

  const enrollment = await prisma.enrollment.findUnique({ where: { userId_courseId: { userId: user.id, courseId } } })
  if (!enrollment) return NextResponse.json({ error: "Only students enrolled in this course can review it." }, { status: 403 })
  const adminOpenAt = course.reviewOpenAt ? new Date(course.reviewOpenAt).getTime() : Number.POSITIVE_INFINITY
  if (!enrollment.completedAt && Date.now() < adminOpenAt) {
    return NextResponse.json({ error: "Reviews open after you complete the course or when the administrator opens them." }, { status: 403 })
  }

  try {
    await prisma.course.upsert({
      where: { id: courseId },
      create: {
        id: courseId,
        title: course.title,
        category: course.category || "General",
        published: course.published !== false,
        publishAt: course.publishAt ? new Date(course.publishAt) : null,
        featuredOrder: course.featuredOrder ?? 0,
        data: course as never,
      },
      update: {},
    })
    const review = await prisma.courseReview.create({ data: { userId: user.id, courseId, ...parsed.data } })
    revalidateTag("public-courses")
    revalidatePath(`/learn/${courseId}`)
    revalidatePath(`/courses/${courseId}`)
    return NextResponse.json({
      review: { id: review.id, rating: review.rating, comment: review.comment, createdAt: review.createdAt.toISOString(), user: { name: user.name } },
    }, { status: 201 })
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") return NextResponse.json({ error: "You have already reviewed this course." }, { status: 409 })
    throw error
  }
}
