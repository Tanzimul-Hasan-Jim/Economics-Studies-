export type RasterImageMime = "image/jpeg" | "image/png" | "image/webp"

const imageExtensions: Record<RasterImageMime, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
}

export type RasterImageValidation =
  | { ok: true; extension: string; width: number; height: number }
  | { ok: false; reason: "unsupported_type" | "invalid_signature" | "invalid_dimensions" | "dimensions_too_large" }

function pngDimensions(bytes: Buffer) {
  if (bytes.length < 24 || !bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) || bytes.toString("ascii", 12, 16) !== "IHDR") return null
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) }
}

function jpegDimensions(bytes: Buffer) {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null
  let offset = 2
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) return null
    while (offset < bytes.length && bytes[offset] === 0xff) offset++
    const marker = bytes[offset++]
    if (marker === 0xd9 || marker === 0xda) break
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue
    if (offset + 2 > bytes.length) return null
    const length = bytes.readUInt16BE(offset)
    if (length < 2 || offset + length > bytes.length) return null
    const isStartOfFrame = [0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)
    if (isStartOfFrame) {
      if (length < 8) return null
      return { height: bytes.readUInt16BE(offset + 3), width: bytes.readUInt16BE(offset + 5) }
    }
    offset += length
  }
  return null
}

function webpDimensions(bytes: Buffer) {
  if (bytes.length < 25 || bytes.toString("ascii", 0, 4) !== "RIFF" || bytes.toString("ascii", 8, 12) !== "WEBP") return null
  const chunk = bytes.toString("ascii", 12, 16)
  if (chunk === "VP8X" && bytes.length >= 30) {
    return { width: 1 + bytes.readUIntLE(24, 3), height: 1 + bytes.readUIntLE(27, 3) }
  }
  if (chunk === "VP8 " && bytes.length >= 30 && bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) {
    return { width: bytes.readUInt16LE(26) & 0x3fff, height: bytes.readUInt16LE(28) & 0x3fff }
  }
  if (chunk === "VP8L" && bytes[20] === 0x2f) {
    const b1 = bytes[21], b2 = bytes[22], b3 = bytes[23], b4 = bytes[24]
    return { width: 1 + (((b2 & 0x3f) << 8) | b1), height: 1 + (((b4 & 0x0f) << 10) | (b3 << 2) | ((b2 & 0xc0) >> 6)) }
  }
  return null
}

/** Validate MIME, file signature, and bounded raster dimensions without decoding pixel data. */
export function validateRasterImage(bytes: Buffer, mimeType: string, maxPixels = 20_000_000): RasterImageValidation {
  if (!Object.hasOwn(imageExtensions, mimeType)) return { ok: false, reason: "unsupported_type" }
  const type = mimeType as RasterImageMime
  const dimensions = type === "image/png" ? pngDimensions(bytes) : type === "image/jpeg" ? jpegDimensions(bytes) : webpDimensions(bytes)
  if (!dimensions) return { ok: false, reason: "invalid_signature" }
  const { width, height } = dimensions
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1) return { ok: false, reason: "invalid_dimensions" }
  if (width > 16_384 || height > 16_384 || width * height > maxPixels) return { ok: false, reason: "dimensions_too_large" }
  return { ok: true, extension: imageExtensions[type], width, height }
}

export function hasSupportedVideoSignature(bytes: Buffer, mimeType: string) {
  if (mimeType === "video/mp4") return bytes.length >= 12 && bytes.toString("ascii", 4, 8) === "ftyp"
  if (mimeType === "video/webm") return bytes.length >= 4 && bytes.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))
  return false
}

export const MAX_SITE_IMAGE_BYTES = 5 * 1024 * 1024
