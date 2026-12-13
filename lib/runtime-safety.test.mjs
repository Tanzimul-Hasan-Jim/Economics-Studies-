import test from "node:test"
import assert from "node:assert/strict"
import { allowDemoContentFallback, assertSafeLocalDatabaseTarget, externalSideEffectsAllowed, getRuntimeMode, remoteObjectStorageAllowed, runExternalSideEffect } from "./runtime-safety.ts"

test("runtime mode prefers test and Vercel deployment context", () => {
  assert.equal(getRuntimeMode({ NODE_ENV: "test", VERCEL_ENV: "production" }), "test")
  assert.equal(getRuntimeMode({ NODE_ENV: "production", VERCEL_ENV: "preview" }), "preview")
  assert.equal(getRuntimeMode({ NODE_ENV: "production", VERCEL_ENV: "production" }), "production")
  assert.equal(getRuntimeMode({ NODE_ENV: "development", APP_ENV: "production" }), "development")
  assert.equal(getRuntimeMode({ NODE_ENV: "production", APP_ENV: "staging" }), "staging")
  assert.equal(getRuntimeMode({ NODE_ENV: "production" }), "unknown")
})

test("external integrations are production-only and disabled action is never called", async () => {
  for (const env of [{ NODE_ENV: "development" }, { NODE_ENV: "test" }, { VERCEL_ENV: "preview" }, {}]) {
    assert.equal(externalSideEffectsAllowed(env), false)
    let called = false
    const result = await runExternalSideEffect(async () => { called = true }, env)
    assert.deepEqual(result, { allowed: false })
    assert.equal(called, false)
  }
  assert.equal(externalSideEffectsAllowed({ VERCEL_ENV: "production" }), true)
  assert.equal(externalSideEffectsAllowed({ APP_ENV: "production" }), true)
  assert.equal(remoteObjectStorageAllowed({ NODE_ENV: "development" }, true), false)
  assert.equal(remoteObjectStorageAllowed({ VERCEL_ENV: "preview" }, true), false)
  assert.equal(remoteObjectStorageAllowed({ VERCEL_ENV: "production" }, true), true)
  assert.equal(remoteObjectStorageAllowed({ VERCEL_ENV: "production" }, false), false)
})

test("demo content fallback is limited to local development and tests", () => {
  assert.equal(allowDemoContentFallback({ NODE_ENV: "development" }), true)
  assert.equal(allowDemoContentFallback({ NODE_ENV: "test" }), true)
  assert.equal(allowDemoContentFallback({ NODE_ENV: "production", VERCEL_ENV: "preview" }), false)
  assert.equal(allowDemoContentFallback({ NODE_ENV: "production", VERCEL_ENV: "production" }), false)
  assert.equal(allowDemoContentFallback({ NODE_ENV: "production", APP_ENV: "staging" }), false)
  assert.equal(allowDemoContentFallback({ NODE_ENV: "production" }), false)
})

test("local and test database connections must target loopback", () => {
  assert.doesNotThrow(() => assertSafeLocalDatabaseTarget("postgresql://user:pass@localhost:5432/db", { NODE_ENV: "development" }))
  assert.doesNotThrow(() => assertSafeLocalDatabaseTarget("postgresql://127.0.0.1:5432/economics_studies_test", { APP_ENV: "test" }))
  assert.throws(() => assertSafeLocalDatabaseTarget("postgresql://127.0.0.1:5432/economics_studies", { APP_ENV: "test" }), /dedicated local PostgreSQL database/)
  assert.throws(() => assertSafeLocalDatabaseTarget("postgresql://db.example.com/db", { NODE_ENV: "development" }), /non-local host/)
  assert.throws(() => assertSafeLocalDatabaseTarget("postgresql://db.example.com/db", { NODE_ENV: "production" }), /non-local host/)
  assert.throws(() => assertSafeLocalDatabaseTarget(undefined, { NODE_ENV: "test" }), /DATABASE_URL is required/)
  assert.throws(() => assertSafeLocalDatabaseTarget("postgresql://preview.example.com/db", { VERCEL_ENV: "preview" }), /DATABASE_TARGET=preview/)
  assert.doesNotThrow(() => assertSafeLocalDatabaseTarget("postgresql://preview.example.com/db", { VERCEL_ENV: "preview", DATABASE_TARGET: "preview" }))
  assert.doesNotThrow(() => assertSafeLocalDatabaseTarget("postgresql://remote.example.com/db", { VERCEL_ENV: "production" }))
})
