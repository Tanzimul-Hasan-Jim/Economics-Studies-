import { NextResponse } from "next/server"

import { getCurrentUser } from "@/lib/auth"
import { getCourses, getPublicCourses } from "@/lib/course-store"
import { googleDriveImageUrl, parseGoogleDriveFileId } from "@/lib/google-drive"

export const dynamic = "force-dynamic"

export async function GET(request: Request, { params }: { params: Promise<{ fileId: string }> }) {
  const { fileId: requestedId } = await params
  const fileId = parseGoogleDriveFileId(`https://drive.google.com/file/d/${requestedId}/view`)
  if (!fileId) return NextResponse.json({ error: "Image not found." }, { status: 404 })
  const courseId = new URL(request.url).searchParams.get("courseId") ?? ""
  const user = await getCurrentUser()
  const [courses, publicCourses] = await Promise.all([getCourses(), getPublicCourses()])
  const referenced = courses.some((course) => course.id === courseId && (
    parseGoogleDriveFileId(course.image) === fileId || course.content?.some((module) =>
      module.lessons.some((lesson) => parseGoogleDriveFileId(lesson.thumbnail ?? "") === fileId || lesson.submodules?.some((submodule) => parseGoogleDriveFileId(submodule.thumbnail ?? "") === fileId)),
    )
  ))
  if (!referenced) return NextResponse.json({ error: "Image not found." }, { status: 404 })
  const isPublic = publicCourses.some((course) => course.id === courseId)
  if (!isPublic && user?.role !== "ADMIN") return NextResponse.json({ error: "This image is not available." }, { status: 403 })
  return NextResponse.redirect(googleDriveImageUrl(fileId), 302)
}
