import assert from "node:assert/strict"
import test from "node:test"
import { googleDriveImageUrl, googleDriveImageUrlFromShareLink, googleDrivePreviewUrl, isGoogleDriveImageShareLink, parseGoogleDriveFileId, verifyPublicDriveFile } from "./google-drive.ts"

const id = "1AbCDefGhijkLmnoPqRstUvWxYz_123456"

test("accepts supported Google Drive sharing formats only", () => {
  assert.equal(parseGoogleDriveFileId(`https://drive.google.com/file/d/${id}/view?usp=sharing`), id)
  assert.equal(parseGoogleDriveFileId(`https://drive.google.com/open?id=${id}`), id)
  assert.equal(parseGoogleDriveFileId(`https://drive.google.com/uc?id=${id}`), id)
  assert.equal(parseGoogleDriveFileId(`https://drive.google.com.evil.test/file/d/${id}/view`), null)
  assert.equal(parseGoogleDriveFileId(`http://drive.google.com/file/d/${id}/view`), null)
  assert.equal(parseGoogleDriveFileId(`https://example.com/file/d/${id}/view`), null)
  assert.equal(parseGoogleDriveFileId(`https://user:pass@drive.google.com/file/d/${id}/view`), null)
})

test("builds Drive preview and image URLs from validated file ids", () => {
  assert.equal(googleDrivePreviewUrl(id), `https://drive.google.com/file/d/${id}/preview`)
  assert.equal(googleDriveImageUrl(id), `https://drive.google.com/thumbnail?id=${id}&sz=w1280`)
})

test("accepts optional image stimulus links only from supported HTTPS Drive shares", () => {
  const link = `https://drive.google.com/file/d/${id}/view?usp=sharing`
  assert.equal(isGoogleDriveImageShareLink(link), true)
  assert.equal(googleDriveImageUrlFromShareLink(link), googleDriveImageUrl(id))
  assert.equal(isGoogleDriveImageShareLink(""), false)
  assert.equal(isGoogleDriveImageShareLink(`http://drive.google.com/file/d/${id}/view`), false)
  assert.equal(isGoogleDriveImageShareLink(`https://example.com/file/d/${id}/view`), false)
  assert.equal(googleDriveImageUrlFromShareLink("broken-link"), null)
})

test("verifies public file type without reading or storing the full file", async () => {
  const originalFetch = globalThis.fetch
  try {
    globalThis.fetch = async (_input, init) => {
      assert.equal(new Headers(init?.headers).get("range"), "bytes=0-63")
      return new Response(new TextEncoder().encode("%PDF-1.7\n"), { status: 206, headers: { "content-type": "application/pdf" } })
    }
    assert.deepEqual(await verifyPublicDriveFile(id, "pdf"), { ok: true })
    assert.deepEqual(await verifyPublicDriveFile(id, "image"), { ok: false, reason: "wrong_type" })
  } finally {
    globalThis.fetch = originalFetch
  }
})

test("does not follow a Google redirect to an arbitrary host", async () => {
  const originalFetch = globalThis.fetch
  let calls = 0
  try {
    globalThis.fetch = async () => {
      calls += 1
      return new Response(null, { status: 302, headers: { location: "https://example.com/private-resource" } })
    }
    assert.deepEqual(await verifyPublicDriveFile(id, "pdf"), { ok: false, reason: "unavailable" })
    assert.equal(calls, 1)
  } finally {
    globalThis.fetch = originalFetch
  }
})
