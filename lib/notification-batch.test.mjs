import test from "node:test"
import assert from "node:assert/strict"
import { selectNotificationBatch } from "./notification-batch.ts"

test("notification batches are bounded and oldest events are processed first", () => {
  const events = [
    { id: "new", availableAt: "2026-12-08T10:00:00.000Z" },
    { id: "old", availableAt: "2026-12-08T08:00:00.000Z" },
    { id: "mid", availableAt: "2026-12-08T09:00:00.000Z" },
  ]
  const { batch, remaining } = selectNotificationBatch(events, 2)
  assert.deepEqual(batch.map((event) => event.id), ["old", "mid"])
  assert.equal(remaining, 1)
  assert.equal(events[0].id, "new", "selection must not mutate the source array")
})

test("invalid notification batch limits safely select no events", () => {
  assert.deepEqual(selectNotificationBatch([{ availableAt: "2026-12-08T08:00:00.000Z" }], -1), { batch: [], remaining: 1 })
  assert.deepEqual(selectNotificationBatch([{ availableAt: "2026-12-08T08:00:00.000Z" }], 1.2), { batch: [], remaining: 1 })
})
