import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import test from "node:test"

test("daily Vercel notification cron maps 18:00 UTC to midnight Asia/Dhaka", async () => {
  const config = JSON.parse(await readFile(new URL("../vercel.json", import.meta.url), "utf8"))
  assert.equal(config.crons.find((cron) => cron.path === "/api/cron/notifications")?.schedule, "0 18 * * *")
  assert.equal(config.crons.find((cron) => cron.path === "/api/cron/youtube-community")?.schedule, "0 20 * * *")
  const dhaka = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
  assert.equal(dhaka.format(new Date("2026-12-09T18:00:00Z")), "00:00")
  assert.equal(dhaka.format(new Date("2026-12-09T20:00:00Z")), "02:00")
})

test("serverless runtime relies on the authenticated cron route instead of an in-process timer", async () => {
  const instrumentation = await readFile(new URL("../instrumentation.ts", import.meta.url), "utf8")
  const cronHandler = await readFile(new URL("../app/api/cron/notifications/route.ts", import.meta.url), "utf8")
  assert.doesNotMatch(instrumentation, /setInterval|instrumentation-node/)
  assert.match(cronHandler, /dispatchDueCourseNotifications\(\)/)
  assert.match(cronHandler, /deleteExpiredLessonQuestions\(\)/)
})
