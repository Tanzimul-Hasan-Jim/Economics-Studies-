import test from "node:test"
import assert from "node:assert/strict"

const { publicSiteUrl } = await import("./public-site-url.ts")

test("canonical public site URL uses the custom production domain by default", () => {
  const previous = process.env.SITE_URL
  delete process.env.SITE_URL
  assert.equal(publicSiteUrl(), "https://bdeconomics.com")
  if (previous !== undefined) process.env.SITE_URL = previous
})

test("canonical public site URL normalizes the configured custom domain", () => {
  const previous = process.env.SITE_URL
  process.env.SITE_URL = "https://bdeconomics.com/path?query=ignored"
  assert.equal(publicSiteUrl(), "https://bdeconomics.com")
  if (previous === undefined) delete process.env.SITE_URL
  else process.env.SITE_URL = previous
})

test("canonical public site URL rejects insecure or non-canonical hosts", () => {
  const previous = process.env.SITE_URL
  process.env.SITE_URL = "http://example.test"
  assert.equal(publicSiteUrl(), "https://bdeconomics.com")
  if (previous === undefined) delete process.env.SITE_URL
  else process.env.SITE_URL = previous
})
