import fs from "fs/promises"
import path from "path"
import { NextResponse } from "next/server"

import { getCurrentUser } from "@/lib/auth"
import { getAssignments } from "@/lib/assignment-store"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to view this submission." }, { status: 401 })
  const { id } = await params
  const { submissions } = await getAssignments()
  const submission = submissions.find((item) => item.id === id && item.fileKey)
  if (!submission?.fileKey || !/^[0-9a-f-]{36}$/i.test(submission.fileKey)) {
    return NextResponse.json({ error: "Submission PDF not found." }, { status: 404 })
  }
  if (user.role !== "ADMIN" && (user.role !== "STUDENT" || submission.studentId !== user.id)) {
    return NextResponse.json({ error: "You cannot view this submission." }, { status: 403 })
  }

  let bytes: Buffer
  try {
    bytes = await fs.readFile(path.join(process.cwd(), "data", "assignment-submissions", `${submission.fileKey}.pdf`))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return NextResponse.json({ error: "Submission PDF not found." }, { status: 404 })
    }
    throw error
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
