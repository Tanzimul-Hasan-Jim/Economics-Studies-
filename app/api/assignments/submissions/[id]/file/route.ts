import { NextResponse } from "next/server"

import { getCurrentUser } from "@/lib/auth"
import { getAssignments } from "@/lib/assignment-store"
import { getCourses } from "@/lib/course-store"
import { readStoredObject } from "@/lib/object-storage"
import { googleDrivePreviewUrl, parseGoogleDriveFileId } from "@/lib/google-drive"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to view this submission." }, { status: 401 })
  const { id } = await params
  const [data, courses] = await Promise.all([
    getAssignments(),
    user.role === "ADMIN" ? getCourses() : Promise.resolve([]),
  ])
  const { submissions } = data
  const submission = submissions.find((item) => item.id === id && item.fileKey)
  if (!submission?.fileKey) {
    return NextResponse.json({ error: "Submission PDF not found." }, { status: 404 })
  }
  if (user.role !== "ADMIN" && (user.role !== "STUDENT" || submission.studentId !== user.id)) {
    return NextResponse.json({ error: "You cannot view this submission." }, { status: 403 })
  }
  if (user.role === "ADMIN") {
    const assignment = data.assignments.find((item) => item.id === submission.assignmentId)
    const canManage = assignment && courses.some((course) =>
      course.id === assignment.courseId && (!course.ownerId || course.ownerId === user.id),
    )
    if (!canManage) return NextResponse.json({ error: "Submission PDF not found." }, { status: 404 })
  }

  if (submission.fileKey.startsWith("drive:")) {
    const fileId = parseGoogleDriveFileId(`https://drive.google.com/file/d/${submission.fileKey.slice("drive:".length)}/view`)
    if (!fileId) return NextResponse.json({ error: "Submission PDF not found." }, { status: 404 })
    return NextResponse.redirect(googleDrivePreviewUrl(fileId), 302)
  }
  if (!/^[0-9a-f-]{36}$/i.test(submission.fileKey)) return NextResponse.json({ error: "Submission PDF not found." }, { status: 404 })

  const bytes = await readStoredObject(`assignment-submissions/${submission.fileKey}.pdf`)
  if (!bytes) {
    return NextResponse.json({ error: "Submission PDF not found." }, { status: 404 })
  }
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(bytes.byteLength),
      "Content-Disposition": "inline; filename=\"assignment.pdf\"",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  })
}
