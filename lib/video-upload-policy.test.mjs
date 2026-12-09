import assert from "node:assert/strict"
import test from "node:test"
import { isValidUploadedVideo, MAX_VIDEO_UPLOAD_SIZE, parseVideoUploadIntent } from "./video-upload-policy.ts"

test("video upload intent accepts only bounded supported files and derives extensions", () => {
  assert.deepEqual(parseVideoUploadIntent({ name: "lecture.mp4", type: "video/mp4", size: 1024 }), {
    name: "lecture.mp4", type: "video/mp4", size: 1024, extension: ".mp4",
  })
  assert.equal(parseVideoUploadIntent({ name: "", type: "video/mp4", size: 1024 }), null)
  assert.equal(parseVideoUploadIntent({ name: "lesson.mov", type: "video/quicktime", size: 1024 }), null)
  assert.equal(parseVideoUploadIntent({ name: "lesson.mp4", type: "video/mp4", size: 11 }), null)
  assert.equal(parseVideoUploadIntent({ name: "lesson.mp4", type: "video/mp4", size: MAX_VIDEO_UPLOAD_SIZE + 1 }), null)
  assert.equal(parseVideoUploadIntent({ name: "lesson.mp4", type: "video/mp4", size: 1024, key: "uploads/attacker.mp4" }), null)
})

test("completion verifies exact object size, signed content type, and file signature", () => {
  const prefix = Buffer.from([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d])
  const valid = { sizeBytes: 1024, expectedSizeBytes: 1024, contentType: "video/mp4", expectedContentType: "video/mp4", prefix }
  assert.equal(isValidUploadedVideo(valid), true)
  assert.equal(isValidUploadedVideo({ ...valid, sizeBytes: MAX_VIDEO_UPLOAD_SIZE + 1, expectedSizeBytes: MAX_VIDEO_UPLOAD_SIZE + 1 }), false)
  assert.equal(isValidUploadedVideo({ ...valid, sizeBytes: 1023 }), false)
  assert.equal(isValidUploadedVideo({ ...valid, contentType: "application/octet-stream" }), false)
  assert.equal(isValidUploadedVideo({ ...valid, prefix: Buffer.from("not mp4") }), false)
})
