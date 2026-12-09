import { expect, test } from "@playwright/test"
import { mkdir } from "node:fs/promises"
import path from "node:path"

const widths = [320, 360, 375, 390, 414, 430, 768, 1024, 1280, 1366, 1440, 1536, 1920]

test("compact Courses discovery page stays usable across screens, locales, and themes", async ({ page, context }) => {
  test.setTimeout(120_000)
  const screenshotDir = path.resolve("docs/screenshots/courses-discovery-after")
  await mkdir(screenshotDir, { recursive: true })

  for (const language of ["en", "bn"] as const) {
    await context.clearCookies()
    const response = await page.goto("/courses", { waitUntil: "networkidle" })
    expect(response?.status()).toBeLessThan(400)
    await context.addCookies([{ name: "economics-language", value: language, url: page.url() }])

    for (const theme of ["light", "dark"] as const) {
      await page.reload({ waitUntil: "networkidle" })
      await page.evaluate((value) => localStorage.setItem("economics-studies-theme", value), theme)
      await page.reload({ waitUntil: "networkidle" })
      await expect(page.locator("main h1").first()).toBeVisible()
      const searchName = language === "bn" ? "কোর্স, বই বা বিষয় খুঁজুন" : "Search courses, books, or subjects"
      await expect(page.getByRole("textbox", { name: searchName })).toBeVisible()
      await expect(page.getByRole("heading", { name: language === "bn" ? "দ্রুত বাছাই: জনপ্রিয় শ্রেণি" : "Quick Select: Top Classes" })).toBeVisible()
      await expect(page.locator("[data-slide-id]")).toHaveCount(0)
      await expect(page.getByRole("complementary", { name: language === "bn" ? "গুরুত্বপূর্ণ আপডেট" : "Important Updates" })).toHaveCount(0)

      for (const width of widths) {
        await page.setViewportSize({ width, height: 900 })
        const geometry = await page.evaluate(() => ({
          viewport: document.documentElement.clientWidth,
          document: document.documentElement.scrollWidth,
          intro: document.querySelector(".site-catalog > section")?.getBoundingClientRect().height ?? 0,
          quickSelectGap: (() => {
            const intro = document.querySelector(".site-catalog > section")?.getBoundingClientRect()
            const quick = document.querySelector("#quick-select-heading")?.closest("section")?.getBoundingClientRect()
            return intro && quick ? quick.top - intro.bottom : Number.POSITIVE_INFINITY
          })(),
        }))
        expect(geometry.document, `horizontal overflow at ${width}px (${language}/${theme})`).toBeLessThanOrEqual(geometry.viewport + 1)
        expect(geometry.intro, `intro unexpectedly tall at ${width}px`).toBeLessThan(300)
        expect(geometry.quickSelectGap, `large empty gap at ${width}px`).toBeLessThanOrEqual(24)
      }

      for (const [name, width, height] of [["desktop", 1440, 1000], ["mobile", 390, 844]] as const) {
        await page.setViewportSize({ width, height })
        await page.screenshot({ path: path.join(screenshotDir, `courses-${language}-${theme}-${name}.png`), fullPage: true })
      }
    }
  }

  const catalogSearch = page.getByRole("textbox").first()
  await catalogSearch.fill("macroeconomics")
  await expect(catalogSearch).toHaveValue("macroeconomics")
  await expect(page.locator('[role="status"]')).toContainText("macroeconomics")
  const hsc = page.locator(".quick-select-card--hsc").first()
  await hsc.click()
  await expect(hsc).toHaveAttribute("aria-pressed", "true")
})

test("Important Updates appears only for an active configured text announcement", async ({ page }) => {
  await page.route("**/api/catalog-settings", async (route) => {
    const response = await route.fetch()
    const settings = await response.json() as { heroShowcase: { items: unknown[] } }
    settings.heroShowcase.items.push({
      id: "e2e-active-course-notice",
      category: "important-update",
      panel: "right",
      type: "text",
      order: 10,
      enabled: true,
      status: "published",
      startsAt: null,
      endsAt: null,
      title: { en: "Enrollment opens today", bn: "আজ ভর্তি শুরু" },
      description: { en: "Choose a class to see available courses.", bn: "কোর্স দেখতে একটি শ্রেণি বেছে নিন।" },
      imageUrl: "",
      actionLabel: { en: "", bn: "" },
      actionUrl: "/courses",
    })
    await route.fulfill({ response, json: settings })
  })

  await page.goto("/courses", { waitUntil: "networkidle" })
  await expect(page.getByRole("complementary", { name: "Important Updates" })).toContainText("Enrollment opens today")
})
