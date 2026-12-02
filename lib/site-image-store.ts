import crypto from "crypto"
import fs from "fs/promises"
import path from "path"
import { registerStoredAsset, removeStoredAsset } from "@/lib/stored-assets"

const imageTypes = new Map([
  ["image/jpeg", { extension: ".jpg", signature: (bytes: Buffer) => bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff }],
  ["image/png", { extension: ".png", signature: (bytes: Buffer) => bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) }],
  ["image/webp", { extension: ".webp", signature: (bytes: Buffer) => bytes.length >= 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP" }],
])
const imageDirectory = path.join(process.cwd(), "data", "site-images")
const maxFileSize = 5 * 1024 * 1024

export class SiteImageValidationError extends Error {}

export async function saveSiteImage(file: File) {
  const type = imageTypes.get(file.type)
  if (!type) throw new SiteImageValidationError("Upload a JPG, PNG, or WebP image.")
  if (file.size < 1 || file.size > maxFileSize) throw new SiteImageValidationError("Images must be between 1 byte and 5 MB.")
  const bytes = Buffer.from(await file.arrayBuffer())
  if (!type.signature(bytes)) throw new SiteImageValidationError("The selected file does not contain a valid image.")
  const filename = `${crypto.randomUUID()}${type.extension}`
  await fs.mkdir(imageDirectory, { recursive: true })
  await fs.writeFile(path.join(imageDirectory, filename), bytes, { flag: "wx" })
  try {
    await registerStoredAsset({ storageKey: `site-images/${filename}`, originalName: file.name, mimeType: file.type, sizeBytes: file.size, purpose: "site-image" })
  } catch (error) {
    await fs.rm(path.join(imageDirectory, filename), { force: true })
    throw error
  }
  return { url: `/api/site-images/${filename}`, filename }
}

export async function deleteSiteImage(filename: string) {
  if (!/^[0-9a-f-]{36}\.(?:jpg|png|webp)$/i.test(filename)) return
  await fs.rm(path.join(imageDirectory, filename), { force: true })
  await removeStoredAsset(`site-images/${filename}`)
}

export function siteImageFilename(url: string) {
  const match = /^\/api\/site-images\/([0-9a-f-]{36}\.(?:jpg|png|webp))$/i.exec(url)
  return match?.[1]
}
