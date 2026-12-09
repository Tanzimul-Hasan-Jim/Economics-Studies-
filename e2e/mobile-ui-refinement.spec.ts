import { expect, test } from "@playwright/test"
import { mkdir } from "node:fs/promises"
import path from "node:path"

const sampleCourses = ([
  ["qa-hsc", "HSC", "Microeconomics Foundations", 1000, 10],
  ["qa-ssc", "SSC", "Economics for SSC", 800, 0],
  ["qa-honours", "Honours", "Intermediate Microeconomics", 1200, 15],
  ["qa-masters", "Masters", "Applied Economic Analysis", 1500, 20],
] as const).map(([id, studentLevel, title, price, discount]) => ({
  id, studentLevel, title, category: "Microeconomics",
  localized: {
    title: { en: title, bn: "\u0995\u09cd\u09b7\u09c1\u09a6\u09cd\u09b0 \u0985\u09b0\u09cd\u09a5\u09a8\u09c0\u09a4\u09bf" },
    category: { en: "Microeconomics", bn: "\u09ac\u09cd\u09af\u09b7\u09cd\u099f\u09bf\u0995 \u0985\u09b0\u09cd\u09a5\u09a8\u09c0\u09a4\u09bf" },
    shortDescription: { en: "Core economic ideas and practical examples.", bn: "\u0985\u09b0\u09cd\u09a5\u09a8\u09c0\u09a4\u09bf\u09b0 \u09ae\u09c2\u09b2 \u09a7\u09be\u09b0\u09a3\u09be \u0993 \u09ac\u09be\u09b8\u09cd\u09a4\u09ac \u0989\u09a6\u09be\u09b9\u09b0\u09a3\u0964" },
  },
  shortDescription: "Core economic ideas and practical examples.", image: "/placeholder.svg", rating: 0, reviewCount: 0,
  kickoffAt: "2027-01-15T12:00:00.000Z", batch: "Starts 15 Jan 2027", duration: "8 weeks", type: "Recorded", students: 12,
  finalPrice: Math.round(price * (100 - discount) / 100), price, discount, level: "Beginner", language: "English", published: true,
}))

const catalogSettings = { showClassFilter: true, showLevelFilter: true, localizedContent: {}, books: [], heroShowcase: { items: [] } }
const screenshots = path.resolve("docs/screenshots/mobile-ui-refinement-after")

test("course and book catalog refinement at requested responsive widths", async ({ page, context }) => {
  test.setTimeout(120_000)
  await mkdir(screenshots, { recursive: true })
  await page.route(/\/api\/courses(?:\?.*)?$/, (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(sampleCourses) }))
  await page.route(/\/api\/catalog-settings(?:\?.*)?$/, (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(catalogSettings) }))

  for (const width of [320, 360, 375, 390, 414, 430, 768, 1366]) {
    await page.setViewportSize({ width, height: 1500 })
    await page.goto("/courses", { waitUntil: "domcontentloaded" })
    await expect(page.locator("#quick-select-heading")).toBeVisible()
    await expect(page.locator(".quick-select-card")).toHaveCount(4)
    await expect(page.locator(".quick-select-action")).toHaveCount(0)
    await expect(page.locator(".course-card")).toHaveCount(4)
    await expect(page.locator("body")).toHaveJSProperty("scrollWidth", width)

    if (width <= 430) await expect(page.locator(".course-card .line-clamp-3").first()).toBeHidden()
    if (width === 390 || width === 768 || width === 1366) {
      await page.screenshot({ path: path.join(screenshots, `courses-en-${width}.png`) })
    }

    if (width === 390) {
      const firstCard = page.locator(".course-card").first()
      const thumbnail = firstCard.locator("> div:first-child > div")
      await expect(thumbnail).toBeVisible()
      const cardBox = await firstCard.boundingBox()
      const imageBox = await thumbnail.boundingBox()
      expect(cardBox && imageBox && imageBox.width).toBeLessThanOrEqual(cardBox?.width ?? 0)
      await page.locator(".quick-select-card").filter({ hasText: "HSC" }).click()
      await expect(page.locator(".course-card")).toHaveCount(1)
      await page.locator(".quick-select-card").filter({ hasText: "HSC" }).click()
      await expect(page.locator(".course-card")).toHaveCount(4)
      await context.addCookies([{ name: "economics-language", value: "bn", url: "http://127.0.0.1:3000" }])
      await page.goto("/courses", { waitUntil: "domcontentloaded" })
      await expect(page.getByRole("heading", { name: "\u0995\u09cd\u09b7\u09c1\u09a6\u09cd\u09b0 \u0985\u09b0\u09cd\u09a5\u09a8\u09c0\u09a4\u09bf" }).first()).toBeVisible()
      await page.screenshot({ path: path.join(screenshots, "courses-bn-390.png") })
      await context.clearCookies()
    }
  }

  for (const width of [390, 768, 1366]) {
    await page.setViewportSize({ width, height: 1500 })
    await page.goto("/books", { waitUntil: "domcontentloaded" })
    await expect(page.locator("#book-quick-select-heading")).toBeVisible()
    await expect(page.locator(".quick-select-card")).toHaveCount(4)
    await expect(page.locator(".quick-select-card").first()).toHaveAttribute("href", /\/books\?level=/)
    await expect(page.locator("body")).toHaveJSProperty("scrollWidth", width)
    await page.screenshot({ path: path.join(screenshots, `books-en-${width}.png`) })
    if (width === 390) {
      const hscBooks = page.locator(".quick-select-card").filter({ hasText: "HSC" })
      await expect(hscBooks).toContainText("1 book")
      await hscBooks.click()
      await expect(page).toHaveURL(/\/books\?level=HSC$/)
    }
  }
})
