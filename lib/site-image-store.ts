import crypto from "crypto"
import { deleteStoredObject, putStoredObject } from "@/lib/object-storage"
import { registerStoredAsset, removeStoredAsset } from "@/lib/stored-assets"
import { MAX_SITE_IMAGE_BYTES, validateRasterImage } from "@/lib/media-validation"

export class SiteImageValidationError extends Error {}

export async function saveSiteImage(file: File) {
  if (file.size < 1 || file.size > MAX_SITE_IMAGE_BYTES) throw new SiteImageValidationError("Images must be between 1 byte and 5 MB.")
  const bytes = Buffer.from(await file.arrayBuffer())
  const validation = validateRasterImage(bytes, file.type)
  if (!validation.ok) {
    const message = validation.reason === "unsupported_type" ? "Upload a JPG, PNG, or WebP image."
      : validation.reason === "dimensions_too_large" ? "Image dimensions must be 16,384 pixels or smaller and no more than 20 megapixels."
        : "The selected file does not contain a valid image with supported dimensions."
    throw new SiteImageValidationError(message)
  }
  const filename = `${crypto.randomUUID()}${validation.extension}`
  const storageKey = `site-images/${filename}`
  await putStoredObject(storageKey, bytes, file.type)
  try {
    await registerStoredAsset({ storageKey, originalName: file.name, mimeType: file.type, sizeBytes: file.size, purpose: "site-image" })
  } catch (error) {
    await deleteStoredObject(storageKey)
    throw error
  }
  return { url: `/api/site-images/${filename}`, filename }
}

export async function deleteSiteImage(filename: string) {
  if (!/^[0-9a-f-]{36}\.(?:jpg|png|webp)$/i.test(filename)) return
  const storageKey = `site-images/${filename}`
  await deleteStoredObject(storageKey)
  await removeStoredAsset(storageKey)
}

export function siteImageFilename(url: string) {
  const match = /^\/api\/site-images\/([0-9a-f-]{36}\.(?:jpg|png|webp))$/i.exec(url)
  return match?.[1]
}
