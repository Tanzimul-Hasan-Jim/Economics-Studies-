import { readdir, readFile } from "node:fs/promises"
import path from "node:path"
import nextEnv from "@next/env"
import { Files } from "files-sdk"
import { neon } from "files-sdk/neon"

nextEnv.loadEnvConfig(process.cwd())

if (
  !process.env.AWS_ENDPOINT_URL_S3 ||
  !process.env.AWS_ACCESS_KEY_ID ||
  !process.env.AWS_SECRET_ACCESS_KEY
) {
  throw new Error("Missing AWS_ENDPOINT_URL_S3, AWS_ACCESS_KEY_ID, or AWS_SECRET_ACCESS_KEY.")
}

const files = new Files({ adapter: neon({ bucket: "assets" }) })
const dataDir = path.join(process.cwd(), "data")

const mimeTypes = {
  ".pdf": "application/pdf",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".txt": "text/plain",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}

const folders = ["site-images", "uploads", "payment-qr", "assignment-submissions"]
let uploadedCount = 0

for (const folder of folders) {
  const dirPath = path.join(dataDir, folder)
  let names
  try {
    names = await readdir(dirPath)
  } catch (error) {
    if (error?.code === "ENOENT") continue
    throw error
  }

  for (const name of names) {
    if (!/^[0-9a-f-]{36}\.[a-z0-9]+$/i.test(name)) continue
    const bytes = await readFile(path.join(dirPath, name))
    const ext = path.extname(name).toLowerCase()
    const storageKey = `${folder}/${name}`
    await files.upload(storageKey, bytes, {
      contentType: mimeTypes[ext] ?? "application/octet-stream",
    })
    uploadedCount += 1
    console.log(`Uploaded ${storageKey} (${bytes.byteLength} bytes)`)
  }
}

console.log(`Done. Uploaded ${uploadedCount} files to Neon Object Storage bucket "assets".`)
