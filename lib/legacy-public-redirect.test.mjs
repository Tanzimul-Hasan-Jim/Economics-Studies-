import assert from "node:assert/strict"
import test from "node:test"
import { legacyPublicRedirect } from "./legacy-public-redirect.ts"

test("redirects only public GET/HEAD pages from the old production alias", () => {
  assert.equal(legacyPublicRedirect("economics-studies.vercel.app", "GET", "/courses", "?level=HSC"), "https://bdeconomics.com/courses?level=HSC")
  assert.equal(legacyPublicRedirect("economics-studies.vercel.app", "GET", "/"), "https://bdeconomics.com/courses")
  assert.equal(legacyPublicRedirect("economics-studies.vercel.app", "GET", "/home"), "https://bdeconomics.com/about")
  assert.equal(legacyPublicRedirect("ECONOMICS-STUDIES.VERCEL.APP", "HEAD", "/about"), "https://bdeconomics.com/about")
  assert.equal(legacyPublicRedirect("economics-studies.vercel.app", "POST", "/courses"), null)
  assert.equal(legacyPublicRedirect("economics-studies.vercel.app", "GET", "/api/payment/callback"), null)
  assert.equal(legacyPublicRedirect("preview-economics.vercel.app", "GET", "/courses"), null)
})
