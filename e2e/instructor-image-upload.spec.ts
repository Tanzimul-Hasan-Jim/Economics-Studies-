import { expect, test } from "@playwright/test"

const database = new URL(process.env.DATABASE_URL ?? "")
if (!(database.hostname === "127.0.0.1" || database.hostname === "localhost" || database.hostname === "::1") || !/(^|[-_])test($|[-_])/i.test(database.pathname)) {
  throw new Error("Refusing instructor image QA without a loopback database whose name includes 'test'.")
}

test("administrator can preview, upload, save, and reload an instructor photo", async ({ request, page, context, baseURL }) => {
  const pageErrors: string[] = []
  page.on("pageerror", (error) => pageErrors.push(error.stack ?? error.message))
  const headers = { Cookie: "economics_session=local-qa-admin-session-only" }
  await context.addCookies([
    { name: "economics_session", value: "local-qa-admin-session-only", url: baseURL! },
    { name: "economics-language", value: "en", url: baseURL! },
  ])
  const settingsResponse = await request.get(`${baseURL}/api/admin/landing`, { headers })
  expect(settingsResponse.ok()).toBeTruthy()
  const settings = await settingsResponse.json() as {
    instructors: Array<{ id: string; imageUrl: string; [key: string]: unknown }>
    [key: string]: unknown
  }
  expect(settings.instructors.length).toBeGreaterThan(0)
  const instructor = settings.instructors[0]
  const originalImageUrl = instructor.imageUrl

  try {
    await page.goto("/admin", { waitUntil: "domcontentloaded" })
    await page.getByRole("button", { name: /Hero showcase/i }).click()
    const photoField = page.getByRole("textbox", { name: "Profile photo URL" })
    await expect(photoField).toBeVisible()
    const instructorFieldset = photoField.locator("xpath=ancestor::fieldset[1]")
    const initialDocumentY = await photoField.evaluate((element) => element.getBoundingClientRect().top + window.scrollY)

    // A Google Drive share page is HTML; the editor should preview its image endpoint instead.
    await photoField.fill("https://drive.google.com/file/d/1234567890abcde/view?usp=sharing")
    await expect(instructorFieldset.locator("img").first()).toHaveAttribute("src", "https://drive.google.com/thumbnail?id=1234567890abcde&sz=w1280")
    await photoField.fill(originalImageUrl)
    await expect(photoField).toHaveValue(originalImageUrl)
    const positionAfterLinkEdit = await photoField.evaluate((element) => element.getBoundingClientRect().top + window.scrollY)
    expect(Math.abs(positionAfterLinkEdit - initialDocumentY)).toBeLessThan(2)

    const uploadPromise = page.waitForResponse((response) => response.url().includes("/api/admin/site-images") && response.request().method() === "POST")
    await instructorFieldset.locator('input[type="file"]').setInputFiles("public/showcase/study-books.jpg")
    const image = await uploadPromise
    expect(image.status()).toBe(201)
    const uploaded = await image.json() as { url: string; purpose: string }
    expect(uploaded.purpose).toBe("public-profile")
    expect(uploaded.url).toMatch(/^\/api\/site-images\/[0-9a-f-]{36}\.jpg$/i)
    expect(await photoField.evaluate((element: HTMLInputElement) => element.validity.valid)).toBeTruthy()
    await expect(instructorFieldset.getByRole("status")).toContainText("Click Save and publish")
    await expect(instructorFieldset.locator("img").first()).toHaveAttribute("src", new URL(uploaded.url, baseURL).toString())

    const savePromise = page.waitForResponse((response) => response.url().includes("/api/admin/landing") && response.request().method() === "PUT")
    await page.getByRole("button", { name: "Save and publish" }).click()
    const save = await savePromise
    expect(save.status(), await save.text()).toBe(200)
    const refreshed = await request.get(`${baseURL}/api/admin/landing`, { headers })
    const persisted = await refreshed.json() as typeof settings
    expect(persisted.instructors.find((item) => item.id === instructor.id)?.imageUrl).toBe(uploaded.url)
    await expect(pageErrors).toEqual([])
  } finally {
    instructor.imageUrl = originalImageUrl
    const restore = await request.put(`${baseURL}/api/admin/landing`, { headers, data: settings })
    expect(restore.ok()).toBeTruthy()
  }
})
