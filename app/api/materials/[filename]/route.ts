import path from "path"
import { NextResponse } from "next/server"

import { getCurrentUser } from "@/lib/auth"
import { getCourses } from "@/lib/course-store"
import { getUserEnrollments } from "@/lib/learning"
import { createStoredReadUrl, readStoredObject } from "@/lib/object-storage"

const contentTypes: Record<string, string> = {
  ".pdf": "application/pdf",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".txt": "text/plain; charset=utf-8",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}

export async function GET(request: Request, { params }: { params: Promise<{ filename: string }> }) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to access this learning material." }, { status: 401 })

  const { filename } = await params
  if (!/^[0-9a-f-]{36}\.(pdf|mp4|webm|jpg|png|webp|txt|doc|docx)$/.test(filename)) {
    return NextResponse.json({ error: "Learning material not found." }, { status: 404 })
  }
  const courseId = new URL(request.url).searchParams.get("courseId")
  if (!courseId) return NextResponse.json({ error: "Course access is required." }, { status: 400 })
  if (user.role !== "ADMIN" && !(await getUserEnrollments(user.id)).some((item) => item.courseId === courseId)) {
    return NextResponse.json({ error: "Enroll in this course to access its materials." }, { status: 403 })
  }

  const course = (await getCourses()).find((item) => item.id === courseId)
  const materialUrl = `/api/materials/${filename}`
  const attached = course?.content?.some((module, weekIndex) => {
    const weekStart = module.startAt || getWeekStart(course.kickoffAt, weekIndex)
    return module.lessons.some((lesson) => {
      const lessonRelease = lesson.releaseAt || weekStart
      const lessonIsAvailable = !lessonRelease || Date.parse(lessonRelease) <= Date.now()
      if (!lessonIsAvailable) return false
      return lesson.videoUrl === materialUrl || lesson.materials?.some((material) => material.url === materialUrl) ||
        lesson.submodules?.some((submodule) => {
          const submoduleRelease = submodule.releaseAt || lesson.releaseAt || weekStart
          if (submoduleRelease && Date.parse(submoduleRelease) > Date.now()) return false
          return submodule.videoUrl === materialUrl || submodule.materials?.some((material) => material.url === materialUrl)
        })
    })
  })
  if (!attached) return NextResponse.json({ error: "Learning material not found." }, { status: 404 })

  const storageKey = `uploads/${filename}`
  const signedUrl = await createStoredReadUrl(storageKey, 60 * 60)
  if (signedUrl) {
    return NextResponse.redirect(signedUrl, { status: 302, headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } })
  }

  const extension = path.extname(filename)
  const file = await readStoredObject(storageKey)
  if (!file) {
    return NextResponse.json({ error: "Learning material not found." }, { status: 404 })
  }
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": contentTypes[extension],
      "Content-Length": String(file.byteLength),
      "Content-Disposition": "inline",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  })
}

function getWeekStart(kickoffAt: string | undefined, weekIndex: number) {
  if (!kickoffAt) return ""
  const date = new Date(kickoffAt)
  if (Number.isNaN(date.getTime())) return ""
  date.setUTCDate(date.getUTCDate() + weekIndex * 7)
  return date.toISOString()
}
