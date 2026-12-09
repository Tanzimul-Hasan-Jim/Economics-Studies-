import { expect, test } from "@playwright/test"
import { mkdir } from "node:fs/promises"
import path from "node:path"

test("AI Tutor follows the persisted site language without mixed-language controls", async ({ page, context }) => {
  test.setTimeout(90_000)
  const screenshotDir = path.resolve("docs/screenshots/localization-after")
  await mkdir(screenshotDir, { recursive: true })
  await page.setViewportSize({ width: 1440, height: 1000 })
  await context.addCookies([{ name: "economics-language", value: "bn", url: "http://127.0.0.1:3000" }])
  await page.goto("/assistant", { waitUntil: "domcontentloaded" })
  await expect(page.locator("html")).toHaveAttribute("lang", "bn")
  await expect(page.getByRole("heading", { name: "\u09aa\u09a1\u09bc\u09be\u09b6\u09cb\u09a8\u09be\u09b0 \u0995\u09a5\u09cb\u09aa\u0995\u09a5\u09a8" })).toBeVisible()
  await expect(page.getByRole("status").first()).toContainText(/\u09b8\u09c1\u09ac\u09bf\u09a7\u09be\u099f\u09bf/, { timeout: 20_000 })
  await expect(page.locator("aside").last().getByRole("heading").nth(1)).toContainText(/\p{Script=Bengali}/u)
  const body = await page.locator("main").innerText()
  for (const untranslated of ["Study Chat", "A helpful study partner", "Privacy note", "Ask anything about your learning", "This feature is not enabled yet."]) {
    expect(body).not.toContain(untranslated)
  }
  await page.screenshot({ path: path.join(screenshotDir, "assistant-bn-desktop.png"), fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.screenshot({ path: path.join(screenshotDir, "assistant-bn-mobile.png"), fullPage: true })

  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.getByRole("button", { name: "EN", exact: true }).click()
  await expect(page.locator("html")).toHaveAttribute("lang", "en")
  await expect(page.getByRole("heading", { name: "Study Chat" })).toBeVisible()
  await page.reload({ waitUntil: "domcontentloaded" })
  await expect(page.locator("html")).toHaveAttribute("lang", "en")
  await expect(page.getByRole("heading", { name: "Study Chat" })).toBeVisible()
  await page.screenshot({ path: path.join(screenshotDir, "assistant-en-desktop.png"), fullPage: true })
})

test("AI Tutor sends the selected language for Banglish and English questions with mocked replies", async ({ page, context }) => {
  const sent: Array<{ language: string; prompt: string }> = []
  await page.route("**/api/assistant", async (route) => {
    if (route.request().method() === "GET") {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ available: true }) })
      return
    }
    const body = route.request().postDataJSON() as { language: string; messages: Array<{ content: string }> }
    sent.push({ language: body.language, prompt: body.messages.at(-1)?.content ?? "" })
    const answer = body.language === "bn" ? "\u098f\u099f\u09bf \u098f\u0995\u099f\u09bf \u09ac\u09be\u0982\u09b2\u09be \u09ae\u0995 \u0989\u09a4\u09cd\u09a4\u09b0\u0964" : "This is a mocked English answer."
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ answer }) })
  })

  for (const language of ["bn", "en"] as const) {
    await context.clearCookies()
    await context.addCookies([{ name: "economics-language", value: language, url: "http://127.0.0.1:3000" }])
    await page.goto("/assistant", { waitUntil: "domcontentloaded" })
    const prompt = language === "bn" ? "demand elasticity ta bujhao" : "Explain demand elasticity"
    await page.locator("#assistant-message").fill(prompt)
    await page.locator('form button[type="submit"]').click()
    await expect(page.getByText(language === "bn" ? "\u098f\u099f\u09bf \u098f\u0995\u099f\u09bf \u09ac\u09be\u0982\u09b2\u09be \u09ae\u0995 \u0989\u09a4\u09cd\u09a4\u09b0\u0964" : "This is a mocked English answer.", { exact: true })).toBeVisible()
  }
  expect(sent).toEqual([
    { language: "bn", prompt: "demand elasticity ta bujhao" },
    { language: "en", prompt: "Explain demand elasticity" },
  ])
})

test("course detail labels follow language and theme and fit mobile", async ({ page, context }) => {
  const screenshotDir = path.resolve("docs/screenshots/localization-after")
  await mkdir(screenshotDir, { recursive: true })
  for (const language of ["bn", "en"] as const) {
    for (const theme of ["light", "dark"] as const) {
      await context.clearCookies()
      await context.addCookies([{ name: "economics-language", value: language, url: "http://127.0.0.1:3000" }])
      await page.setViewportSize({ width: 1366, height: 900 })
      await page.goto("/courses/qa-course-ssc", { waitUntil: "domcontentloaded" })
      await page.evaluate((value) => localStorage.setItem("economics-studies-theme", value), theme)
      await page.reload({ waitUntil: "domcontentloaded" })
      await expect(page.locator("html")).toHaveAttribute("lang", language)
      await expect(page.locator("html")).toHaveClass(theme === "dark" ? /dark/ : /light/)
      await expect(page.getByRole("heading", { name: "QA SSC Economics" })).toBeVisible()
      if (language === "bn") {
        await expect(page.getByText("ব্যাচ শুরু", { exact: true }).first()).toBeVisible()
        await expect(page.getByText("লাইভ ক্লাস", { exact: true }).first()).toBeVisible()
        await expect(page.getByText("Live class", { exact: true })).toHaveCount(0)
      } else {
        await expect(page.getByText("Batch starts", { exact: true }).first()).toBeVisible()
        await expect(page.getByText("Live class", { exact: true }).first()).toBeVisible()
        await expect(page.getByText("ব্যাচ শুরু", { exact: true })).toHaveCount(0)
      }
      await page.screenshot({ path: path.join(screenshotDir, `course-detail-${language}-${theme}-desktop.png`), fullPage: true })
      await page.setViewportSize({ width: 390, height: 844 })
      await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 390)
      await page.screenshot({ path: path.join(screenshotDir, `course-detail-${language}-${theme}-mobile.png`), fullPage: true })
    }
  }
})

test("Books page language switch renders Bengali quick selection and English after reload", async ({ page, context }) => {
  await context.addCookies([{ name: "economics-language", value: "bn", url: "http://127.0.0.1:3000" }])
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/books", { waitUntil: "domcontentloaded" })
  await expect(page.locator("html")).toHaveAttribute("lang", "bn")
  await expect(page.locator("#book-quick-select-heading")).toContainText(/\p{Script=Bengali}/u)
  await page.screenshot({ path: path.resolve("docs/screenshots/localization-after/books-bn-mobile.png"), fullPage: true })
  await context.addCookies([{ name: "economics-language", value: "en", url: "http://127.0.0.1:3000" }])
  await page.reload({ waitUntil: "domcontentloaded" })
  await expect(page.locator("html")).toHaveAttribute("lang", "en")
  await expect(page.locator("#book-quick-select-heading")).toContainText(/Quick Select/i)
  await expect(page.locator("#book-quick-select-heading")).not.toContainText(/\p{Script=Bengali}/u)
  await page.screenshot({ path: path.resolve("docs/screenshots/localization-after/books-en-mobile.png"), fullPage: true })
})
