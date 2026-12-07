import { expect, test } from "@playwright/test"
import { mkdir } from "node:fs/promises"
import path from "node:path"

const publicPages = [
  { path: "/courses", name: "courses" },
  { path: "/books", name: "books" },
  { path: "/about", name: "about" },
  { path: "/login", name: "login" },
  { path: "/signup", name: "signup" },
  { path: "/assistant", name: "assistant" },
]
const viewportWidths = [320, 360, 390, 768, 1024, 1440, 1920]

test.beforeEach(async ({ page }) => {
  if (process.env.PLAYWRIGHT_READ_ONLY_REMOTE !== "1") return
  await page.route("**/*", async (route) => {
    const method = route.request().method()
    if (!["GET", "HEAD", "OPTIONS"].includes(method)) return route.abort("blockedbyclient")
    return route.continue()
  })
})

test("public pages render without horizontal overflow at target widths and capture baseline", async ({ page }) => {
  await mkdir(path.resolve("artifacts/ui/baseline"), { recursive: true })

  for (const route of publicPages) {
    const response = await page.goto(route.path, { waitUntil: "domcontentloaded" })
    expect(response?.status(), `${route.path} response`).toBeLessThan(400)
    await expect(page.locator("body")).toBeVisible()
    await expect(page.locator("main").first()).toBeVisible()
    await page.waitForLoadState("networkidle", { timeout: 6_000 }).catch(() => undefined)
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(750)

    await page.setViewportSize({ width: 1440, height: 1000 })
    await page.screenshot({ path: path.resolve(`artifacts/ui/baseline/${route.name}-desktop.png`), fullPage: true })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.screenshot({ path: path.resolve(`artifacts/ui/baseline/${route.name}-mobile.png`), fullPage: true })

    for (const width of viewportWidths) {
      await page.setViewportSize({ width, height: 900 })
      const dimensions = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, content: document.documentElement.scrollWidth }))
      expect(dimensions.content, `${route.path} overflow at ${width}px`).toBeLessThanOrEqual(dimensions.viewport + 1)
    }
  }
})

test("language, theme, mobile navigation and keyboard focus work without submitting forms", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/login", { waitUntil: "domcontentloaded" })
  await expect(page.locator("main").first()).toBeVisible()

  const languageGroup = page.locator("header [role='group']").first()
  await languageGroup.getByRole("button").nth(1).click()
  await expect(page.locator("html")).toHaveAttribute("lang", "bn")
  await languageGroup.getByRole("button").first().click()
  await expect(page.locator("html")).toHaveAttribute("lang", "en")

  const themeButton = page.getByRole("button", { name: /switch to (light|dark) mode/i })
  const beforeTheme = await page.locator("html").getAttribute("class")
  await themeButton.click()
  await expect.poll(async () => page.locator("html").getAttribute("class")).not.toBe(beforeTheme)

  const menuButton = page.locator('button[aria-expanded]').last()
  await menuButton.click()
  await expect(menuButton).toHaveAttribute("aria-expanded", "true")
  await expect(page.getByRole("navigation").last()).toBeVisible()
  await menuButton.click()
  await expect(menuButton).toHaveAttribute("aria-expanded", "false")

  await page.keyboard.press("Tab")
  const focus = await page.evaluate(() => {
    const active = document.activeElement
    return active ? getComputedStyle(active).outlineStyle : "none"
  })
  expect(focus).not.toBe("none")
})
