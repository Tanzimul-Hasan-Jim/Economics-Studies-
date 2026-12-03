import fs from "fs/promises"
import path from "path"
import crypto from "crypto"
import { applyLatePenalty, isSubmittedLate } from "@/lib/grading"
import { prisma } from "@/lib/prisma"
import { registerStoredAsset, removeStoredAsset } from "@/lib/stored-assets"

export type Assignment = {
  id: string
  title: string
  description: string
  courseId: string
  dueDate: string
  maxMarks: number
  latePenaltyPercent: number
  maxFileSizeMb: number
  createdAt: string
  updatedAt?: string
}

export type Submission = {
  id: string
  assignmentId: string
  studentId: string
  answer?: string
  fileKey?: string
  fileName?: string
  fileSize?: number
  submittedAt: string
  marks: number | null
  rawMarks?: number | null
  isLate?: boolean
  latePenaltyPercent?: number
  feedback: string
  evaluatedAt: string | null
}

const assignmentDate = (value: Date) => value.toISOString()
const toAssignment = (item: any): Assignment => ({ ...item, dueDate: assignmentDate(item.dueDate), createdAt: assignmentDate(item.createdAt), updatedAt: item.updatedAt ? assignmentDate(item.updatedAt) : undefined })
const toSubmission = (item: any): Submission => ({ ...item, submittedAt: assignmentDate(item.submittedAt), evaluatedAt: item.evaluatedAt ? assignmentDate(item.evaluatedAt) : null })

export async function getAssignments() {
  const [assignments, submissions] = await Promise.all([prisma.assignment.findMany({ orderBy: { createdAt: "desc" } }), prisma.assignmentSubmission.findMany()])
  return { assignments: assignments.map(toAssignment), submissions: submissions.map(toSubmission) }
}

export async function getCourseAssignments(
  courseId: string,
): Promise<Array<{ id: string; title: string; dueDate: string }>> {
  const rows = await prisma.assignment.findMany({ where: { courseId }, select: { id: true, title: true, dueDate: true }, orderBy: { dueDate: "asc" } })
  return rows.map((row: { id: string; title: string; dueDate: Date }) => ({ ...row, dueDate: row.dueDate.toISOString() }))
}

export async function saveAssignment(input: Omit<Assignment, "id" | "createdAt">) {
  const item = await prisma.assignment.create({ data: { ...input, dueDate: new Date(input.dueDate) } })
  return toAssignment(item)
}

export async function updateAssignment(id: string, input: Omit<Assignment, "id" | "createdAt">) {
  const result = await prisma.assignment.updateMany({ where: { id }, data: { ...input, dueDate: new Date(input.dueDate) } })
  if (!result.count) return null
  return toAssignment(await prisma.assignment.findUniqueOrThrow({ where: { id } }))
}

export async function deleteAssignment(id: string) {
  const removed = await prisma.assignmentSubmission.findMany({ where: { assignmentId: id } })
  await prisma.assignment.deleteMany({ where: { id } })
  await removeSubmissionFiles(removed.map(toSubmission))
}

export async function submitAssignment(
  assignmentId: string,
  studentId: string,
  pdf: { fileName: string; fileSize: number; bytes: Buffer },
): Promise<{ submission: Submission } | { error: "not_found" | "duplicate" | "file_too_large"; maxFileSizeMb?: number }> {
  const assignment = await prisma.assignment.findUnique({ where: { id: assignmentId } })
  if (!assignment) return { error: "not_found" }
  if (await prisma.assignmentSubmission.findUnique({ where: { assignmentId_studentId: { assignmentId, studentId } } })) return { error: "duplicate" }
  if (pdf.fileSize > assignment.maxFileSizeMb * 1024 * 1024) return { error: "file_too_large", maxFileSizeMb: assignment.maxFileSizeMb }
    const submittedAt = new Date().toISOString()
    const isLate = isSubmittedLate(submittedAt, assignment.dueDate.toISOString())
    const fileKey = crypto.randomUUID()
    const uploadDirectory = path.join(process.cwd(), "data", "assignment-submissions")
    const filePath = path.join(uploadDirectory, `${fileKey}.pdf`)
    await fs.mkdir(uploadDirectory, { recursive: true })
    await fs.writeFile(filePath, pdf.bytes, { flag: "wx" })
    try {
      await registerStoredAsset({ storageKey: `assignment-submissions/${fileKey}.pdf`, originalName: pdf.fileName, mimeType: "application/pdf", sizeBytes: pdf.fileSize, purpose: "assignment-submission" })
      const submission = await prisma.assignmentSubmission.create({ data: {
        assignmentId, studentId, fileKey, fileName: pdf.fileName, fileSize: pdf.fileSize,
        submittedAt: new Date(submittedAt), marks: null, feedback: "", isLate, latePenaltyPercent: assignment.latePenaltyPercent,
      } })
      return { submission: toSubmission(submission) }
    } catch (error) {
      await fs.rm(filePath, { force: true })
      await removeStoredAsset(`assignment-submissions/${fileKey}.pdf`)
      if ((error as { code?: string }).code === "P2002") return { error: "duplicate" }
      throw error
    }
}

export async function evaluateSubmission(
  id: string,
  rawMarks: number,
  feedback: string,
  grading: { isLate: boolean; latePenaltyPercent: number },
) {
  const result = await prisma.assignmentSubmission.updateMany({ where: { id }, data: {
    isLate: grading.isLate, latePenaltyPercent: grading.latePenaltyPercent, rawMarks,
    marks: applyLatePenalty(rawMarks, grading.isLate ? grading.latePenaltyPercent : 0), feedback, evaluatedAt: new Date(),
  } })
  if (!result.count) return null
  return toSubmission(await prisma.assignmentSubmission.findUniqueOrThrow({ where: { id } }))
}

export async function deleteStudentSubmissions(studentId: string) {
  const removedSubmissions = await prisma.assignmentSubmission.findMany({ where: { studentId } })
  await prisma.assignmentSubmission.deleteMany({ where: { studentId } })
  await removeSubmissionFiles(removedSubmissions.map(toSubmission))
}

async function removeSubmissionFiles(submissions: Submission[]) {
  const uploadDirectory = path.join(process.cwd(), "data", "assignment-submissions")
  await Promise.all(submissions.flatMap((submission) =>
    submission.fileKey && /^[0-9a-f-]{36}$/i.test(submission.fileKey)
      ? [(async () => {
        const storageKey = `assignment-submissions/${submission.fileKey}.pdf`
        await fs.rm(path.join(uploadDirectory, `${submission.fileKey}.pdf`), { force: true })
        await removeStoredAsset(storageKey)
      })()]
      : [],
  ))
}
