import { NextResponse } from "next/server"
import { z } from "zod"

import { getCurrentUser, readUsers } from "@/lib/auth"
import { getAssignments, saveAssignment, updateAssignment } from "@/lib/assignment-store"
import { triggerDueCourseNotifications } from "@/lib/course-notifications"
import { getUserEnrollments } from "@/lib/learning"
import { getCourses } from "@/lib/course-store"
import { getDeadlineTimestamp } from "@/lib/grading"

export const dynamic = "force-dynamic"

export async function GET() {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 })
  const [data, courses] = await Promise.all([getAssignments(), getCourses()])
  if (user.role === "ADMIN") {
    const manageableCourses = courses.filter((course) => course.ownerId === user.id)
    const manageableCourseIds = new Set(manageableCourses.map((course) => course.id))
    const manageableAssignments = data.assignments.filter((item) => manageableCourseIds.has(item.courseId))
    const manageableAssignmentIds = new Set(manageableAssignments.map((item) => item.id))
    const users = await readUsers()
    const names = new Map(users.map((item) => [item.id, item.name]))
    return NextResponse.json({
      assignments: manageableAssignments.map((item) => ({ ...item, courseTitle: courses.find((course) => course.id === item.courseId)?.title ?? "Deleted course" })),
      submissions: data.submissions.filter((item) => manageableAssignmentIds.has(item.assignmentId)).map(({ fileKey, ...submission }) => ({
        ...submission,
        fileUrl: fileKey ? `/api/assignments/submissions/${submission.id}/file` : undefined,
        studentName: names.get(submission.studentId) ?? "Deleted student",
        assignmentTitle: data.assignments.find((item) => item.id === submission.assignmentId)?.title ?? "Deleted assignment",
      })),
    })
  }
  const enrollments = await getUserEnrollments(user.id)
  const enrolledIds = new Set(enrollments.map((item) => item.courseId))
  const assignments = data.assignments.filter((item) => enrolledIds.has(item.courseId))
  return NextResponse.json({
    assignments: assignments.map((item) => ({
      id: item.id,
      title: item.title,
      description: item.description,
      courseId: item.courseId,
      dueDate: item.dueDate,
      maxMarks: item.maxMarks,
      latePenaltyPercent: item.latePenaltyPercent,
      maxFileSizeMb: item.maxFileSizeMb,
      courseTitle: courses.find((course) => course.id === item.courseId)?.title ?? "Course",
      submission: (() => {
        const submission = data.submissions.find((entry) => entry.assignmentId === item.id && entry.studentId === user.id)
        if (!submission) return null
        return {
          id: submission.id,
          fileName: submission.fileName,
          fileSize: submission.fileSize,
          fileUrl: submission.fileKey ? `/api/assignments/submissions/${submission.id}/file` : undefined,
          submittedAt: submission.submittedAt,
          marks: submission.marks,
          rawMarks: submission.rawMarks,
          isLate: submission.isLate,
          latePenaltyPercent: submission.latePenaltyPercent,
          feedback: submission.feedback,
          answer: submission.answer,
        }
      })(),
    })),
  })
}

export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 })
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  const parsed = z.object({
    title: z.string().trim().min(2).max(160),
    description: z.string().trim().min(5).max(5000),
    courseId: z.string().min(1),
    dueDate: z.string().trim().min(1).max(50).refine((value) => getDeadlineTimestamp(value) !== null, "Enter a valid Dhaka date and time."),
    maxMarks: z.number().finite().int().min(1).max(100000),
    latePenaltyPercent: z.number().finite().min(0).max(100).default(10),
    maxFileSizeMb: z.number().finite().int().min(1).max(50).default(10),
  }).safeParse(await request.json())
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid assignment.", issues: parsed.error.issues.map((issue) => ({ path: issue.path, message: issue.message })) }, { status: 400 })
  if (!(await getCourses()).some((course) => course.id === parsed.data.courseId && course.ownerId === user.id)) return NextResponse.json({ error: "Course not found." }, { status: 404 })
  const created = await saveAssignment(parsed.data)
  await triggerDueCourseNotifications(parsed.data.courseId)
  return NextResponse.json(created, { status: 201 })
}

export async function PUT(request: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 })
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  const parsed = z.object({
    id: z.string().min(1),
    title: z.string().trim().min(2).max(160),
    description: z.string().trim().min(5).max(5000),
    courseId: z.string().min(1),
    dueDate: z.string().trim().min(1).max(50).refine((value) => getDeadlineTimestamp(value) !== null, "Enter a valid Dhaka date and time."),
    maxMarks: z.number().finite().int().min(1).max(100000),
    latePenaltyPercent: z.number().finite().min(0).max(100).default(10),
    maxFileSizeMb: z.number().finite().int().min(1).max(50).default(10),
  }).safeParse(await request.json())
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid assignment.", issues: parsed.error.issues.map((issue) => ({ path: issue.path, message: issue.message })) }, { status: 400 })
  const [courses, assignments] = await Promise.all([getCourses(), getAssignments()])
  const existingAssignment = assignments.assignments.find((item) => item.id === parsed.data.id)
  const canManageCourse = (courseId: string) => courses.some((course) => course.id === courseId && course.ownerId === user.id)
  if (!existingAssignment || !canManageCourse(existingAssignment.courseId) || !canManageCourse(parsed.data.courseId)) return NextResponse.json({ error: "Course or assignment not found." }, { status: 404 })
  const { id, ...input } = parsed.data
  const assignment = await updateAssignment(id, input)
  if (!assignment) return NextResponse.json({ error: "Assignment not found." }, { status: 404 })
  await triggerDueCourseNotifications(parsed.data.courseId)
  return NextResponse.json(assignment)
}
