import test from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { buildIndexNowPayload, indexNowKey, submitIndexNowUrls } from "./indexnow.ts"

test("IndexNow payload deduplicates URLs and refuses off-site, insecure or malformed URLs", () => {
  const payload = buildIndexNowPayload([
    "/",
    "https://bdeconomics.com/courses/123",
    "https://bdeconomics.com/courses/123",
    "https://evil.test/",
    "http://bdeconomics.com/login",
    "not a URL",
  ])
  assert.deepEqual(payload.urlList, ["https://bdeconomics.com/", "https://bdeconomics.com/courses/123"])
  assert.equal(payload.host, "bdeconomics.com")
  assert.equal(payload.key, indexNowKey)
  assert.equal(buildIndexNowPayload(["https://evil.test/"]), null)
})

test("public IndexNow ownership key matches the submission key", async () => {
  assert.equal((await readFile(new URL(`../public/${indexNowKey}.txt`, import.meta.url), "utf8")).trim(), indexNowKey)
})

test("IndexNow submission sends only canonical-domain URLs and fails safely", async () => {
  let captured
  const success = await submitIndexNowUrls(["/about", "https://evil.test/"], async (url, init) => {
    captured = { url, init }
    return new Response(null, { status: 200 })
  })
  assert.equal(success, true)
  assert.equal(captured.url, "https://api.indexnow.org/indexnow")
  assert.deepEqual(JSON.parse(captured.init.body).urlList, ["https://bdeconomics.com/about"])
  assert.equal(await submitIndexNowUrls(["/"], async () => { throw new Error("network offline") }), false)
})
