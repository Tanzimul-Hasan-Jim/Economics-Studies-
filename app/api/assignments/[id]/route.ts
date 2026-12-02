import { NextResponse } from "next/server"

import { getCurrentUser } from "@/lib/auth"
import { deleteAssignment } from "@/lib/assignment-store"
import { getAssignments } from "@/lib/assignment-store"

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 })
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  const { id } = await params
  if (!(await getAssignments()).assignments.some((item) => item.id === id)) return NextResponse.json({ error: "Assignment not found." }, { status: 404 })
  await deleteAssignment(id)
  return NextResponse.json({ success: true })
}
