import { expect, test } from "@playwright/test"

test("staged enforcing CSP supports core public pages without unsafe-eval or wildcard hosts", async ({ page }) => {
  const violations: string[] = []
  const pageErrors: string[] = []
  page.on("pageerror", (error) => pageErrors.push(error.message))
  await page.addInitScript(() => {
    const target = window as typeof window & { __enforcedCsp?: string[] }
    target.__enforcedCsp = []
    window.addEventListener("securitypolicyviolation", (event) => {
      if (event.disposition === "enforce") target.__enforcedCsp?.push(`${event.violatedDirective}: ${event.blockedURI}`)
    })
  })

  for (const route of ["/courses", "/books", "/login", "/assistant"]) {
    const response = await page.goto(route, { waitUntil: "networkidle" })
    expect(response?.status(), route).toBeLessThan(400)
    const csp = response?.headers()["content-security-policy"] ?? ""
    expect(csp).toContain("object-src 'none'")
    expect(csp).not.toContain("unsafe-eval")
    expect(csp).not.toContain("*.")
    expect(csp).not.toMatch(/(?:^|\s)\*(?:\s|;|$)/)
    expect(response?.headers()["content-security-policy-report-only"]).toBeUndefined()
    await expect(page.locator("body")).not.toBeEmpty()
    expect(await page.locator("script[nonce]").count()).toBeGreaterThan(0)
    expect(await page.evaluate(() => Boolean((globalThis as typeof globalThis & { __zod_globalConfig?: { jitless?: boolean } }).__zod_globalConfig?.jitless))).toBe(true)
    violations.push(...await page.evaluate(() => (window as typeof window & { __enforcedCsp?: string[] }).__enforcedCsp ?? []))
    await page.evaluate(() => { (window as typeof window & { __enforcedCsp?: string[] }).__enforcedCsp = [] })
  }

  const expectedEvalCapabilityProbe = (value: string) => value === "script-src: eval"
  expect(violations.filter((value) => !expectedEvalCapabilityProbe(value)), "Unexpected enforcing CSP violations").toEqual([])
  expect(pageErrors, "Core pages must hydrate without uncaught errors under enforcement").toEqual([])
})
