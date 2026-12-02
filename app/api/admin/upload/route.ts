import crypto from "crypto"
import fs from "fs/promises"
import path from "path"
import { NextResponse } from "next/server"

import { getCurrentUser } from "@/lib/auth"
import { requestBodyTooLarge } from "@/lib/request-guards"
import { registerStoredAsset, removeStoredAsset } from "@/lib/stored-assets"
import { prisma } from "@/lib/prisma"

export const runtime = "nodejs"

const allowedTypes = new Map([
  ["application/pdf", ".pdf"],
  ["video/mp4", ".mp4"],
  ["video/webm", ".webm"],
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
  ["text/plain", ".txt"],
  ["application/msword", ".doc"],
  ["application/vnd.openxmlformats-officedocument.wordprocessingml.document", ".docx"],
])
const maxFileSize = 50 * 1024 * 1024

function hasPdfSignature(data: Buffer) {
  return data.subarray(0, 1024).includes(Buffer.from("%PDF-"))
}

export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to upload learning materials." }, { status: 401 })
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  if (requestBodyTooLarge(request, maxFileSize + 256 * 1024)) return NextResponse.json({ error: "Upload is larger than the 50 MB limit." }, { status: 413 })

  const formData = await request.formData()
  const file = formData.get("file")
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose a file to upload." }, { status: 400 })
  if (file.size === 0 || file.size > maxFileSize) return NextResponse.json({ error: "Files must be between 1 byte and 50 MB." }, { status: 400 })
  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name)
  const extension = isPdf ? ".pdf" : allowedTypes.get(file.type)
  if (!extension) return NextResponse.json({ error: "Upload a PDF, video, image, text, or Word document." }, { status: 400 })
  const data = Buffer.from(await file.arrayBuffer())
  if (isPdf && !hasPdfSignature(data)) return NextResponse.json({ error: "The selected file is not a valid PDF." }, { status: 400 })
  const mimeType = isPdf ? "application/pdf" : file.type

  const filename = `${crypto.randomUUID()}${extension}`
  const uploadDirectory = path.join(process.cwd(), "data", "uploads")
  await fs.mkdir(uploadDirectory, { recursive: true })
  const filePath = path.join(uploadDirectory, filename)
  await fs.writeFile(filePath, data, { flag: "wx" })
  try {
    await registerStoredAsset({ storageKey: `uploads/${filename}`, originalName: file.name, mimeType, sizeBytes: file.size, purpose: "course-material" })
  } catch (error) {
    await fs.rm(filePath, { force: true })
    throw error
  }
  return NextResponse.json({ name: file.name, url: `/api/materials/${filename}`, type: mimeType }, { status: 201 })
}

export async function DELETE(request: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to manage course notes." }, { status: 401 })
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  const filename = new URL(request.url).searchParams.get("filename") ?? ""
  if (!/^[0-9a-f-]{36}\.pdf$/i.test(filename)) return NextResponse.json({ error: "Choose a valid uploaded PDF note." }, { status: 400 })
  const storageKey = `uploads/${filename}`
  const asset = await prisma.storedAsset.findUnique({ where: { storageKey }, select: { purpose: true } })
  if (asset?.purpose !== "course-material") return NextResponse.json({ error: "This course PDF was not found." }, { status: 404 })
  await fs.rm(path.join(process.cwd(), "data", "uploads", filename), { force: true })
  await removeStoredAsset(storageKey)
  return NextResponse.json({ success: true })
}
