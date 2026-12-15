import { expect, test } from "@playwright/test"

test("course artwork fills the card frame without side gaps at responsive widths", async ({ page, baseURL }) => {
  const host = new URL(baseURL!).hostname.toLowerCase()
  test.skip(!["localhost", "127.0.0.1", "::1", "[::1]"].includes(host), "This visual fixture is restricted to local QA.")
  const syntheticImage = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='640' height='480' viewBox='0 0 640 480'%3E%3Crect width='640' height='480' fill='%23071b36'/%3E%3Ctext x='32' y='80' fill='white' font-size='36'%3EQA cover%3C/text%3E%3C/svg%3E"
  let courseId = ""
  await page.route(/\/api\/catalog\/courses(?:\?.*)?$/, async route => {
    if (route.request().method() !== "GET") return route.abort()
    const upstream = await route.fetch()
    const catalog = await upstream.json() as { items: Array<{ id: string; image: string }> }
    const course = catalog.items[0]
    expect(course, "The isolated QA catalog must contain a visible course.").toBeTruthy()
    courseId = course.id
    course.image = syntheticImage
    await route.fulfill({ response: upstream, json: catalog })
  })

  for (const width of [320, 360, 390, 414, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto("/courses", { waitUntil: "domcontentloaded" })
    await expect.poll(() => courseId).not.toBe("")
    const card = page.locator(".course-card").filter({ has: page.locator(`a[href="/courses/${courseId}"]`) })
    const artwork = card.locator('[class~="group/course"]')
    await expect(artwork).toBeVisible()
    const image = artwork.locator("img")
    await expect(image).toBeVisible()
    const styles = await image.evaluate(element => ({
      fit: getComputedStyle(element).objectFit,
      position: getComputedStyle(element).objectPosition,
    }))
    expect(styles).toEqual({ fit: "cover", position: "50% 50%" })
    const [frame, cardBounds] = await Promise.all([
      artwork.boundingBox(),
      card.boundingBox(),
    ])
    expect(frame).not.toBeNull()
    expect(cardBounds).not.toBeNull()
    expect(Math.abs(frame!.x - (cardBounds!.x + 1))).toBeLessThanOrEqual(1)
    expect(Math.abs(frame!.width - (cardBounds!.width - 2))).toBeLessThanOrEqual(2)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy()
  }
})
