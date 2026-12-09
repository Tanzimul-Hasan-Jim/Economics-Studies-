import { chromium } from "@playwright/test"
import { mkdir } from "node:fs/promises"
import path from "node:path"

const baseUrl = process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:3000"
const screenshotDir = path.resolve("docs/screenshots/localization-after")
await mkdir(screenshotDir, { recursive: true })

const browser = await chromium.launch({ headless: true })
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  await context.addCookies([{ name: "economics-language", value: "bn", url: baseUrl }])
  const page = await context.newPage()
  console.log("Opening the local AI Tutor page…")
  await page.goto(`${baseUrl}/assistant`, { waitUntil: "domcontentloaded", timeout: 45_000 })
  await page.getByRole("heading", { name: "Study Chat" }).waitFor({ state: "detached", timeout: 15_000 }).catch(() => {})
  await page.locator("main h1").waitFor({ state: "visible", timeout: 15_000 })
  await page.waitForTimeout(3_000)
  const bengaliPage = await page.locator("main").innerText()
  for (const englishText of ["Study Chat", "Privacy note", "A helpful study partner", "Ask anything about your learning"]) {
    if (bengaliPage.includes(englishText)) throw new Error(`Untranslated AI Tutor text: ${englishText}`)
  }
  await page.screenshot({ path: path.join(screenshotDir, "assistant-bn-desktop.png"), fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.screenshot({ path: path.join(screenshotDir, "assistant-bn-mobile.png"), fullPage: true })

  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.getByRole("button", { name: "EN", exact: true }).click()
  await page.getByRole("heading", { name: "Study Chat" }).waitFor({ state: "visible", timeout: 10_000 })
  await page.screenshot({ path: path.join(screenshotDir, "assistant-en-desktop.png"), fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.screenshot({ path: path.join(screenshotDir, "assistant-en-mobile.png"), fullPage: true })
  console.log(`Captured localized AI Tutor screenshots in ${screenshotDir}`)
} finally {
  await browser.close()
}
