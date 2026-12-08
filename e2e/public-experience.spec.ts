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
const viewportWidths = [320, 360, 390, 768, 1024, 1200, 1280, 1366, 1440, 1536, 1920]

test.beforeEach(async ({ page }) => {
  if (process.env.PLAYWRIGHT_READ_ONLY_REMOTE !== "1") return
  await page.route("**/*", async (route) => {
    const method = route.request().method()
    if (!["GET", "HEAD", "OPTIONS"].includes(method)) return route.abort("blockedbyclient")
    return route.continue()
  })
})

test("public pages render without horizontal overflow at target widths and capture baseline", async ({ page }) => {
  test.setTimeout(120_000)
  await mkdir(path.resolve("artifacts/ui/baseline"), { recursive: true })

  for (const route of publicPages) {
    const response = await page.goto(route.path, { waitUntil: "domcontentloaded" })
    expect(response?.status(), `${route.path} response`).toBeLessThan(400)
    await expect(page.locator("body")).toBeVisible()
    await expect(page.locator("main").first()).toBeVisible()
    await expect(page.locator("header .site-brand")).toHaveAttribute("href", "/about")
    await expect(page.locator("header .site-brand")).toHaveAttribute("aria-label", "Home")
    await page.waitForLoadState("networkidle", { timeout: 2_000 }).catch(() => undefined)
    await Promise.race([page.evaluate(() => document.fonts.ready), page.waitForTimeout(2_000)])
    await page.waitForTimeout(250)

    await page.setViewportSize({ width: 1440, height: 1000 })
    await page.screenshot({ path: path.resolve(`artifacts/ui/baseline/${route.name}-desktop.png`), fullPage: true })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.screenshot({ path: path.resolve(`artifacts/ui/baseline/${route.name}-mobile.png`), fullPage: true })

    for (const width of viewportWidths) {
      await page.setViewportSize({ width, height: 900 })
      const dimensions = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, content: document.documentElement.scrollWidth }))
      expect(dimensions.content, `${route.path} overflow at ${width}px`).toBeLessThanOrEqual(dimensions.viewport + 1)
      const nav = await page.evaluate(() => ({
        full: getComputedStyle(document.querySelector(".site-nav--full")!).display !== "none",
        menu: getComputedStyle(document.querySelector(".site-header__menu-button")!).display !== "none",
      }))
      const horizontalPadding = width >= 1024 ? 64 : width >= 640 ? 48 : 32
      const fullNavigationFits = width - horizontalPadding >= 912
      expect(nav.full, `inline navigation at ${width}px`).toBe(fullNavigationFits)
      expect(nav.menu, `hamburger drawer at ${width}px`).toBe(!fullNavigationFits)
      await expect(page.locator(".site-nav--full a")).toHaveCount(4)
      await expect(page.locator(".site-nav--full a[aria-current='page']")).not.toHaveCSS("background-image", /linear-gradient/)
    }
  }
})

test("language, theme, mobile navigation and keyboard focus work without submitting forms", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/login", { waitUntil: "domcontentloaded" })
  await expect(page.locator("main").first()).toBeVisible()

  const menuButton = page.locator('button[aria-expanded]').last()
  await menuButton.click()
  const drawer = page.getByRole("dialog")
  await expect(drawer).toBeVisible()
  const languageGroup = drawer.locator("[role='group']").first()
  await languageGroup.getByRole("button").nth(1).click()
  await expect(page.locator("html")).toHaveAttribute("lang", "bn")
  await languageGroup.getByRole("button").first().click()
  await expect(page.locator("html")).toHaveAttribute("lang", "en")

  const themeButton = drawer.getByRole("button", { name: /switch to (light|dark) mode/i })
  const beforeTheme = await page.locator("html").getAttribute("class")
  await themeButton.click()
  await expect.poll(async () => page.locator("html").getAttribute("class")).not.toBe(beforeTheme)

  await page.keyboard.press("Escape")
  await expect(drawer).toBeHidden()
  await menuButton.click()
  await expect(drawer).toBeVisible()
  await drawer.getByRole("link", { name: "Courses" }).click()
  await expect(page).toHaveURL(/\/courses$/)
  await expect(drawer).toBeHidden()

  await page.keyboard.press("Tab")
  const focus = await page.evaluate(() => {
    const active = document.activeElement
    return active ? getComputedStyle(active).outlineStyle : "none"
  })
  expect(focus).not.toBe("none")
})
