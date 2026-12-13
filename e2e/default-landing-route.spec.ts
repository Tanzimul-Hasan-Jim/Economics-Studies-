import { expect, test } from "@playwright/test"

test("the root opens Courses while Home remains a separate desktop and mobile destination", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/", { waitUntil: "domcontentloaded" })
  await expect(page).toHaveURL(/\/courses$/)
  await expect(page.getByRole("heading", { name: "Find the right course for your class" })).toBeVisible()

  await page.locator(".site-nav--full").getByRole("link", { name: "Home" }).click()
  await expect(page).toHaveURL(/\/about$/)
  await expect(page.locator("main h1").first()).toBeVisible()
  await page.locator(".site-nav--full").getByRole("link", { name: "Courses" }).click()
  await expect(page).toHaveURL(/\/courses$/)
  await expect(page.getByRole("heading", { name: "Find the right course for your class" })).toBeVisible()

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/", { waitUntil: "domcontentloaded" })
  await expect(page).toHaveURL(/\/courses$/)
  const menu = page.locator("button.site-header__menu-button")
  await menu.click()
  const drawer = page.locator(".site-header__drawer")
  await expect(drawer).toBeVisible()
  await drawer.locator(".site-header__drawer-nav").getByRole("link", { name: "Home" }).click()
  await expect(page).toHaveURL(/\/about$/)
  await expect(drawer).toBeHidden()

  await page.goto("/")
  await menu.click()
  await drawer.locator(".site-header__drawer-nav").getByRole("link", { name: "Courses" }).click()
  await expect(page).toHaveURL(/\/courses$/)
  await expect(drawer).toBeHidden()
})
