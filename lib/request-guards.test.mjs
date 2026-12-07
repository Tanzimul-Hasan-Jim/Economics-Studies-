import assert from "node:assert/strict"
import test from "node:test"
import { readBoundedJson } from "./request-guards.ts"

function streamedJson(chunks, headers = {}) {
  const body = new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(new TextEncoder().encode(chunk))
      controller.close()
    },
  })
  return new Request("https://example.test/api", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body,
    duplex: "half",
  })
}

test("reads valid JSON at the exact byte limit", async () => {
  const result = await readBoundedJson(streamedJson(['{"x":', '"é"}']), 10)
  assert.deepEqual(result, { ok: true, value: { x: "é" } })
})

test("rejects a streamed body over the limit without Content-Length", async () => {
  const result = await readBoundedJson(streamedJson(['{"x":', '"123456"}']), 8)
  assert.deepEqual(result, { ok: false, reason: "too_large" })
})

test("rejects declared oversized bodies before reading", async () => {
  const result = await readBoundedJson(streamedJson(["{}"], { "content-length": "100" }), 10)
  assert.deepEqual(result, { ok: false, reason: "too_large" })
})

test("enforces the streamed limit when Content-Length understates the body", async () => {
  const result = await readBoundedJson(streamedJson(['{"x":"123456"}'], { "content-length": "1" }), 8)
  assert.deepEqual(result, { ok: false, reason: "too_large" })
})

test("rejects malformed JSON and non-JSON content types", async () => {
  assert.deepEqual(await readBoundedJson(streamedJson(["{" ]), 20), { ok: false, reason: "invalid_json" })
  assert.deepEqual(await readBoundedJson(new Request("https://example.test", { method: "POST", body: "{}" }), 20), { ok: false, reason: "invalid_content_type" })
})
