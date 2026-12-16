import { expect, test } from "@playwright/test"
import { mkdir } from "node:fs/promises"

const adminCookie = "local-qa-instructor-community-admin-session-only"

test("admin settings publish a complete instructor profile and verified community entry on local QA only", async ({ page, context, baseURL }) => {
  const host = new URL(baseURL!).hostname.toLowerCase()
  test.skip(!["localhost", "127.0.0.1", "::1", "[::1]"].includes(host), "This test writes synthetic settings and may run only against an isolated local QA app.")
  test.setTimeout(180_000)
  await context.addCookies([
    { name: "economics_session", value: adminCookie, url: baseURL! },
    { name: "economics-language", value: "en", url: baseURL! },
  ])

  const originalResponse = await page.request.get("/api/admin/landing")
  expect(originalResponse.ok()).toBeTruthy()
  const original = await originalResponse.json() as {
    [key: string]: unknown
    instructors: Array<{ id: string; [key: string]: unknown }>
    facebookCommunity: Array<{ id: string; [key: string]: unknown }>
  }
  const originalHasRealInstructor = original.instructors.some((item) => item.published === true && item.demo !== true)
  if (!originalHasRealInstructor) {
    await page.goto("/about", { waitUntil: "domcontentloaded" })
    await expect(page.getByText("Sample Economics Instructor (DEMO)", { exact: true })).toBeVisible()
    const demoPortrait = page.locator('section[aria-labelledby="instructors-title"] [role="img"]').first()
    await expect(demoPortrait).toBeVisible()
    const portraitBounds = await demoPortrait.boundingBox()
    expect(portraitBounds?.height).toBeGreaterThan(200)
    await expect(page.getByText("Demo Official Facebook Page (DEMO)", { exact: true })).toBeVisible()
    await mkdir("test-results", { recursive: true })
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" })
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.screenshot({ path: "test-results/qa-about-demo-desktop.png", fullPage: true })
  }
  const catalogResponse = await page.request.get("/api/courses")
  const catalog = await catalogResponse.json() as Array<{ id: string }>
  const qaCourse = catalog.find((course) => course.id === "qa-course-ssc")
  const booksResponse = await page.request.get("/api/catalog-settings")
  const bookCatalog = await booksResponse.json() as { books: Array<{ id: string }> }
  const qaBook = bookCatalog.books.find((book) => book.id === "qa-book-hsc")
  expect(qaCourse, "Synthetic QA course is missing; do not substitute production data.").toBeTruthy()
  expect(qaBook, "Synthetic QA book is missing; do not substitute production data.").toBeTruthy()

  const slug = "qa-instructor-profile"
  const instructor = {
    id: "qa-instructor-community-workflow",
    slug,
    nameEn: "QA Instructor Profile",
    nameBn: "কিউএ শিক্ষক পরিচিতি",
    alternateNamesEn: "QA Economics Teacher",
    alternateNamesBn: "কিউএ অর্থনীতি শিক্ষক",
    designationEn: "Economics Instructor",
    designationBn: "অর্থনীতি শিক্ষক",
    statementEn: "Synthetic local QA profile summary.",
    statementBn: "স্থানীয় কিউএ পরীক্ষার কৃত্রিম পরিচিতি।",
    qualificationsEn: "Synthetic QA qualification",
    qualificationsBn: "কিউএ শিক্ষাগত যোগ্যতা",
    institutionsEn: "Synthetic QA institution",
    institutionsBn: "কিউএ শিক্ষাপ্রতিষ্ঠান",
    experienceEn: "Synthetic QA teaching experience",
    experienceBn: "কিউএ শিক্ষকতার অভিজ্ঞতা",
    expertiseEn: "QA economics\nCourse testing",
    expertiseBn: "কিউএ অর্থনীতি\nকোর্স পরীক্ষা",
    biographyEn: "Synthetic professional biography used only in isolated browser testing.",
    biographyBn: "শুধু বিচ্ছিন্ন ব্রাউজার পরীক্ষায় ব্যবহৃত কৃত্রিম পেশাগত জীবনী।",
    achievementsEn: "Synthetic QA achievement",
    achievementsBn: "কিউএ অর্জন",
    courseIds: [qaCourse!.id],
    bookIds: [qaBook!.id],
    imageUrl: "",
    facebookUrl: "https://www.facebook.com/qa-instructor",
    email: "qa-instructor@example.invalid",
    whatsappUrl: "https://wa.me/8801000000000",
    contactConsent: false,
    published: true,
    featured: false,
    order: 9999,
  }
  const community = {
    id: "qa-facebook-page-workflow",
    externalId: "",
    type: "PAGE",
    nameEn: "QA Economics Page",
    nameBn: "কিউএ অর্থনীতি পেজ",
    descriptionEn: "Synthetic community listing for isolated QA.",
    descriptionBn: "বিচ্ছিন্ন কিউএ পরীক্ষার কৃত্রিম কমিউনিটি তথ্য।",
    url: "https://www.facebook.com/qa-economics-page",
    profileImageUrl: "",
    coverImageUrl: "",
    followerCount: null,
    memberCount: null,
    statisticsVerifiedAt: null,
    isPrivateGroup: false,
    featured: true,
    enabled: true,
    order: 9999,
  }
  const qaGroups = Array.from({ length: 5 }, (_, index) => ({
    id: `qa-facebook-group-workflow-${index + 1}`,
    externalId: "",
    type: "GROUP" as const,
    nameEn: `QA Economics Group ${index + 1}`,
    nameBn: "",
    descriptionEn: "Synthetic local QA group.",
    descriptionBn: "",
    url: `https://www.facebook.com/groups/qa-economics-${index + 1}`,
    profileImageUrl: "",
    coverImageUrl: "",
    followerCount: null,
    memberCount: null,
    statisticsVerifiedAt: null,
    isPrivateGroup: false,
    officiallyVerified: false,
    demo: false,
    featured: false,
    enabled: true,
    order: index + 1,
  }))

  try {
    const save = (payload: Record<string, unknown>) => page.request.put("/api/admin/landing", { data: payload })
    const draft = {
      ...original,
      instructorsEnabled: true,
      facebookCommunityEnabled: true,
      instructors: [...original.instructors.filter((item: { id: string }) => item.id !== instructor.id), instructor],
      facebookCommunity: [...original.facebookCommunity.filter((item: { id: string }) => !item.id.startsWith("qa-facebook-") && !item.id.startsWith("qa-facebook-group-workflow-")), community, ...qaGroups],
    }
    const saved = await save(draft)
    expect(saved.ok(), await saved.text()).toBeTruthy()

    await page.goto("/about", { waitUntil: "domcontentloaded" })
  await expect(page.getByRole("heading", { name: "Meet the Minds Behind BD Economics" })).toBeVisible()
    await expect(page.getByText("QA Instructor Profile", { exact: true }).first()).toBeVisible()
  await expect(page.getByRole("link", { name: "View Full Profile" })).toHaveAttribute("href", `/instructors/${slug}`)
  await expect(page.getByRole("heading", { name: "Stay Connected. Keep Learning." })).toBeVisible()
    await expect(page.getByText("QA Economics Page", { exact: true })).toBeVisible()
    for (const filter of ["All", "Pages", "Groups"]) await expect(page.getByRole("button", { name: filter, exact: true })).toBeVisible()
    await expect(page.getByText("QA Economics Group 1", { exact: true })).toBeVisible()
    await expect(page.getByText("QA Economics Group 5", { exact: true })).toHaveCount(0)
    await page.getByRole("button", { name: "View More Communities" }).click()
    await expect(page.getByText("QA Economics Group 5", { exact: true })).toBeVisible()
    await page.getByRole("button", { name: "Show Less" }).click()
    await expect(page.getByText("QA Economics Group 5", { exact: true })).toHaveCount(0)
    await page.getByRole("button", { name: "Groups", exact: true }).click()
    await expect(page.getByText("QA Economics Group 1", { exact: true })).toBeVisible()
    await expect(page.getByText("QA Economics Page", { exact: true })).toBeVisible()
    await page.getByRole("button", { name: "Pages", exact: true }).click()
    await expect(page.getByText("QA Economics Group 1", { exact: true })).toHaveCount(0)
    await expect(page.getByText("QA Economics Page", { exact: true })).toBeVisible()
    await page.getByRole("button", { name: "All", exact: true }).click()
    await mkdir("test-results", { recursive: true })
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" })
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.waitForTimeout(150)
    await page.screenshot({ path: "test-results/qa-about-community-desktop.png", fullPage: true })
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 844 })
      await page.evaluate(() => window.scrollTo(0, 0))
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy()
      if (width === 390) await page.screenshot({ path: "test-results/qa-about-community-mobile.png", fullPage: true })
    }
    await page.setViewportSize({ width: 1280, height: 800 })
  await expect(page.getByText("Sample Economics Instructor (DEMO)", { exact: true })).toHaveCount(0)
  await expect(page.getByText("Demo Official Facebook Page (DEMO)", { exact: true })).toHaveCount(0)

    await page.goto(`/instructors/${slug}`, { waitUntil: "domcontentloaded" })
    await expect(page.getByRole("heading", { name: "QA Instructor Profile" })).toBeVisible()
    await expect(page.getByText(/QA Economics Teacher · কিউএ অর্থনীতি শিক্ষক/)).toBeVisible()
    await expect(page.getByRole("heading", { name: "Academic qualifications" })).toBeVisible()
    await expect(page.getByText("Synthetic QA qualification")).toBeVisible()
    await expect(page.locator('a[href="/courses/qa-course-ssc"]')).toBeVisible()
    await expect(page.locator('a[href="/courses/qa-course-ssc#free-preview-heading"]')).toBeVisible()
    await expect(page.locator('a[href^="mailto:"]')).toHaveCount(0)
    await expect(page.locator('a[href*="facebook.com/qa-instructor"]')).toHaveCount(0)
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(`/instructors/${slug}$`))
    const jsonLd = await page.locator('script[type="application/ld+json"]').allTextContents()
    expect(jsonLd.some((text) => {
      const parsed = JSON.parse(text) as Array<{ "@type"?: string }> | { "@type"?: string }
      return (Array.isArray(parsed) ? parsed : [parsed]).some((item) => item?.["@type"] === "ProfilePage")
    })).toBeTruthy()
    expect(jsonLd.join(" ")).toContain(`/instructors/${slug}#person`)
    expect(jsonLd.join(" ")).toContain("QA Economics Teacher")

    await page.goto("/books/qa-book-hsc", { waitUntil: "domcontentloaded" })
    await expect(page.getByRole("link", { name: /Meet the instructor associated with this book/ })).toHaveAttribute("href", `/instructors/${slug}`)

    const permitted = await save({ ...draft, instructors: draft.instructors.map((item: { id: string }) => item.id === instructor.id ? { ...item, contactConsent: true } : item) })
    expect(permitted.ok(), await permitted.text()).toBeTruthy()
    await page.goto(`/instructors/${slug}`, { waitUntil: "domcontentloaded" })
    await expect(page.locator('a[href="mailto:qa-instructor@example.invalid"]')).toBeVisible()
    await expect(page.locator('a[href="https://wa.me/8801000000000"]')).toBeVisible()

    const sitemapResponse = await page.request.get("/sitemap.xml")
    expect(sitemapResponse.ok()).toBeTruthy()
    expect(await sitemapResponse.text()).toContain(`/instructors/${slug}`)
    await mkdir("test-results", { recursive: true })
    await page.screenshot({ path: "test-results/qa-instructor-profile.png", fullPage: true })

    await page.getByRole("button", { name: "Switch to light mode" }).click()
    await context.addCookies([{ name: "economics-language", value: "bn", url: baseURL! }])
    await page.goto("/about", { waitUntil: "domcontentloaded" })
    await expect(page.locator("html")).toHaveAttribute("lang", "bn")
    expect(await page.locator("body").evaluate((body) => /[\u0980-\u09FF]/.test(body.textContent ?? ""))).toBeTruthy()
    await page.setViewportSize({ width: 390, height: 844 })
    await page.evaluate(() => window.scrollTo(0, 0))
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy()
    await page.screenshot({ path: "test-results/qa-about-community-mobile-bn-light.png", fullPage: true })
    await page.goto(`/instructors/${slug}`, { waitUntil: "domcontentloaded" })
    const localizedName = await page.getByRole("heading", { level: 1 }).innerText()
    expect(/[\u0980-\u09FF]/.test(localizedName)).toBeTruthy()
  } finally {
    const restored = await page.request.put("/api/admin/landing", { data: original })
    expect(restored.ok(), `Unable to restore original local QA settings: ${await restored.text()}`).toBeTruthy()
  }
})
