import { expect, test } from "@playwright/test"

async function mockUnauthenticatedSession(page: import("@playwright/test").Page) {
  await page.route("**/api/auth/session", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ authenticated: false, user: null }),
  }))
}

async function fillLogin(page: import("@playwright/test").Page, email: string) {
  await page.locator('input[type="email"]').fill(email)
  await page.locator('input[type="password"]').fill("test-password-123")
}

test.describe("unified public sign-in", () => {
  test.beforeEach(async ({ page }) => mockUnauthenticatedSession(page))

  test("shows one role-free form and ignores legacy role query parameters", async ({ page }) => {
    await page.goto("/login?role=ADMIN")
    await expect(page.getByText("Welcome Back", { exact: true })).toBeVisible()
    await expect(page.locator('input[type="email"]')).toBeVisible()
    await expect(page.locator('input[type="password"]')).toBeVisible()
    await expect(page.getByRole("button", { name: /^(Student|Admin)$/ })).toHaveCount(0)
    await expect(page.getByText(/Student sign in|Admin sign in/)).toHaveCount(0)
    await expect(page.getByRole("link", { name: /Forgot password/ })).toHaveAttribute("href", "/forgot-password")
    await expect(page.locator("main").last().getByRole("link", { name: /Create account/ })).toHaveAttribute("href", "/signup")
    await expect(page.locator('footer a[href="/login"]')).toHaveCount(1)
    await expect(page.locator('footer a[href="/login?role=ADMIN"]')).toHaveCount(0)

    await page.getByRole("button", { name: /Show password/ }).click()
    await expect(page.locator('input[type="text"]')).toHaveCount(1)
    await page.getByRole("button", { name: /Hide password/ }).click()
    await expect(page.locator('input[type="password"]')).toHaveCount(1)
  })

  test("routes a student using the server-returned database role", async ({ page }) => {
    let submittedBody: Record<string, unknown> | undefined
    await page.route("**/api/auth/login", async (route) => {
      submittedBody = route.request().postDataJSON() as Record<string, unknown>
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, redirectTo: "/dashboard", user: { id: "qa-student", name: "QA Student" } }) })
    })
    await page.route("**/dashboard", (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<main>Student dashboard</main>" }))

    await page.goto("/login?role=ADMIN")
    await fillLogin(page, "student@example.test")
    await page.getByRole("button", { name: /Sign in/ }).click()
    await expect(page).toHaveURL(/\/dashboard$/)
    expect(submittedBody).toEqual({ email: "student@example.test", password: "test-password-123" })
  })

  test("routes an administrator using the server-returned database role", async ({ page }) => {
    let submittedBody: Record<string, unknown> | undefined
    await page.route("**/api/auth/login", async (route) => {
      submittedBody = route.request().postDataJSON() as Record<string, unknown>
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, redirectTo: "/admin", user: { id: "qa-admin", name: "QA Admin" } }) })
    })
    await page.route("**/admin", (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<main>Admin dashboard</main>" }))

    await page.goto("/login")
    await fillLogin(page, "admin@example.test")
    await page.getByRole("button", { name: /Sign in/ }).click()
    await expect(page).toHaveURL(/\/admin$/)
    expect(submittedBody).toEqual({ email: "admin@example.test", password: "test-password-123" })
  })

  test("shows indistinguishable generic feedback for bad credentials and unapproved accounts", async ({ page }) => {
    await page.route("**/api/auth/login", async (route) => route.fulfill({
      status: 401,
      contentType: "application/json",
      body: JSON.stringify({ error: "Invalid email or password.", errorCode: "INVALID_CREDENTIALS" }),
    }))
    await page.goto("/login")
    await fillLogin(page, "unknown@example.test")
    await page.getByRole("button", { name: /Sign in/ }).click()
    await expect(page.locator('form [role="alert"]')).toHaveText("Invalid email or password.")
    await expect(page).toHaveURL(/\/login$/)

    await page.goto("/login")
    await fillLogin(page, "pending@example.test")
    await page.getByRole("button", { name: /Sign in/ }).click()
    await expect(page.locator('form [role="alert"]')).toHaveText("Invalid email or password.")
    await expect(page.getByText(/account is not currently approved/i)).toHaveCount(0)
  })

  test("keeps password recovery available", async ({ page }) => {
    await page.goto("/login")
    await page.getByRole("link", { name: /Forgot password/ }).click()
    await expect(page).toHaveURL(/\/forgot-password$/)
    await expect(page.getByText("Forgot your password?", { exact: true })).toBeVisible()
  })
})
