import test from "node:test"
import assert from "node:assert/strict"
import { assertLoopbackDatabaseUrls, sanitizeDevelopmentEnvironment } from "./safe-dev-env.mjs"

test("safe dev startup clears credentials and deployment flags", () => {
  const env = sanitizeDevelopmentEnvironment({
    APP_ENV: "production",
    VERCEL_ENV: "production",
    SMTP_HOST: "smtp.example.com",
    GEMINI_API_KEY: "secret",
    AWS_SECRET_ACCESS_KEY: "secret",
    SSLCOMMERZ_STORE_PASSWORD: "secret",
    DATABASE_URL: "postgresql://127.0.0.1:5432/economics_studies",
  })
  assert.equal(env.APP_ENV, "development")
  assert.equal(env.VERCEL_ENV, undefined)
  assert.equal(env.SMTP_HOST, undefined)
  assert.equal(env.GEMINI_API_KEY, undefined)
  assert.equal(env.AWS_SECRET_ACCESS_KEY, undefined)
  assert.equal(env.SSLCOMMERZ_STORE_PASSWORD, undefined)
  assert.equal(env.SITE_URL, "http://127.0.0.1:3000")
})

test("safe dev startup requires local URLs for both app and migration DBs", () => {
  assert.doesNotThrow(() => assertLoopbackDatabaseUrls({ DATABASE_URL: "postgresql://localhost:5432/economics_studies" }))
  assert.throws(() => assertLoopbackDatabaseUrls({ DATABASE_URL: "postgresql://db.example.com/app" }), /non-local DATABASE_URL/)
  assert.throws(() => assertLoopbackDatabaseUrls({ DATABASE_URL: "postgresql://localhost/app", DATABASE_URL_UNPOOLED: "postgresql://prod.example.com/app" }), /non-local DATABASE_URL_UNPOOLED/)
})
