import { NextResponse } from "next/server"
import { z } from "zod"

import { getCurrentUser } from "@/lib/auth"
import { evaluateSubmission, getAssignments, submitAssignmentDriveLink } from "@/lib/assignment-store"
import { triggerDueCourseNotifications } from "@/lib/course-notifications"
import { getUserEnrollments } from "@/lib/learning"
import { isSubmittedLate } from "@/lib/grading"
import { parseGoogleDriveFileId, verifyPublicDriveFile } from "@/lib/google-drive"
import { getCourses } from "@/lib/course-store"
import { boundedJsonError, readBoundedJson } from "@/lib/request-guards"

export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to submit your work." }, { status: 401 })
  if (user.role !== "STUDENT") return NextResponse.json({ error: "Student access required." }, { status: 403 })
  const body = await readBoundedJson(request, 4 * 1024)
  if (!body.ok) {
    const error = boundedJsonError(body)
    return NextResponse.json({ error: error.message }, { status: error.status })
  }
  const parsed = z.object({ assignmentId: z.string().trim().min(1), link: z.string().trim().min(1).max(1000) }).safeParse(body.value)
  if (!parsed.success) return NextResponse.json({ error: "Choose an assignment and enter its Google Drive sharing link.", issues: parsed.error.issues.map((issue) => ({ path: issue.path, message: issue.message })) }, { status: 400 })
  const fileId = parseGoogleDriveFileId(parsed.data.link)
  if (!fileId) return NextResponse.json({ error: "Use a Google Drive file sharing link, such as https://drive.google.com/file/d/FILE_ID/view." }, { status: 400 })
  const data = await getAssignments()
  const assignment = data.assignments.find((item) => item.id === parsed.data.assignmentId)
  if (!assignment) return NextResponse.json({ error: "Assignment not found." }, { status: 404 })
  if (!(await getUserEnrollments(user.id)).some((item) => item.courseId === assignment.courseId)) {
    return NextResponse.json({ error: "Enroll in this course before submitting its assignment." }, { status: 403 })
  }
  if (data.submissions.some((item) => item.assignmentId === assignment.id && item.studentId === user.id)) {
    return NextResponse.json({ error: "You have already submitted this assignment." }, { status: 409 })
  }
  const verification = await verifyPublicDriveFile(fileId, "pdf")
  if (!verification.ok) return NextResponse.json({ error: verification.reason === "wrong_type" ? "That Google Drive file is not a PDF. Share a PDF file instead." : "The PDF link is inaccessible. In Google Drive, set General access to Anyone with the link and role to Viewer, then try again." }, { status: 400 })
  const result = await submitAssignmentDriveLink(assignment.id, user.id, fileId)
  if ("error" in result) {
    if (result.error === "duplicate") return NextResponse.json({ error: "You have already submitted this assignment." }, { status: 409 })
    return NextResponse.json({ error: "Assignment not found." }, { status: 404 })
  }
  await triggerDueCourseNotifications(assignment.courseId)
  return NextResponse.json({ success: true, submissionId: result.submission.id }, { status: 201 })
}

export async function PUT(request: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 })
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  const body = await readBoundedJson(request, 8 * 1024)
  if (!body.ok) {
    const error = boundedJsonError(body)
    return NextResponse.json({ error: error.message }, { status: error.status })
  }
  const parsed = z.object({
    submissionId: z.string().min(1),
    marks: z.number().finite().min(0),
    feedback: z.string().trim().max(5000),
  }).safeParse(body.value)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid evaluation.", issues: parsed.error.issues.map((issue) => ({ path: issue.path, message: issue.message })) }, { status: 400 })
  const data = await getAssignments()
  const submission = data.submissions.find((item) => item.id === parsed.data.submissionId)
  const assignment = submission && data.assignments.find((item) => item.id === submission.assignmentId)
  if (!submission || !assignment) return NextResponse.json({ error: "Submission not found." }, { status: 404 })
  if (!(await getCourses()).some((course) => course.id === assignment.courseId && course.ownerId === user.id)) return NextResponse.json({ error: "Submission not found." }, { status: 404 })
  if (parsed.data.marks > assignment.maxMarks) return NextResponse.json({ error: `Marks cannot exceed ${assignment.maxMarks}.` }, { status: 400 })
  const isLate = submission.isLate ?? isSubmittedLate(submission.submittedAt, assignment.dueDate)
  const latePenaltyPercent = submission.latePenaltyPercent ?? assignment.latePenaltyPercent
  const evaluated = await evaluateSubmission(submission.id, parsed.data.marks, parsed.data.feedback, { isLate, latePenaltyPercent })
  if (!evaluated) return NextResponse.json({ error: "Submission could not be evaluated." }, { status: 409 })
  await triggerDueCourseNotifications(assignment.courseId)
  return NextResponse.json(evaluated)
}
