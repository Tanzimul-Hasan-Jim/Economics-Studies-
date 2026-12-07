import { NextResponse } from "next/server"

import { getCurrentUser } from "@/lib/auth"
import { getUserEnrollments } from "@/lib/learning"
import { getCourses } from "@/lib/course-store"
import { parseGoogleDriveFileId, verifyPublicDriveFile } from "@/lib/google-drive"

export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to view course notes." }, { status: 401 })
  const { searchParams } = new URL(request.url)
  const courseId = searchParams.get("courseId") ?? ""
  const requestedFileId = searchParams.get("fileId") ?? ""
  const fileId = parseGoogleDriveFileId(`https://drive.google.com/file/d/${requestedFileId}/view`)
  if (!courseId || !fileId) return NextResponse.json({ error: "Course or note not found." }, { status: 404 })

  const course = (await getCourses()).find((item) => item.id === courseId)
  if (!course) return NextResponse.json({ error: "Course or note not found." }, { status: 404 })
  if (user.role !== "ADMIN" && !(await getUserEnrollments(user.id)).some((item) => item.courseId === courseId)) {
    return NextResponse.json({ error: "Enroll in this course to access its notes." }, { status: 403 })
  }

  const now = Date.now()
  const attachedAndReleased = course.content?.some((module, weekIndex) => {
    const weekStart = module.startAt || getWeekStart(course.kickoffAt, weekIndex)
    return module.lessons.some((lesson) => {
      const lessonRelease = lesson.releaseAt || weekStart
      if (lessonRelease && Date.parse(lessonRelease) > now) return false
      if (lesson.materials?.some((material) => parseGoogleDriveFileId(material.url) === fileId)) return true
      return lesson.submodules?.some((submodule) => {
        const release = submodule.releaseAt || lesson.releaseAt || weekStart
        return (!release || Date.parse(release) <= now) && Boolean(submodule.materials?.some((material) => parseGoogleDriveFileId(material.url) === fileId))
      }) ?? false
    })
  })
  if (!attachedAndReleased) return NextResponse.json({ error: "This note is not available yet." }, { status: 404 })
  const verification = await verifyPublicDriveFile(fileId, "pdf")
  if (!verification.ok) return NextResponse.json({ error: "The course note is currently unavailable." }, { status: 502 })

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 20000)
  try {
    const response = await fetch(`https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`, {
      redirect: "follow",
      signal: controller.signal,
      cache: "no-store",
    })
    const contentType = response.headers.get("content-type") ?? ""
    if (!response.ok || !contentType.toLowerCase().includes("pdf")) {
      await response.body?.cancel()
      return NextResponse.json({ error: "The course note is currently unavailable." }, { status: 502 })
    }
    return new Response(response.body, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": "inline; filename=course-note.pdf",
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    })
  } catch {
    return NextResponse.json({ error: "The course note is currently unavailable." }, { status: 502 })
  } finally {
    clearTimeout(timeout)
  }
}

function getWeekStart(kickoffAt: string | undefined, weekIndex: number) {
  if (!kickoffAt) return ""
  const date = new Date(kickoffAt)
  if (Number.isNaN(date.getTime())) return ""
  date.setUTCDate(date.getUTCDate() + weekIndex * 7)
  return date.toISOString()
}
