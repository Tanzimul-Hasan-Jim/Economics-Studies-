import test from "node:test"
import assert from "node:assert/strict"
import { getYoutubeSyncPlan } from "./youtube-sync-policy.ts"

const day = 24 * 60 * 60 * 1000
const now = new Date("2026-12-13T00:00:00.000Z")
const base = { lastSyncedAt: null, statsSyncedAt: null, videosSyncedAt: null, subscriberCount: null, videoCount: null, avatarUrl: null }

test("YouTube statistics become due monthly while public videos refresh weekly", () => {
  const recent = { ...base, lastSyncedAt: new Date(now.getTime() - 6 * day).toISOString(), statsSyncedAt: new Date(now.getTime() - 29 * day).toISOString(), videosSyncedAt: new Date(now.getTime() - 6 * day).toISOString() }
  assert.deepEqual(getYoutubeSyncPlan(recent, now), { statsDue: false, videosDue: false })
  const due = { ...recent, statsSyncedAt: new Date(now.getTime() - 30 * day).toISOString(), videosSyncedAt: new Date(now.getTime() - 7 * day).toISOString() }
  assert.deepEqual(getYoutubeSyncPlan(due, now), { statsDue: true, videosDue: true })
})

test("legacy channel metadata timestamps remain compatible without an immediate redundant sync", () => {
  const legacy = { ...base, lastSyncedAt: new Date(now.getTime() - day).toISOString(), subscriberCount: 19_000, videoCount: 260 }
  assert.deepEqual(getYoutubeSyncPlan(legacy, now), { statsDue: false, videosDue: false })
})

test("new channels synchronize both categories and manual sync can force both", () => {
  assert.deepEqual(getYoutubeSyncPlan(base, now), { statsDue: true, videosDue: true })
  const current = { ...base, lastSyncedAt: now.toISOString(), statsSyncedAt: now.toISOString(), videosSyncedAt: now.toISOString() }
  assert.deepEqual(getYoutubeSyncPlan(current, now, true), { statsDue: true, videosDue: true })
})
