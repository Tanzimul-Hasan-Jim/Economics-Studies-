import { expect, test } from "@playwright/test"
import { mkdir } from "node:fs/promises"
import path from "node:path"

const adminCookie = "local-qa-admin-session-only"
const studentCookie = "local-qa-student-session-only"
const publicRoutes = [
  "/", "/about", "/courses", "/courses/qa-course-ssc", "/courses/qa-course-ssc/enroll",
  "/books", "/books/qa-book-hsc", "/assistant", "/login", "/signup", "/forgot-password",
  "/reset-password", "/live-updates",
]
const studentRoutes = [
  "/dashboard", "/dashboard/my-courses", "/dashboard/assignments", "/learn/qa-course-hsc",
  "/quizzes/qa-course-hsc/0", "/certificates/qa-course-hsc", "/leaderboard/qa-course-hsc", "/profile",
]

test("route localization audit: every app page renders in English and Bengali for its access role", async ({ page, context, baseURL }) => {
  test.setTimeout(180_000)
  const evidence = path.resolve("docs/screenshots/local-db-qa/routes")
  await mkdir(evidence, { recursive: true })
  const pageErrors: string[] = []
  page.on("pageerror", (error) => pageErrors.push(error.message))

  for (const language of ["en", "bn"] as const) {
    await context.clearCookies()
    await context.addCookies([{ name: "economics-language", value: language, url: baseURL! }])
    await page.setViewportSize({ width: 1366, height: 900 })
    for (const route of publicRoutes) {
      const response = await page.goto(route, { waitUntil: "domcontentloaded" })
      expect(response?.status(), `${language.toUpperCase()} ${route}`).toBeLessThan(400)
      await expect(page.locator("body")).not.toBeEmpty()
      await expect(page.locator("html")).toHaveAttribute("lang", language)
      if (route === "/learn/qa-course-hsc") {
        const questionPanel = page.locator('section[aria-labelledby="lesson-questions-title"]')
        await expect(questionPanel.locator("h3")).toContainText(language === "bn" ? /\p{Script=Bengali}/u : "Ask about this lesson")
        await expect(questionPanel.getByRole("button").first()).toContainText(language === "bn" ? /\p{Script=Bengali}/u : "Refresh")
      }
      if (["/", "/about", "/courses", "/books", "/assistant"].includes(route)) {
        await page.screenshot({ path: path.join(evidence, `${route === "/" ? "home" : route.slice(1).replaceAll("/", "-")}-${language}-desktop.png`), fullPage: true })
      }
    }

    await context.addCookies([{ name: "economics_session", value: studentCookie, url: baseURL! }])
    for (const route of studentRoutes) {
      const response = await page.goto(route, { waitUntil: "domcontentloaded" })
      expect(response?.status(), `${language.toUpperCase()} ${route}`).toBeLessThan(400)
      await expect(page.locator("body")).not.toBeEmpty()
      await expect(page.locator("html")).toHaveAttribute("lang", language)
      if (["/dashboard", "/dashboard/assignments", "/learn/qa-course-hsc", "/quizzes/qa-course-hsc/0"].includes(route)) {
        await page.screenshot({ path: path.join(evidence, `${route.slice(1).replaceAll("/", "-")}-${language}-desktop.png`), fullPage: true })
      }
    }

    await context.addCookies([{ name: "economics_session", value: adminCookie, url: baseURL! }])
    for (const route of ["/admin", "/admin/preview/courses", "/admin/preview/courses/qa-course-hsc"]) {
      const response = await page.goto(route, { waitUntil: "domcontentloaded" })
      expect(response?.status(), `${language.toUpperCase()} ${route}`).toBeLessThan(400)
      await expect(page.locator("body")).not.toBeEmpty()
      await expect(page.locator("html")).toHaveAttribute("lang", language)
      if (route === "/admin") await page.screenshot({ path: path.join(evidence, `admin-route-${language}-desktop.png`), fullPage: true })
    }
  }

  expect(pageErrors, "Unhandled browser errors during route audit").toEqual([])
})
