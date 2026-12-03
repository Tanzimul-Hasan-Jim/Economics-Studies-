import { NextResponse } from "next/server"
import { z } from "zod"

import { getCurrentUser } from "@/lib/auth"
import { evaluateSubmission, getAssignments, submitAssignment } from "@/lib/assignment-store"
import { triggerDueCourseNotifications } from "@/lib/course-notifications"
import { getUserEnrollments } from "@/lib/learning"
import { isSubmittedLate } from "@/lib/grading"
import { requestBodyTooLarge } from "@/lib/request-guards"

export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to submit your work." }, { status: 401 })
  if (user.role !== "STUDENT") return NextResponse.json({ error: "Student access required." }, { status: 403 })
  if (requestBodyTooLarge(request, 50 * 1024 * 1024 + 256 * 1024)) return NextResponse.json({ error: "Assignment file is larger than the 50 MB limit." }, { status: 413 })
  let formData: FormData
  try {
    formData = await request.formData()
  } catch {
    return NextResponse.json({ error: "Upload the assignment as a PDF file." }, { status: 400 })
  }
  const parsed = z.object({ assignmentId: z.string().min(1) }).safeParse({ assignmentId: formData.get("assignmentId") })
  if (!parsed.success) return NextResponse.json({ error: "Choose an assignment before uploading your PDF." }, { status: 400 })
  const file = formData.get("file")
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose a PDF file to submit." }, { status: 400 })
  if (!file.name.toLowerCase().endsWith(".pdf") || !["", "application/pdf", "application/octet-stream"].includes(file.type)) {
    return NextResponse.json({ error: "Assignment submissions must be PDF files." }, { status: 400 })
  }
  const data = await getAssignments()
  const assignment = data.assignments.find((item) => item.id === parsed.data.assignmentId)
  if (!assignment) return NextResponse.json({ error: "Assignment not found." }, { status: 404 })
  if (!(await getUserEnrollments(user.id)).some((item) => item.courseId === assignment.courseId)) {
    return NextResponse.json({ error: "Enroll in this course before submitting its assignment." }, { status: 403 })
  }
  if (data.submissions.some((item) => item.assignmentId === assignment.id && item.studentId === user.id)) {
    return NextResponse.json({ error: "You have already submitted this assignment." }, { status: 409 })
  }
  const maxBytes = assignment.maxFileSizeMb * 1024 * 1024
  if (file.size === 0 || file.size > maxBytes) {
    return NextResponse.json({ error: `Choose a PDF between 1 byte and ${assignment.maxFileSizeMb} MB.` }, { status: 400 })
  }
  const bytes = Buffer.from(await file.arrayBuffer())
  if (bytes.subarray(0, 5).toString("ascii") !== "%PDF-") {
    return NextResponse.json({ error: "The uploaded file is not a valid PDF." }, { status: 400 })
  }
  const result = await submitAssignment(assignment.id, user.id, {
    fileName: file.name.slice(0, 255),
    fileSize: file.size,
    bytes,
  })
  if ("error" in result) {
    if (result.error === "duplicate") return NextResponse.json({ error: "You have already submitted this assignment." }, { status: 409 })
    if (result.error === "file_too_large") return NextResponse.json({ error: `Choose a PDF no larger than ${result.maxFileSizeMb} MB.` }, { status: 400 })
    return NextResponse.json({ error: "Assignment not found." }, { status: 404 })
  }
  await triggerDueCourseNotifications(assignment.courseId)
  return NextResponse.json({ success: true, submissionId: result.submission.id }, { status: 201 })
}

export async function PUT(request: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 })
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  const parsed = z.object({
    submissionId: z.string().min(1),
    marks: z.number().finite().min(0),
    feedback: z.string().trim().max(5000),
  }).safeParse(await request.json())
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid evaluation." }, { status: 400 })
  const data = await getAssignments()
  const submission = data.submissions.find((item) => item.id === parsed.data.submissionId)
  const assignment = submission && data.assignments.find((item) => item.id === submission.assignmentId)
  if (!submission || !assignment) return NextResponse.json({ error: "Submission not found." }, { status: 404 })
  if (parsed.data.marks > assignment.maxMarks) return NextResponse.json({ error: `Marks cannot exceed ${assignment.maxMarks}.` }, { status: 400 })
  const isLate = submission.isLate ?? isSubmittedLate(submission.submittedAt, assignment.dueDate)
  const latePenaltyPercent = submission.latePenaltyPercent ?? assignment.latePenaltyPercent
  const evaluated = await evaluateSubmission(submission.id, parsed.data.marks, parsed.data.feedback, { isLate, latePenaltyPercent })
  if (!evaluated) return NextResponse.json({ error: "Submission could not be evaluated." }, { status: 409 })
  await triggerDueCourseNotifications(assignment.courseId)
  return NextResponse.json(evaluated)
}
