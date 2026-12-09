import { z } from "zod"
import { hasSupportedVideoSignature } from "./media-validation.ts"

export const MAX_VIDEO_UPLOAD_SIZE = 50 * 1024 * 1024
const videoTypes = {
  "video/mp4": ".mp4",
  "video/webm": ".webm",
} as const

const intentSchema = z.object({
  name: z.string().trim().min(1).max(255),
  type: z.enum(["video/mp4", "video/webm"]),
  size: z.number().int().min(12).max(MAX_VIDEO_UPLOAD_SIZE),
}).strict()

export function parseVideoUploadIntent(input: unknown) {
  const parsed = intentSchema.safeParse(input)
  if (!parsed.success) return null
  return { ...parsed.data, extension: videoTypes[parsed.data.type] }
}

export function isValidUploadedVideo(input: {
  sizeBytes: number
  expectedSizeBytes: number
  contentType: string
  expectedContentType: string
  prefix: Buffer
}) {
  return input.sizeBytes >= 12 &&
    input.sizeBytes <= MAX_VIDEO_UPLOAD_SIZE &&
    input.sizeBytes === input.expectedSizeBytes &&
    input.contentType === input.expectedContentType &&
    hasSupportedVideoSignature(input.prefix, input.expectedContentType)
}
