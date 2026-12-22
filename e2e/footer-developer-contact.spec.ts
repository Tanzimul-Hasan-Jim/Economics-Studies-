import { expect, test } from "@playwright/test"
import { mkdir } from "node:fs/promises"
import path from "node:path"

const widths = [320, 390, 768, 1440]
const email = "mdtanzimulhasan100@gmail.com"
const phone = "+8801540107646"

test("shared footer shows a dynamic year and an accessible, responsive developer contact profile", async ({ page, context, browserName }) => {
  test.setTimeout(120_000)
  const screenshotDir = path.resolve("docs/screenshots/developer-contact-after")
  await mkdir(screenshotDir, { recursive: true })
  const thisYear = new Date().getFullYear()

  for (const language of ["en", "bn"] as const) {
    await context.clearCookies()
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto("/about", { waitUntil: "networkidle" })
    await context.addCookies([{ name: "economics-language", value: language, url: page.url() }])

    for (const theme of ["light", "dark"] as const) {
      await page.reload({ waitUntil: "networkidle" })
      await page.evaluate((value) => localStorage.setItem("economics-studies-theme", value), theme)
      await page.reload({ waitUntil: "networkidle" })
      await page.locator(".site-footer").scrollIntoViewIfNeeded()
      const copyrightText = language === "bn" ? `© ${thisYear} Economics Studies. সর্বস্বত্ব সংরক্ষিত।` : `© ${thisYear} Economics Studies. All rights reserved.`
      const copyright = page.locator(".site-footer span").filter({ hasText: copyrightText })
      await expect(copyright).toBeVisible()
      const trigger = page.locator(".site-footer").getByRole("button", { name: "Md Tanzimul Hasan Jim" })

      for (const width of widths) {
        await page.setViewportSize({ width, height: 800 })
        await trigger.click()
        const dialog = page.getByRole("dialog")
        await expect(dialog).toBeVisible()
        await expect(dialog).toContainText(language === "bn" ? "ফুল স্ট্যাক ওয়েব ডেভেলপার" : "Full Stack Web Developer")
        await expect(dialog.getByRole("link", { name: email })).toHaveAttribute("href", `mailto:${email}`)
        await expect(dialog.getByRole("link", { name: phone })).toHaveAttribute("href", `tel:${phone}`)
        await expect(dialog.getByRole("link", { name: language === "bn" ? "ইমেইল পাঠান" : "Send Email" })).toHaveAttribute("href", `mailto:${email}`)
        await expect(dialog.getByRole("link", { name: language === "bn" ? "কল করুন" : "Call Me" })).toHaveAttribute("href", `tel:${phone}`)
        const bounds = await dialog.boundingBox()
        expect(bounds).not.toBeNull()
        expect(bounds!.x).toBeGreaterThanOrEqual(0)
        expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width + 1)
        const documentWidth = await page.evaluate(() => document.documentElement.scrollWidth)
        expect(documentWidth, `footer overflow at ${width}px (${language}/${theme})`).toBeLessThanOrEqual(width + 1)

        if (language === "en" && theme === "light" && width === 320) {
          for (const key of ["Tab", "Tab", "Tab", "Tab", "Tab", "Tab", "Shift+Tab", "Shift+Tab", "Shift+Tab"]) {
            await page.keyboard.press(key)
            expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true)
          }
        }

        if (width === 1440 || width === 390) {
          await page.screenshot({ path: path.join(screenshotDir, `developer-${language}-${theme}-${width === 1440 ? "desktop" : "mobile"}.png`) })
        }

        if (language === "en" && theme === "light" && width === 1440) {
          if (browserName === "chromium") {
            const origin = new URL(page.url()).origin
            await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin })
          } else {
            // Firefox and WebKit do not expose Chromium's clipboard permission
            // names through Playwright. Keep the UI contract covered there;
            // Chromium below verifies the actual clipboard integration.
            await page.evaluate(() => {
              const writes: string[] = []
              Object.defineProperty(navigator, "clipboard", {
                configurable: true,
                value: { writeText: async (value: string) => { writes.push(value) } },
              })
              Object.defineProperty(window, "__qaClipboardWrites", { configurable: true, value: writes })
            })
          }
          await dialog.getByRole("button", { name: "Copy email address" }).click()
          if (browserName === "chromium") {
            await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(email)
          } else {
            await expect.poll(() => page.evaluate(() => (window as Window & { __qaClipboardWrites?: string[] }).__qaClipboardWrites)).toEqual([email])
          }
          await expect(dialog.getByRole("status")).toContainText("Email address copied")
          await dialog.getByRole("button", { name: "Copy phone number" }).click()
          if (browserName === "chromium") {
            await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(phone)
          } else {
            await expect.poll(() => page.evaluate(() => (window as Window & { __qaClipboardWrites?: string[] }).__qaClipboardWrites)).toEqual([email, phone])
          }
          await expect(dialog.getByRole("status")).toContainText("Phone number copied")
        }

        await page.keyboard.press("Escape")
        await expect(dialog).toBeHidden()
        await expect(trigger).toBeFocused()
      }

      await page.setViewportSize({ width: 390, height: 844 })
      await trigger.click()
      await expect(page.getByRole("dialog")).toBeVisible()
      await page.mouse.click(2, 2)
      await expect(page.getByRole("dialog")).toBeHidden()
    }
  }
})
