import { expect, test } from "@playwright/test"

const publicRoutes = ["/", "/courses", "/books", "/assistant", "/login", "/signup"]

test.beforeEach(async ({ page }) => {
  if (process.env.PLAYWRIGHT_READ_ONLY_REMOTE !== "1") return
  await page.route("**/*", async (route) => {
    if (["GET", "HEAD", "OPTIONS"].includes(route.request().method())) return route.continue()
    return route.abort("blockedbyclient")
  })
})

test("production public routes and database-driven catalogs render read-only", async ({ page, baseURL }) => {
  test.setTimeout(90_000)
  const coursesResponse = await page.request.get("/api/courses")
  expect(coursesResponse.ok()).toBeTruthy()
  const courses = await coursesResponse.json() as Array<{ id: string; published?: boolean }>
  expect(courses, "keep the approved Production course catalog").toHaveLength(4)

  const catalogSettingsResponse = await page.request.get("/api/catalog-settings")
  expect(catalogSettingsResponse.ok()).toBeTruthy()
  const catalogSettings = await catalogSettingsResponse.json() as { showClassFilter: boolean; showLevelFilter: boolean; books: Array<{ published?: boolean }> }
  expect(catalogSettings.showClassFilter).toBe(true)
  expect(catalogSettings.showLevelFilter).toBe(true)
  expect(catalogSettings.books.filter((book) => book.published !== false)).toHaveLength(3)

  const assistantStatus = await page.request.get("/api/assistant")
  expect(assistantStatus.ok()).toBeTruthy()
  expect((await assistantStatus.json() as { available: boolean }).available).toBe(true)

  for (const route of publicRoutes) {
    const response = await page.goto(route, { waitUntil: "domcontentloaded" })
    expect(response?.status(), route).toBeLessThan(400)
    await expect(page.locator("main").first()).toBeVisible()
    await expect(page.locator("header .site-brand")).toHaveAttribute("href", "/about")
  }

  await page.setViewportSize({ width: 1366, height: 900 })
  await page.goto("/courses", { waitUntil: "domcontentloaded" })
  await expect(page.locator(".course-card")).toHaveCount(courses.length)
  await expect(page.locator("#quick-select-heading")).toBeVisible()
  await expect(page.locator("header .site-brand__name")).toHaveText("Economics Studies")
  await expect(page.locator("header .site-brand__symbol")).toHaveCount(2)
  await expect(page.getByLabel("Filter by class")).toBeVisible()
  await expect(page.getByLabel("Filter by level")).toBeVisible()
  await expect(page.locator(".site-nav--full .site-header__nav-link.is-active")).not.toHaveCSS("background-image", /linear-gradient/)
  const courseTarget = page.locator('a[href^="/courses/"]').filter({ hasNot: page.locator("[href*='enroll']") }).first()
  await expect(courseTarget).toBeVisible()
  await courseTarget.click()
  await expect(page).toHaveURL(/\/courses\/[^/]+$/)
  await expect(page.locator("main").first()).toBeVisible()

  await page.goto("/books", { waitUntil: "domcontentloaded" })
  const books = page.locator("a[data-testid='book-product-card']")
  const productionBookCount = await books.count()
  expect(productionBookCount, "keep the approved Production book catalog").toBe(3)
  await books.first().click()
  await expect(page).toHaveURL(/\/books\/[^/]+$/)
  await expect(page.locator("main").first()).toBeVisible()

  const normalizedOrigin = new URL(baseURL!).origin
  for (const language of ["bn", "en"] as const) {
    await page.context().addCookies([{ name: "economics-language", value: language, url: normalizedOrigin }])
    for (const route of ["/courses", "/books", "/assistant"]) {
      await page.goto(route, { waitUntil: "domcontentloaded" })
      await expect(page.locator("html")).toHaveAttribute("lang", language)
      if (route === "/courses") {
        await expect(page.locator(".site-brand__tagline")).toContainText(language === "bn" ? /\p{Script=Bengali}/u : "Learn Economics")
      }
      const dimensions = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, content: document.documentElement.scrollWidth }))
      expect(dimensions.content, `${route} horizontal overflow (${language})`).toBeLessThanOrEqual(dimensions.viewport + 1)
    }
  }

  await page.setViewportSize({ width: 390, height: 844 })
  for (const route of ["/courses", "/books", "/assistant"]) {
    const response = await page.goto(route, { waitUntil: "domcontentloaded" })
    expect(response?.status()).toBeLessThan(400)
    const dimensions = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, content: document.documentElement.scrollWidth }))
    expect(dimensions.content, `${route} mobile horizontal overflow`).toBeLessThanOrEqual(dimensions.viewport + 1)
  }
})
