import { expect, test } from "@playwright/test"
import { mkdir } from "node:fs/promises"
import path from "node:path"

const widths = [320, 360, 375, 390, 414, 430, 768, 1024, 1280, 1366, 1536, 1920]

test("actual book cards keep compact complete-cover frames across responsive themes and locales", async ({ page, context }) => {
  test.setTimeout(120_000)
  const screenshotDir = path.resolve("docs/screenshots/book-cards-after")
  await mkdir(screenshotDir, { recursive: true })

  for (const language of ["en", "bn"] as const) {
    await context.clearCookies()
    await page.goto("/books", { waitUntil: "networkidle" })
    await context.addCookies([{ name: "economics-language", value: language, url: page.url() }])

    for (const theme of ["light", "dark"] as const) {
      await page.setViewportSize({ width: 1440, height: 1000 })
      const response = await page.goto("/books", { waitUntil: "networkidle" })
      await page.evaluate((selectedTheme) => localStorage.setItem("economics-studies-theme", selectedTheme), theme)
      await page.reload({ waitUntil: "networkidle" })
      expect(response?.status()).toBeLessThan(400)
      const grid = page.locator("main > div > div.grid").first()
      await expect(grid).toBeVisible()
      const cards = grid.locator(":scope > a[data-testid='book-product-card']")
      await expect(cards).toHaveCount(4)

      for (const width of widths) {
        await page.setViewportSize({ width, height: 900 })
        const metrics = await page.evaluate(() => {
          const main = document.querySelector("main")
          const card = main?.querySelector("a[data-testid='book-product-card']")
          const frame = card?.querySelector("[data-testid='book-cover']")
          const cover = frame?.firstElementChild
          const gridNode = card?.parentElement
          return {
            viewport: document.documentElement.clientWidth,
            documentWidth: document.documentElement.scrollWidth,
            gridColumns: gridNode && getComputedStyle(gridNode).display.includes("grid") ? getComputedStyle(gridNode).gridTemplateColumns.split(" ").length : 0,
            coverHeight: frame?.getBoundingClientRect().height ?? 0,
            cardHeight: card?.getBoundingClientRect().height ?? 0,
            coverFit: cover instanceof HTMLImageElement ? getComputedStyle(cover).objectFit : "placeholder",
          }
        })
        expect(metrics.documentWidth, `overflow at ${width}px, ${language}/${theme}`).toBeLessThanOrEqual(metrics.viewport + 1)
        expect(metrics.coverHeight, `cover height at ${width}px`).toBeGreaterThanOrEqual(180)
        expect(metrics.coverHeight, `cover height at ${width}px`).toBeLessThanOrEqual(220)
        expect(metrics.cardHeight, `compact card at ${width}px`).toBeLessThan(430)
        expect(["contain", "placeholder"]).toContain(metrics.coverFit)
        const columns = width < 360 ? 1 : width < 640 ? 2 : width < 1024 ? 3 : width < 1280 ? 4 : 5
        expect(metrics.gridColumns, `columns at ${width}px`).toBe(columns)
      }

      for (const [name, width, height] of [["desktop", 1440, 1000], ["mobile", 390, 844]] as const) {
        await page.setViewportSize({ width, height })
        await page.screenshot({ path: path.join(screenshotDir, `books-${language}-${theme}-${name}.png`), fullPage: true })
      }
    }
  }
})
