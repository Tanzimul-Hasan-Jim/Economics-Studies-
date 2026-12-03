import path from "path"
import { NextResponse } from "next/server"

import { getCurrentUser } from "@/lib/auth"
import { getCourses, getPublicCourses } from "@/lib/course-store"
import { readStoredObject } from "@/lib/object-storage"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const imageTypes: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ filename: string }> },
) {
  const { filename } = await params
  if (path.basename(filename) !== filename || !/^[\da-f-]+\.(jpg|png|webp)$/i.test(filename)) {
    return NextResponse.json({ error: "Image not found." }, { status: 404 })
  }

  const imageUrl = `/api/course-images/${filename}`
  const user = await getCurrentUser()
  const [courses, publicCourses] = await Promise.all([getCourses(), getPublicCourses()])
  const referenced = courses.some((course) => course.image === imageUrl || course.content?.some((module) =>
    module.lessons.some((lesson) => lesson.thumbnail === imageUrl || lesson.submodules?.some((submodule) => submodule.thumbnail === imageUrl)),
  ))
  if (!referenced && user?.role !== "ADMIN") return NextResponse.json({ error: "Image not found." }, { status: 404 })

  const isPublic = publicCourses.some((course) => course.image === imageUrl || course.content?.some((module) =>
    module.lessons.some((lesson) => lesson.thumbnail === imageUrl || lesson.submodules?.some((submodule) => submodule.thumbnail === imageUrl)),
  ))
  if (!isPublic && user?.role !== "ADMIN") return NextResponse.json({ error: "This image is not available." }, { status: 403 })

  const bytes = await readStoredObject(`uploads/${filename}`)
  if (!bytes) return NextResponse.json({ error: "Image not found." }, { status: 404 })
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "Content-Type": imageTypes[path.extname(filename).toLowerCase()] ?? "application/octet-stream",
      "Cache-Control": isPublic ? "public, max-age=3600" : "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  })
}
