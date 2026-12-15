import { expect, test } from "@playwright/test"

const database = new URL(process.env.DATABASE_URL ?? "")
if (!(database.hostname === "127.0.0.1" || database.hostname === "localhost" || database.hostname === "::1") || !/(^|[-_])test($|[-_])/i.test(database.pathname)) {
  throw new Error("Refusing Hero Showcase browser QA without a loopback database whose name includes 'test'.")
}

test("admin Hero Showcase tolerates legacy settings and image failures, and persists image changes", async ({ page, context, baseURL }, testInfo) => {
  test.setTimeout(120_000)
  const pageErrors: string[] = []
  const consoleErrors: string[] = []
  const failedRequests: string[] = []
  const errorResponses: string[] = []
  page.on("pageerror", (error) => pageErrors.push(error.stack ?? error.message))
  page.on("console", (message) => { if (message.type() === "error") consoleErrors.push(message.text()) })
  page.on("requestfailed", (request) => failedRequests.push(`${request.method()} ${request.url()} :: ${request.failure()?.errorText ?? "failed"}`))
  page.on("response", (response) => { if (response.status() >= 400) errorResponses.push(`${response.status()} ${response.url()}`) })

  await context.addCookies([
    { name: "economics_session", value: "local-qa-admin-session-only", url: baseURL! },
    { name: "economics-language", value: "en", url: baseURL! },
  ])

  const settingsResponse = await page.request.get("/api/admin/landing")
  expect(settingsResponse.ok()).toBeTruthy()
  const settings = await settingsResponse.json() as {
    heroShowcase: {
      leftIntervalSeconds: number
      rightIntervalSeconds: number
      leftAutoRotate: boolean
      rightAutoRotate: boolean
      items: Array<{ id: string; type: string; imageUrl: string }>
    }
  }
  const imageSlide = settings.heroShowcase.items.find((item) => item.type === "image")
  expect(imageSlide).toBeTruthy()

  // A valid but absent site-image URL must report its 404 without taking down Admin.
  const missingImageUrl = `/api/site-images/00000000-0000-4000-8000-000000000000.webp`
  const changedSettings = {
    ...settings,
    heroShowcase: {
      ...settings.heroShowcase,
      items: settings.heroShowcase.items.map((item) => item.id === imageSlide!.id ? { ...item, imageUrl: missingImageUrl } : item),
    },
  }
  const update = await page.request.put("/api/admin/landing", { data: changedSettings })
  expect(update.ok()).toBeTruthy()

  await page.goto("/admin", { waitUntil: "networkidle" })
  await page.getByRole("button", { name: "Hero showcase", exact: true }).click()
  await expect(page.getByRole("heading", { name: "Hero showcase · two-panel preview" })).toBeVisible({ timeout: 60_000 })
  await expect(page.locator("main")).toBeVisible()
  const missingImageStatus = await page.evaluate(async (url) => (await fetch(url, { cache: "no-store" })).status, missingImageUrl)
  expect(missingImageStatus).toBe(404)
  await expect(page.getByRole("heading", { name: "Hero showcase · two-panel preview" })).toBeVisible()

  const darkModeButton = page.getByRole("button", { name: "Switch to dark mode" })
  if (await darkModeButton.count()) await darkModeButton.click()
  await expect(page.locator("html")).toHaveClass(/dark/)
  await page.getByRole("button", { name: "Switch to light mode" }).click()
  await expect(page.locator("html")).not.toHaveClass(/dark/)

  const imageLabel = page.getByText("Replace image", { exact: true }).first()
  const imageInput = imageLabel.locator("xpath=..").locator('input[type="file"]')
  await expect(imageInput).toBeAttached()
  const uploadResponsePromise = page.waitForResponse((response) => response.url().includes("/api/admin/site-images") && response.request().method() === "POST")
  await imageInput.setInputFiles("public/showcase/study-books.jpg")
  const uploadResponse = await uploadResponsePromise
  expect(uploadResponse.status()).toBe(201)
  const uploaded = await uploadResponse.json() as { url: string }
  expect(uploaded.url).toMatch(/^\/api\/site-images\/[0-9a-f-]{36}\.jpg$/i)
  await expect.poll(async () => {
    const image = await page.request.get(uploaded.url)
    return image.status()
  }).toBe(200)

  await page.getByRole("button", { name: "Save and publish" }).click()
  await expect(page.getByRole("status")).toBeVisible()
  const saved = await page.request.get("/api/admin/landing")
  expect(saved.ok()).toBeTruthy()
  const savedSettings = await saved.json() as typeof settings
  const savedImageUrl = savedSettings.heroShowcase.items.find((item) => item.id === imageSlide!.id)?.imageUrl ?? ""
  expect(savedImageUrl).toMatch(/^\/api\/site-images\/[0-9a-f-]{36}\.jpg$/i)
  const imageResponse = await page.request.get(savedImageUrl)
  expect(imageResponse.ok()).toBeTruthy()

  const uploadedItem = imageLabel.locator("xpath=ancestor::fieldset[1]")
  await uploadedItem.getByRole("button", { name: "Remove item" }).click()
  await page.getByRole("button", { name: "Save and publish" }).click()
  await expect(page.getByRole("status")).toBeVisible()
  const afterRemoval = await page.request.get("/api/admin/landing")
  expect(afterRemoval.ok()).toBeTruthy()
  const finalSettings = await afterRemoval.json() as typeof settings
  expect(finalSettings.heroShowcase.items.some((item) => item.id === imageSlide!.id)).toBeFalsy()

  await testInfo.attach("browser-runtime-diagnostics.json", { body: Buffer.from(JSON.stringify({ pageErrors, consoleErrors, failedRequests, errorResponses }, null, 2)), contentType: "application/json" })
  expect(pageErrors, JSON.stringify({ consoleErrors, failedRequests, errorResponses }, null, 2)).toEqual([])
  await expect(page.getByRole("heading", { name: /Welcome,/ })).toBeVisible()
})
