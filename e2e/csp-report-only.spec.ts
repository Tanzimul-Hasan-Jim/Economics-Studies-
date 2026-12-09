import { expect, test } from "@playwright/test"

test("default CSP mode reports violations without enforcing them", async ({ page }) => {
  const violations: string[] = []
  const pageErrors: string[] = []
  page.on("pageerror", (error) => pageErrors.push(error.message))
  await page.addInitScript(() => {
    const target = window as typeof window & { __reportOnlyCsp?: string[] }
    target.__reportOnlyCsp = []
    window.addEventListener("securitypolicyviolation", (event) => {
      if (event.disposition === "report") target.__reportOnlyCsp?.push(`${event.violatedDirective}: ${event.blockedURI}`)
    })
  })

  for (const route of ["/courses", "/books", "/login", "/assistant"]) {
    const response = await page.goto(route, { waitUntil: "networkidle" })
    expect(response?.status(), route).toBeLessThan(400)
    const reportOnly = response?.headers()["content-security-policy-report-only"] ?? ""
    expect(reportOnly).toContain("object-src 'none'")
    expect(reportOnly).toContain("'nonce-")
    expect(reportOnly).not.toContain("unsafe-eval")
    expect(reportOnly).not.toContain("*.")
    expect(response?.headers()["content-security-policy"]).toBeUndefined()
    expect(await page.locator("script[nonce]").count()).toBeGreaterThan(0)
    expect(await page.evaluate(() => Boolean((globalThis as typeof globalThis & { __zod_globalConfig?: { jitless?: boolean } }).__zod_globalConfig?.jitless))).toBe(true)
    violations.push(...await page.evaluate(() => (window as typeof window & { __reportOnlyCsp?: string[] }).__reportOnlyCsp ?? []))
  }

  expect(violations, "No CSP violations should be generated on representative public pages").toEqual([])
  expect(pageErrors).toEqual([])
})
