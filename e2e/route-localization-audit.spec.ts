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
  const cspViolations: string[] = []
  page.on("pageerror", (error) => pageErrors.push(error.stack || error.message))
  await page.addInitScript(() => {
    const target = window as typeof window & { __reportOnlyCspViolations?: string[] }
    target.__reportOnlyCspViolations = []
    window.addEventListener("securitypolicyviolation", (event) => {
      if (event.disposition === "report") {
        const violation = `${event.violatedDirective}: ${event.blockedURI} (${event.sourceFile}:${event.lineNumber}:${event.columnNumber})`
        target.__reportOnlyCspViolations?.push(violation)
      }
    })
  })

  for (const language of ["en", "bn"] as const) {
    await context.clearCookies()
    await context.addCookies([{ name: "economics-language", value: language, url: baseURL! }])
    await page.setViewportSize({ width: 1366, height: 900 })
    for (const route of publicRoutes) {
      const response = await page.goto(route, { waitUntil: "networkidle" })
      expect(response?.status(), `${language.toUpperCase()} ${route}`).toBeLessThan(400)
      expect(response?.headers()["content-security-policy-report-only"]).toContain("object-src 'none'")
      expect(response?.headers()["content-security-policy"]).toBeUndefined()
      const routeCspViolations = await page.evaluate(() => (window as typeof window & { __reportOnlyCspViolations?: string[] }).__reportOnlyCspViolations ?? [])
      cspViolations.push(...routeCspViolations)
      await page.evaluate(() => {
        const target = window as typeof window & { __reportOnlyCspViolations?: string[] }
        target.__reportOnlyCspViolations = []
      })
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
      const response = await page.goto(route, { waitUntil: "networkidle" })
      expect(response?.status(), `${language.toUpperCase()} ${route}`).toBeLessThan(400)
      await expect(page.locator("body")).not.toBeEmpty()
      await expect(page.locator("html")).toHaveAttribute("lang", language)
      if (["/dashboard", "/dashboard/assignments", "/learn/qa-course-hsc", "/quizzes/qa-course-hsc/0"].includes(route)) {
        await page.screenshot({ path: path.join(evidence, `${route.slice(1).replaceAll("/", "-")}-${language}-desktop.png`), fullPage: true })
      }
    }

    await context.addCookies([{ name: "economics_session", value: adminCookie, url: baseURL! }])
    for (const route of ["/admin", "/admin/preview/courses", "/admin/preview/courses/qa-course-hsc"]) {
      const response = await page.goto(route, { waitUntil: "networkidle" })
      expect(response?.status(), `${language.toUpperCase()} ${route}`).toBeLessThan(400)
      await expect(page.locator("body")).not.toBeEmpty()
      await expect(page.locator("html")).toHaveAttribute("lang", language)
      if (route === "/admin/preview/courses") {
        await expect(page.getByRole("heading", { level: 1, name: language === "bn" ? /\p{Script=Bengali}/u : "Preview by course" })).toBeVisible()
        const backToAdmin = page.locator('main a[href="/admin"]')
        await expect(backToAdmin).toBeVisible()
        await expect(backToAdmin).toContainText(language === "bn" ? /\p{Script=Bengali}/u : "Back to admin")
        await expect(page.getByText(language === "bn" ? /\p{Script=Bengali}/u : "Published").first()).toBeVisible()
      }
      if (route === "/admin") {
        await page.screenshot({ path: path.join(evidence, `admin-route-${language}-desktop.png`), fullPage: true })
        await page.getByRole("button", { name: language === "bn" ? "অ্যাসাইনমেন্ট" : "Assignments" }).click()
        await expect(page.getByRole("heading", { name: language === "bn" ? "অ্যাসাইনমেন্ট তৈরি করুন" : "Create assignment" })).toBeVisible()
        await expect(page.getByRole("heading", { name: language === "bn" ? "শিক্ষার্থীদের জমা" : "Student submissions" })).toBeVisible()
        await page.getByRole("button", { name: language === "bn" ? "শিক্ষার্থী ও ভর্তি" : "Students & enrollments" }).click()
        await expect(page.getByRole("heading", { name: language === "bn" ? "কোর্সে ভর্তি" : "Course enrollments" })).toBeVisible()
        await expect(page.getByRole("combobox").first()).toHaveAccessibleName(language === "bn" ? "শিক্ষার্থী" : "Student")
        await expect(page.locator("select").first().locator('option[value=""]')).toHaveText(language === "bn" ? "শিক্ষার্থী বেছে নিন" : "Choose student")
        await page.getByRole("button", { name: language === "bn" ? "পেমেন্ট" : "Payments" }).click()
        await expect(page.getByRole("heading", { name: language === "bn" ? "পেমেন্ট পর্যালোচনা পদ্ধতি" : "Payment review mode" })).toBeVisible()
        await expect(page.getByRole("heading", { name: language === "bn" ? "পেমেন্ট অনুরোধ" : "Payment requests" })).toBeVisible()
        await expect(page.getByText(language === "bn" ? "এখনো কোনো সক্রিয় পেমেন্ট অনুরোধ নেই।" : "No active payment requests yet.").first()).toBeVisible()
        await page.screenshot({ path: path.join(evidence, `admin-payments-${language}-desktop.png`), fullPage: true })
        await page.getByRole("button", { name: language === "bn" ? "কোর্স" : "Courses", exact: true }).click()
        await page.getByRole("button", { name: language === "bn" ? "নতুন কোর্স তৈরি করুন" : "Create new course", exact: true }).click()
        await page.getByRole("link", { name: language === "bn" ? "পাঠ্যক্রম ও PDF নোট" : "Curriculum & PDF notes" }).click()
        await expect(page.getByRole("heading", { name: language === "bn" ? "সাপ্তাহিক / অধ্যায়ভিত্তিক কোর্স পরিকল্পনা" : "Weekly / chapter course plan" })).toBeVisible()
        await page.getByRole("button", { name: language === "bn" ? "অধ্যায় / সপ্তাহ যোগ করুন" : "Add chapter / week" }).click()
        await page.getByRole("button", { name: language === "bn" ? "কুইজ যোগ করুন" : "Add quiz" }).first().click()
        const imageStimulus = page.getByRole("checkbox", { name: language === "bn" ? "চিত্রভিত্তিক উদ্দীপক যোগ করুন" : "Add Image Stimulus / চিত্রভিত্তিক উদ্দীপক যোগ করুন" })
        await expect(imageStimulus).toBeVisible()
        await imageStimulus.check()
        const stimulusPanel = imageStimulus.locator("xpath=../..")
        await expect(stimulusPanel.getByPlaceholder(language === "bn" ? "Google Drive ছবির শেয়ার লিংক" : "Google Drive image sharing link")).toBeVisible()
        await expect(stimulusPanel.getByText(language === "bn" ? "শুধু ছবির URL সংরক্ষণ করা হবে।" : "Only the image URL is saved.")).toBeVisible()
        await expect(stimulusPanel.getByText(language === "bn" ? "সবার জন্য শেয়ার করা ছবি গোপন পরীক্ষার উপকরণ নয়।" : "Publicly shared images are not confidential examination assets.")).toBeVisible()
        await stimulusPanel.screenshot({ path: path.join(evidence, `admin-course-editor-stimulus-${language}-desktop.png`) })
        await page.screenshot({ path: path.join(evidence, `admin-course-editor-${language}-desktop.png`), fullPage: true })
        await page.getByRole("button", { name: language === "bn" ? /\u09AA\u09CD\u09B0\u09B6\u09BE\u09B8\u0995/ : "Admin profile" }).click()
        await expect(page.getByRole("heading", { name: language === "bn" ? /\u099A\u09CD\u09AF\u09BE\u09A8\u09C7\u09B2 \u09B2\u09CB\u0997\u09CB/ : "Channel logo" })).toBeVisible()
        await expect(page.getByRole("button", { name: language === "bn" ? /\u099A\u09CD\u09AF\u09BE\u09A8\u09C7\u09B2 \u09B2\u09CB\u0997\u09CB/ : "Upload channel logo" })).toBeVisible()
        await page.getByRole("button", { name: language === "bn" ? "\u09b9\u09bf\u09b0\u09cb \u09b6\u09cb\u0995\u09c7\u09b8" : "Hero showcase" }).click()
        await expect(page.getByRole("heading", { name: language === "bn" ? "\u09b2\u09cd\u09af\u09be\u09a8\u09cd\u09a1\u09bf\u0982 \u09aa\u09c7\u099c \u09b8\u09ae\u09cd\u09aa\u09be\u09a6\u09a8\u09be" : "Landing page editor" })).toBeVisible()
        await expect(page.getByRole("heading", { name: language === "bn" ? "\u09b2\u09cd\u09af\u09be\u09a8\u09cd\u09a1\u09bf\u0982 \u09aa\u09c7\u099c\u09c7\u09b0 \u09a6\u09cd\u09ac\u09bf\u09ad\u09be\u09b7\u09bf\u0995 \u09b2\u09c7\u0996\u09be" : "Bilingual landing page copy" })).toBeVisible()
        if (language === "bn") await expect(page.getByText("Use popular courses")).toHaveCount(0)
        await page.screenshot({ path: path.join(evidence, `admin-landing-editor-${language}-desktop.png`), fullPage: true })
      }
    }
  }

  const knownEvalProbe = (value: string) => value.startsWith("script-src: eval (") && value.includes("/_next/static/chunks/")
  expect(cspViolations.filter((value) => !knownEvalProbe(value)), "Unexpected CSP report-only violations").toEqual([])
  if (cspViolations.length) console.warn("CSP report-only recorded a bundled script eval capability probe; keep enforcement disabled until reviewed:", [...new Set(cspViolations)])
  expect(pageErrors, "Unhandled browser errors during route audit").toEqual([])
})
