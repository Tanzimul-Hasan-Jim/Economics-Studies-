import assert from "node:assert/strict"
import test from "node:test"
import { hasSupportedVideoSignature, validateRasterImage } from "./media-validation.ts"

function png(width, height) {
  const bytes = Buffer.alloc(24)
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(bytes)
  bytes.write("IHDR", 12, "ascii")
  bytes.writeUInt32BE(width, 16)
  bytes.writeUInt32BE(height, 20)
  return bytes
}

function jpeg(width, height) {
  const bytes = Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x08, 0x08, 0x00, 0x01, 0x00, 0x01, 0x03])
  bytes.writeUInt16BE(height, 7)
  bytes.writeUInt16BE(width, 9)
  return bytes
}

test("validates image signature and reads bounded PNG dimensions", () => {
  assert.deepEqual(validateRasterImage(png(100, 200), "image/png"), { ok: true, extension: ".png", width: 100, height: 200 })
  assert.deepEqual(validateRasterImage(png(5000, 5000), "image/png"), { ok: false, reason: "dimensions_too_large" })
})

test("validates JPEG frame dimensions and rejects mismatched or unsupported MIME", () => {
  assert.deepEqual(validateRasterImage(jpeg(640, 480), "image/jpeg"), { ok: true, extension: ".jpg", width: 640, height: 480 })
  assert.deepEqual(validateRasterImage(jpeg(640, 480), "image/png"), { ok: false, reason: "invalid_signature" })
  assert.deepEqual(validateRasterImage(Buffer.from("image"), "image/gif"), { ok: false, reason: "unsupported_type" })
})

test("checks supported MP4 and WebM signatures", () => {
  assert.equal(hasSupportedVideoSignature(Buffer.from([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]), "video/mp4"), true)
  assert.equal(hasSupportedVideoSignature(Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x93]), "video/webm"), true)
  assert.equal(hasSupportedVideoSignature(Buffer.from("not a video"), "video/mp4"), false)
})
