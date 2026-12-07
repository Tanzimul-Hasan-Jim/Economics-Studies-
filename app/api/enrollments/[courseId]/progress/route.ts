import { NextResponse } from "next/server"
import { z } from "zod"

import { getCurrentUser } from "@/lib/auth"
import { triggerDueCourseNotifications } from "@/lib/course-notifications"
import { completeCourseLesson, getCourseLessons } from "@/lib/learning"
import { calculateCourseProgress } from "@/lib/course-progress"
import { boundedJsonError, readBoundedJson } from "@/lib/request-guards"
import { revalidatePath } from "next/cache"

const progressSchema = z.object({ lessonId: z.string().min(1) })

export async function POST(
  request: Request,
  { params }: { params: Promise<{ courseId: string }> },
) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to save your progress." }, { status: 401 })
  if (user.role !== "STUDENT") return NextResponse.json({ error: "Student access required." }, { status: 403 })

  const { courseId } = await params
  const body = await readBoundedJson(request, 2 * 1024)
  if (!body.ok) {
    const error = boundedJsonError(body)
    return NextResponse.json({ error: error.message }, { status: error.status })
  }
  const parsed = progressSchema.safeParse(body.value)
  if (!parsed.success || !(await getCourseLessons(courseId)).some((lesson) => lesson.id === parsed.data.lessonId)) {
    return NextResponse.json({ error: "Choose a valid lesson." }, { status: 400 })
  }

  const enrollment = await completeCourseLesson(user.id, courseId, parsed.data.lessonId)
  if (!enrollment) {
    return NextResponse.json({ error: "Enroll in this course to save lesson progress." }, { status: 403 })
  }
  revalidatePath(`/learn/${courseId}`)
  revalidatePath(`/courses/${courseId}`)
  if (enrollment.completedAt) {
    await triggerDueCourseNotifications(courseId)
  }

  const lessons = await getCourseLessons(courseId, true)
  return NextResponse.json({
    success: true,
    completedLessonIds: enrollment.completedLessonIds,
    ...calculateCourseProgress(enrollment.completedLessonIds, lessons),
  })
}
