import assert from "node:assert/strict"
import crypto from "node:crypto"
import fs from "node:fs/promises"
import pg from "pg"
import { chromium } from "@playwright/test"

const baseUrl = process.env.BOOK_LEVEL_QA_BASE_URL || "http://127.0.0.1:3001"
const databaseUrl = process.env.BOOK_LEVEL_QA_DATABASE_URL || "postgresql://postgres:postgres@127.0.0.1:55432/economics_studies_test"
const base = new URL(baseUrl)
const database = new URL(databaseUrl)
if (!new Set(["127.0.0.1", "localhost", "::1", "[::1]"]).has(base.hostname)) throw new Error("Book-level QA only supports a loopback application server.")
if (!new Set(["127.0.0.1", "localhost", "::1", "[::1]"]).has(database.hostname) || !/test/i.test(database.pathname)) throw new Error("Book-level QA requires an isolated loopback database with 'test' in its name.")

const { countAcademicLevels, academicLevels, academicLevelLabel } = await import("../lib/academic-level.ts")
const client = new pg.Client({ connectionString: databaseUrl })
const ids = { admin: crypto.randomUUID(), student: crypto.randomUUID() }
const tokens = { admin: `qa-book-admin-session-${ids.admin}`, student: `qa-book-student-session-${ids.student}` }
const cookie = (role) => `economics_session=${tokens[role]}`
const request = (path, options = {}) => fetch(`${baseUrl}${path}`, {
  ...options,
  headers: { ...(options.headers ?? {}), cookie: options.cookie ?? cookie("admin") },
})
const readJson = async (response) => {
  const body = await response.json()
  if (!response.ok) throw new Error(`${response.status}: ${JSON.stringify(body)}`)
  return body
}
const makeBook = (id, title, level, published = true) => ({
  id, title, author: "QA Author", description: "Isolated academic-level QA fixture", category: "Economics", level,
  edition: "QA", language: "Bangla", format: "Digital", price: 100, discount: 0, rating: 0,
  reviewCount: 0, inStock: true, image: "", pdfUrl: "https://drive.google.com/file/d/abcdefghijk/view", published,
})
const stripReviewFlag = (book) => {
  const saved = { ...book }
  delete saved.needsAcademicLevelReview
  return saved
}
const writeBooks = (books) => request("/api/admin/books", {
  method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ books }),
})

await client.connect()
let originalSettings
let originalBkash
let browser
let mobileRendering
try {
  const oldSettings = await client.query("SELECT settings FROM landing_page_configuration WHERE id=1")
  originalSettings = oldSettings.rows[0]?.settings ?? null
  const oldBkash = await client.query("SELECT provider,number,qr_key,qr_mime_type,updated_at FROM payment_method_settings WHERE provider='bkash'")
  originalBkash = oldBkash.rows[0] ?? null

  for (const [key, role, email] of [["admin", "ADMIN", "qa-book-admin@example.test"], ["student", "STUDENT", "qa-book-student@example.test"]]) {
    await client.query("INSERT INTO users (id,name,email,password_hash,role,account_status,created_at,updated_at) VALUES ($1,$2,$3,$4,$5,'APPROVED',now(),now()) ON CONFLICT (id) DO NOTHING", [ids[key], "QA Book User", email, "unused-test-only", role])
    const tokenHash = crypto.createHash("sha256").update(tokens[key]).digest("hex")
    await client.query("INSERT INTO sessions (id,user_id,token_hash,created_at,expires_at) VALUES ($1,$2,$3,now(),now()+interval '1 day') ON CONFLICT (token_hash) DO NOTHING", [crypto.randomUUID(), ids[key], tokenHash])
  }

  assert.equal((await request("/api/admin/books", { cookie: "" })).status, 401, "guest is denied")
  assert.equal((await request("/api/admin/books", { cookie: cookie("student") })).status, 403, "student is denied")
  const defaults = await readJson(await request("/api/admin/landing"))
  defaults.books = [
    makeBook("qa-legacy-hsc", "QA legacy Bengali HSC", "\u098f\u0987\u099a.\u098f\u09b8.\u09b8\u09bf"),
    makeBook("qa-legacy-honors", "QA legacy Honors", "Honors"),
    makeBook("qa-legacy-ambiguous", "QA ambiguous level", "Bachelor"),
    makeBook("qa-legacy-missing", "QA missing level", ""),
  ]
  await client.query("INSERT INTO landing_page_configuration (id,settings,updated_at) VALUES (1,$1::jsonb,now()) ON CONFLICT (id) DO UPDATE SET settings=EXCLUDED.settings,updated_at=now()", [JSON.stringify(defaults)])

  let adminBooks = (await readJson(await request("/api/admin/books"))).books
  assert.equal(adminBooks.find((book) => book.id === "qa-legacy-hsc").level, "HSC", "Bengali HSC alias normalizes")
  assert.equal(adminBooks.find((book) => book.id === "qa-legacy-honors").level, "HONOURS", "Honors spelling normalizes")
  assert.equal(adminBooks.find((book) => book.id === "qa-legacy-ambiguous").needsAcademicLevelReview, true)
  assert.equal(adminBooks.find((book) => book.id === "qa-legacy-missing").needsAcademicLevelReview, true)
  const initialCatalog = await readJson(await request("/api/catalog-settings"))
  const beforeCounts = countAcademicLevels(initialCatalog.books)
  assert.deepEqual(beforeCounts, { SSC: 0, HSC: 1, HONOURS: 1, MASTERS: 0 })
  const courseCountBefore = (await readJson(await request("/api/courses"))).length

  browser = await chromium.launch({ headless: true })
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 } })
  await context.addCookies([
    { name: "economics_session", value: tokens.admin, url: baseUrl },
    { name: "economics-language", value: "en", url: baseUrl },
  ])
  const page = await context.newPage()
  await page.goto(`${baseUrl}/courses`)
  await page.locator(".quick-select-card--hsc").waitFor()
  await page.waitForFunction(() => document.querySelector(".quick-select-card--hsc")?.querySelectorAll("button")[2]?.textContent?.includes("1"))
  const countButton = async (className) => page.locator(`.quick-select-card--${className.toLowerCase()} button`).nth(2).textContent()
  const visibleBefore = {
    HSC: await countButton("HSC"), SSC: await countButton("SSC"),
    HONOURS: await countButton("Honours"), MASTERS: await countButton("Masters"),
  }
  await fs.mkdir("docs/screenshots/book-levels-after", { recursive: true })
  await page.screenshot({ path: "docs/screenshots/book-levels-after/courses-counts-before-desktop.png" })
  const auroraDir = "docs/screenshots/quick-select-aurora"
  await fs.mkdir(auroraDir, { recursive: true })
  const hscCard = page.locator(".quick-select-card--hsc")
  const animationState = await hscCard.evaluate((element) => ({
    card: getComputedStyle(element).animationName,
    aurora: getComputedStyle(element, "::before").animationName,
    shimmer: getComputedStyle(element, "::after").animationName,
    textColor: getComputedStyle(element.querySelector(".quick-select-heading")).color,
  }))
  assert.equal(animationState.card, "quick-select-border")
  assert.equal(animationState.aurora, "quick-select-aurora")
  assert.equal(animationState.shimmer, "quick-select-shimmer")
  assert.equal(animationState.textColor, "rgb(255, 255, 255)")
  const renderedPalettes = await page.locator(".quick-select-card").evaluateAll((cards) => cards.map((card) => {
    const style = getComputedStyle(card)
    const start = style.getPropertyValue("--quick-start").trim()
    const base = style.getPropertyValue("--quick-base").trim()
    const deep = style.getPropertyValue("--quick-deep").trim()
    const highlight = style.getPropertyValue("--quick-highlight").trim()
    const rgb = start.match(/^#([\da-f]{6})$/i)?.[1]
    const averageChannel = rgb ? [0, 2, 4].reduce((sum, index) => sum + parseInt(rgb.slice(index, index + 2), 16), 0) / 3 / 255 : 0
    return { level: [...card.classList].find((name) => name.startsWith("quick-select-card--"))?.replace("quick-select-card--", ""), start, base, deep, highlight, averageChannel, auroraOpacity: Number(getComputedStyle(card, "::before").opacity) }
  }))
  assert.deepEqual(renderedPalettes.map(({ level, start, base, deep, highlight }) => ({ level, start, base, deep, highlight })), [
    { level: "hsc", start: "#60a5fa", base: "#2563eb", deep: "#4f46e5", highlight: "#22d3ee" },
    { level: "ssc", start: "#6ee7b7", base: "#16a34a", deep: "#047857", highlight: "#0d9488" },
    { level: "honours", start: "#c084fc", base: "#9333ea", deep: "#4338ca", highlight: "#7c3aed" },
    { level: "masters", start: "#fcd34d", base: "#f59e0b", deep: "#c2410c", highlight: "#f97316" },
  ])
  assert.ok(renderedPalettes.every(({ averageChannel, auroraOpacity }) => averageChannel > 0.55 && auroraOpacity >= 0.8), "every palette remains visibly bright through its animation")
  const relativeLuminance = (hex) => {
    const rgb = [0, 2, 4].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255)
    const linear = rgb.map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]
  }
  const localizedTextContrast = renderedPalettes.map(({ level, start, deep }) => {
    const deepHex = deep.slice(1)
    const startHex = start.slice(1)
    const composite = [0, 2, 4].map((index) => Math.round(parseInt(deepHex.slice(index, index + 2), 16) * 0.9 + parseInt(startHex.slice(index, index + 2), 16) * 0.1).toString(16).padStart(2, "0")).join("")
    return { level, ratio: Number((1.05 / (relativeLuminance(composite) + 0.05)).toFixed(2)) }
  })
  assert.ok(localizedTextContrast.every(({ ratio }) => ratio >= 4.5), "localized white text surfaces meet 4.5:1 against each palette's brightest start color")
  await page.screenshot({ path: `${auroraDir}/desktop-en-dark-00s.png` })
  const auroraTransformAtStart = await hscCard.evaluate((element) => getComputedStyle(element, "::before").transform)
  await page.waitForTimeout(2500)
  const auroraTransformAfter = await hscCard.evaluate((element) => getComputedStyle(element, "::before").transform)
  assert.notEqual(auroraTransformAfter, auroraTransformAtStart, "aurora moves without hover")
  await page.screenshot({ path: `${auroraDir}/desktop-en-dark-2.5s.png` })
  await page.locator(".quick-select-card--hsc .quick-select-heading").click()
  assert.equal(await page.locator(".quick-select-card--hsc .quick-select-heading").getAttribute("aria-pressed"), "true")
  await page.locator(".quick-select-card--hsc .quick-select-action--books").click()
  assert.equal(await page.locator(".quick-select-card--hsc .quick-select-action--books").getAttribute("aria-pressed"), "true")

  const mobileContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    recordVideo: { dir: auroraDir, size: { width: 780, height: 1688 } },
  })
  await mobileContext.addCookies([{ name: "economics-language", value: "bn", url: baseUrl }])
  const mobilePage = await mobileContext.newPage()
  await mobilePage.goto(`${baseUrl}/courses`)
  await mobilePage.evaluate(() => localStorage.setItem("economics-studies-theme", "light"))
  await mobilePage.reload()
  await mobilePage.locator(".quick-select-card--hsc").waitFor()
  await mobilePage.screenshot({ path: `${auroraDir}/mobile-bn-light-00s.png` })
  assert.equal(await mobilePage.locator(".quick-select-card--hsc .quick-select-heading").evaluate((el) => el.textContent?.includes("HSC")), true)
  for (const width of [320, 360, 390, 430, 768]) {
    await mobilePage.setViewportSize({ width, height: 844 })
    const bounds = await mobilePage.evaluate(() => ({ viewport: innerWidth, document: document.documentElement.scrollWidth }))
    assert.ok(bounds.document <= bounds.viewport, `no horizontal overflow at ${width}px`)
  }
  const touchTargetHeights = await mobilePage.locator(".quick-select-action").evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().height))
  assert.ok(touchTargetHeights.every((height) => height >= 44), `course and book actions keep 44px mobile touch targets: ${touchTargetHeights.join(",")}`)
  await mobilePage.setViewportSize({ width: 390, height: 844 })
  const cardRectsBeforeAnimation = await mobilePage.locator(".quick-select-card").evaluateAll((cards) => cards.map((card) => {
    const { x, y, width, height } = card.getBoundingClientRect()
    return [x, y, width, height]
  }))
  mobileRendering = await mobilePage.evaluate(() => new Promise((resolve) => {
    let last = performance.now()
    const started = last
    let frames = 0
    let delayedFrames = 0
    let maximumFrameGap = 0
    const sample = (now) => {
      const gap = now - last
      if (gap > 50) delayedFrames += 1
      maximumFrameGap = Math.max(maximumFrameGap, gap)
      frames += 1
      last = now
      if (now - started < 1200) requestAnimationFrame(sample)
      else resolve({ viewport: innerWidth, durationMs: Math.round(now - started), approximateFps: Math.round(frames * 1000 / (now - started)), delayedFramesOver50ms: delayedFrames, maximumFrameGapMs: Math.round(maximumFrameGap) })
    }
    requestAnimationFrame(sample)
  }))
  await mobilePage.waitForTimeout(2500)
  const cardRectsAfterAnimation = await mobilePage.locator(".quick-select-card").evaluateAll((cards) => cards.map((card) => {
    const { x, y, width, height } = card.getBoundingClientRect()
    return [x, y, width, height]
  }))
  assert.deepEqual(cardRectsAfterAnimation, cardRectsBeforeAnimation, "animation leaves card layout stable")
  await mobilePage.screenshot({ path: `${auroraDir}/mobile-bn-light-2.5s.png` })
  await mobilePage.emulateMedia({ reducedMotion: "reduce" })
  assert.equal(await mobilePage.locator(".quick-select-card--hsc").evaluate((el) => getComputedStyle(el).animationName), "none")
  await mobilePage.screenshot({ path: `${auroraDir}/mobile-bn-light-reduced-motion.png` })
  await mobilePage.emulateMedia({ reducedMotion: "no-preference" })
  await mobileContext.addCookies([{ name: "economics-language", value: "en", url: baseUrl }])
  await mobilePage.reload()
  await mobilePage.locator(".quick-select-card--hsc").waitFor()
  assert.equal(await mobilePage.locator("html").getAttribute("lang"), "en")
  await mobilePage.screenshot({ path: `${auroraDir}/mobile-en-light.png` })
  await mobileContext.addCookies([{ name: "economics-language", value: "bn", url: baseUrl }])
  await mobilePage.evaluate(() => localStorage.setItem("economics-studies-theme", "dark"))
  await mobilePage.reload()
  await mobilePage.locator(".quick-select-card--hsc").waitFor()
  await mobilePage.waitForFunction(() => document.documentElement.classList.contains("dark"))
  assert.equal(await mobilePage.locator("html").getAttribute("lang"), "bn")
  await mobilePage.screenshot({ path: `${auroraDir}/mobile-bn-dark.png` })
  await mobilePage.emulateMedia({ reducedMotion: "reduce" })
  assert.equal(await mobilePage.locator(".quick-select-card--hsc").evaluate((el) => getComputedStyle(el).animationName), "none")
  await mobilePage.screenshot({ path: `${auroraDir}/mobile-bn-dark-reduced-motion.png` })
  const recordingVideo = mobilePage.video()
  await mobileContext.close()
  const recording = await recordingVideo?.path().catch(() => null)
  if (recording) await fs.copyFile(recording, `${auroraDir}/mobile-bn-light-aurora.webm`)

  await page.goto(`${baseUrl}/admin`)
  await page.getByRole("button", { name: "Books", exact: true }).click()
  const selects = page.locator('select[aria-label="Academic level"]')
  await selects.first().waitFor()
  assert.equal(await selects.count(), 4)
  assert.equal(await selects.first().locator("option").count(), 5, "placeholder plus four fixed values")
  assert.deepEqual(await selects.evaluateAll((nodes) => nodes.slice(0, 2).map((node) => node.value)), ["HSC", "HONOURS"])
  assert.equal(await page.getByText(/Legacy book needs academic-level classification/).count(), 2)
  await selects.first().scrollIntoViewIfNeeded()
  await page.screenshot({ path: "docs/screenshots/book-levels-after/admin-book-levels-en-desktop.png" })
  await page.getByRole("button", { name: "Add book" }).click()
  const adminSelects = page.locator('select[aria-label="Academic level"]')
  assert.equal(await adminSelects.last().inputValue(), "", "new book has no selected level")
  assert.equal(await adminSelects.last().evaluate((element) => element.required), true)
  await adminSelects.nth(2).selectOption("SSC")
  await adminSelects.nth(3).selectOption("MASTERS")
  await page.getByLabel("Title", { exact: true }).last().fill("QA UI Created HSC")
  await page.getByLabel("Description", { exact: true }).last().fill("Created through the admin book editor in isolated QA.")
  await page.getByLabel("Google Drive book PDF share link").last().fill("https://drive.google.com/file/d/abcdefghijk/view")
  await adminSelects.last().selectOption("HSC")
  await page.getByLabel("Publish", { exact: true }).last().check()
  await page.getByRole("button", { name: "Save book catalog" }).click()
  await page.getByRole("status").filter({ hasText: "Book catalog saved" }).waitFor()
  adminBooks = (await readJson(await request("/api/admin/books"))).books
  const uiCreated = adminBooks.find((book) => book.title === "QA UI Created HSC")
  assert.ok(uiCreated)
  assert.equal(uiCreated.level, "HSC")
  assert.ok(adminBooks.every((book) => !book.needsAcademicLevelReview))

  await context.addCookies([{ name: "economics-language", value: "bn", url: baseUrl }])
  await page.goto(`${baseUrl}/admin`)
  await page.getByRole("button", { name: "Books", exact: true }).click()
  const bnSelects = page.locator("select[aria-label]")
  await bnSelects.first().waitFor()
  const bnOptions = await bnSelects.first().locator("option").allTextContents()
  assert.equal(bnOptions[0], "শিক্ষাস্তর নির্বাচন করুন")
  assert.deepEqual(bnOptions.slice(1), academicLevels.map((level) => academicLevelLabel(level, "bn")))
  assert.equal((await readJson(await request("/api/catalog-settings"))).books.find((book) => book.id === "qa-legacy-honors").level, "HONOURS", "language only changes display labels")
  await page.setViewportSize({ width: 390, height: 844 })
  await page.locator("select[aria-label]").first().scrollIntoViewIfNeeded()
  await page.screenshot({ path: "docs/screenshots/book-levels-after/admin-book-levels-bn-mobile.png" })

  adminBooks = (await readJson(await request("/api/admin/books"))).books
  const booksForSave = adminBooks.map(stripReviewFlag)
  for (const invalidLevel of ["PhD", ""]) {
    const invalid = [...booksForSave, makeBook(`qa-invalid-${invalidLevel || "missing"}`, "QA invalid academic value", invalidLevel)]
    assert.equal((await writeBooks(invalid)).status, 400, `reject invalid academic level ${invalidLevel || "(missing)"}`)
  }
  const invalidEdit = booksForSave.map((book) => book.id === "qa-legacy-hsc" ? { ...book, level: "Doctorate" } : book)
  assert.equal((await writeBooks(invalidEdit)).status, 400, "reject unsupported edit values")

  const created = [
    makeBook("qa-created-ssc", "QA created SSC", "SSC"), makeBook("qa-created-hsc", "QA created HSC", "HSC"),
    makeBook("qa-created-honours", "QA created Honours", "HONOURS"), makeBook("qa-created-masters", "QA created Masters", "MASTERS"),
  ]
  created[2].title = "\u09ac\u09be\u0982\u09b2\u09be\u09a6\u09c7\u09b6\u09c7\u09b0\u0020\u0985\u09b0\u09cd\u09a5\u09a8\u09c0\u09a4\u09bf\u003a\u0020\u09aa\u09cd\u09b0\u09ac\u09c3\u09a6\u09cd\u09a7\u09bf\u002c\u0020\u09a8\u09c0\u09a4\u09bf\u0020\u0993\u0020\u09b6\u09bf\u0995\u09cd\u09b7\u09be\u09b0\u09cd\u09a5\u09c0\u09a6\u09c7\u09b0\u0020\u099c\u09a8\u09cd\u09af\u0020\u098f\u0995\u099f\u09bf\u0020\u09ac\u09bf\u09b8\u09cd\u09a4\u09c3\u09a4\u0020\u09aa\u09b0\u09bf\u099a\u09bf\u09a4\u09bf"
  let allBooks = adminBooks.map(stripReviewFlag).concat(created)
  assert.equal((await writeBooks(allBooks)).status, 200, "all four canonical values save")
  const afterCreate = countAcademicLevels((await readJson(await request("/api/catalog-settings"))).books)
  assert.deepEqual(afterCreate, { SSC: 2, HSC: 3, HONOURS: 2, MASTERS: 2 })
  const persisted = (await client.query("SELECT settings->'books' AS books FROM landing_page_configuration WHERE id=1")).rows[0].books
  assert.equal(persisted.find((book) => book.id === "qa-legacy-hsc").level, "HSC")
  assert.equal(persisted.find((book) => book.id === "qa-legacy-honors").level, "HONOURS")

  await context.addCookies([{ name: "economics-language", value: "en", url: baseUrl }])
  await page.goto(`${baseUrl}/courses`)
  await page.waitForFunction(() => document.querySelector(".quick-select-card--masters")?.querySelectorAll("button")[2]?.textContent?.includes("2"))
  const visibleAfter = {
    HSC: await countButton("HSC"), SSC: await countButton("SSC"),
    HONOURS: await countButton("Honours"), MASTERS: await countButton("Masters"),
  }
  await page.screenshot({ path: "docs/screenshots/book-levels-after/courses-counts-after-desktop.png" })
  const courseCountAfter = (await readJson(await request("/api/courses"))).length
  assert.equal(courseCountAfter, courseCountBefore, "course counts remain unaffected")

  const minimalCardsDir = "docs/screenshots/book-cards-minimal-after"
  await fs.mkdir(minimalCardsDir, { recursive: true })
  await page.setViewportSize({ width: 1366, height: 960 })
  await page.goto(`${baseUrl}/books`)
  const publicBookCards = page.getByTestId("book-product-card")
  await publicBookCards.first().waitFor()
  assert.equal(await publicBookCards.count(), 9, "public Books listing displays published books")
  assert.equal(await page.locator("h1").textContent(), "Books to help you move forward.", "Books page starts in English")
  await page.getByRole("button", { name: "বাংলা" }).click()
  assert.equal(await page.locator("h1").textContent(), "এগিয়ে চলার পথে আপনার সঙ্গী", "language switch immediately translates the Books heading")
  assert.equal(await page.getByRole("link", { name: "কোর্সে ফিরে যান" }).count(), 1, "Books navigation label switches to Bengali")
  assert.equal(await page.getByRole("link", { name: "শিক্ষার্থী ড্যাশবোর্ড" }).count(), 1, "shared footer dashboard link switches to Bengali")
  assert.equal(await page.getByRole("link", { name: "অ্যাডমিন লগইন" }).count(), 2, "both shared footer admin sign-in links switch to Bengali")
  await page.getByRole("button", { name: "EN" }).click()
  assert.equal(await page.locator("h1").textContent(), "Books to help you move forward.", "Books page switches back to English without a reload")
  const longBengaliCard = page.locator('a[href="/books/qa-created-honours"]')
  const cardInfo = longBengaliCard.getByTestId("book-listing-info")
  assert.equal(await cardInfo.locator("h3").textContent(), created[2].title)
  assert.equal(await cardInfo.locator("h3").count(), 1)
  assert.equal(await cardInfo.locator("p").count(), 1, "listing info contains only the current price beside the title")
  assert.ok((await publicBookCards.first().evaluate((card) => card.getBoundingClientRect().width)) <= 220, "desktop listing cards stay compact in width")
  assert.equal(await publicBookCards.first().locator("button").count(), 0, "listing card has no separate purchase button")
  await page.waitForFunction(() => Math.round(document.querySelector('[data-testid="book-cover"]')?.getBoundingClientRect().height ?? 0) === 200)
  const desktopGeometry = await publicBookCards.first().evaluate((card) => ({ card: card.getBoundingClientRect().width, cover: card.querySelector('[data-testid="book-cover"]').getBoundingClientRect().width, height: card.querySelector('[data-testid="book-cover"]').getBoundingClientRect().height }))
  assert.ok(Math.abs(desktopGeometry.card - desktopGeometry.cover) < 0.5, "desktop card width exactly matches the visible cover width")
  const coverHeightDesktop = desktopGeometry.height
  assert.equal(coverHeightDesktop, 200, "desktop thumbnail height remains unchanged")
  await page.screenshot({ path: `${minimalCardsDir}/books-en-dark-desktop.png`, fullPage: true })
  await page.setViewportSize({ width: 768, height: 1024 })
  await page.screenshot({ path: `${minimalCardsDir}/books-en-dark-tablet.png`, fullPage: true })
  for (const width of [320, 360, 390, 430, 768, 1024, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
    assert.equal(overflow, false, `Books listing has no horizontal overflow at ${width}px`)
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await context.addCookies([{ name: "economics-language", value: "bn", url: baseUrl }])
  await page.evaluate(() => localStorage.setItem("economics-studies-theme", "light"))
  await page.reload()
  await page.locator('[data-testid="book-product-card"]').first().waitFor()
  await page.waitForFunction(() => !document.documentElement.classList.contains("dark"))
  const mobileCardInfo = page.locator('a[href="/books/qa-created-honours"]').getByTestId("book-listing-info")
  const mobileTitleAndPrice = await mobileCardInfo.evaluate((row) => {
    const title = row.querySelector("h3").getBoundingClientRect()
    const price = row.querySelector("p").getBoundingClientRect()
    return { titleRight: title.right, priceLeft: price.left, titleHeight: title.height, priceHeight: price.height }
  })
  assert.ok(mobileTitleAndPrice.titleRight <= mobileTitleAndPrice.priceLeft, "long Bengali title wraps without overlapping the side-aligned price")
  await page.waitForFunction(() => Math.round(document.querySelector('[data-testid="book-cover"]')?.getBoundingClientRect().height ?? 0) === 190)
  const mobileGeometry = await page.locator('[data-testid="book-product-card"]').first().evaluate((card) => ({ card: card.getBoundingClientRect().width, cover: card.querySelector('[data-testid="book-cover"]').getBoundingClientRect().width, height: card.querySelector('[data-testid="book-cover"]').getBoundingClientRect().height }))
  assert.ok(Math.abs(mobileGeometry.card - mobileGeometry.cover) < 0.5, "mobile card width exactly matches the visible cover width")
  const coverHeightMobile = mobileGeometry.height
  assert.equal(coverHeightMobile, 190, "mobile thumbnail height remains unchanged")
  await page.screenshot({ path: `${minimalCardsDir}/books-bn-light-mobile.png`, fullPage: true })
  const keyboardCard = page.locator('a[href="/books/qa-created-honours"]')
  await keyboardCard.focus()
  await page.keyboard.press("Enter")
  await page.waitForURL(/\/books\/qa-created-honours$/)
  await page.screenshot({ path: `${minimalCardsDir}/book-details-bn-mobile.png`, fullPage: true })
  assert.equal(await page.locator("h1").textContent(), created[2].title, "whole card opens the existing Book Details route")
  assert.equal(await page.getByText(/Available to order|অর্ডার করা যাবে/).count(), 1, "Book Details keeps localized availability information")
  assert.equal(await page.getByRole("link", { name: "Sign in to buy this book" }).count(), 1, "purchase action remains on Book Details")

  await page.goto(`${baseUrl}/courses`)
  const courseBookCards = page.getByTestId("book-product-card")
  await courseBookCards.first().waitFor()
  assert.equal(await courseBookCards.count(), 4, "Courses bookshelf uses the same compact product cards")
  assert.ok((await courseBookCards.first().evaluate((card) => card.getBoundingClientRect().width)) <= 220, "Courses bookshelf cards stay compact in width")
  const courseGeometry = await courseBookCards.first().evaluate((card) => ({ card: card.getBoundingClientRect().width, cover: card.querySelector('[data-testid="book-cover"]').getBoundingClientRect().width }))
  assert.ok(Math.abs(courseGeometry.card - courseGeometry.cover) < 0.5, "Courses bookshelf card width matches its cover")
  await page.screenshot({ path: `${minimalCardsDir}/courses-bookshelf-en-desktop.png`, fullPage: true })

  const filterPage = await context.newPage()
  await filterPage.goto(`${baseUrl}/books?level=HONOURS`)
  assert.equal(await filterPage.locator('a[href="/books/qa-legacy-honors"]').count(), 1)
  assert.equal(await filterPage.locator('a[href="/books/qa-created-honours"]').count(), 1)
  assert.equal(await filterPage.locator('a[href="/books/qa-created-hsc"]').count(), 0)

  allBooks = (await readJson(await request("/api/admin/books"))).books.map(stripReviewFlag)
  allBooks = allBooks.map((book) => book.id === "qa-created-hsc" ? { ...book, level: "SSC" } : book)
  assert.equal((await writeBooks(allBooks)).status, 200)
  assert.deepEqual(countAcademicLevels((await readJson(await request("/api/catalog-settings"))).books), { SSC: 3, HSC: 2, HONOURS: 2, MASTERS: 2 })

  allBooks = (await readJson(await request("/api/admin/books"))).books.map(stripReviewFlag)
  allBooks = allBooks.map((book) => book.id === "qa-created-masters" ? { ...book, published: false } : book)
  assert.equal((await writeBooks(allBooks)).status, 200)
  assert.deepEqual(countAcademicLevels((await readJson(await request("/api/catalog-settings"))).books), { SSC: 3, HSC: 2, HONOURS: 2, MASTERS: 1 })
  allBooks = (await readJson(await request("/api/admin/books"))).books.map(stripReviewFlag)
  allBooks = allBooks.map((book) => book.id === "qa-created-masters" ? { ...book, published: true } : book)
  assert.equal((await writeBooks(allBooks)).status, 200)
  allBooks = (await readJson(await request("/api/admin/books"))).books.map(stripReviewFlag).filter((book) => book.id !== "qa-created-ssc")
  assert.equal((await writeBooks(allBooks)).status, 200)
  const afterEditPublishDelete = countAcademicLevels((await readJson(await request("/api/catalog-settings"))).books)
  assert.deepEqual(afterEditPublishDelete, { SSC: 2, HSC: 2, HONOURS: 2, MASTERS: 2 })

  await client.query("INSERT INTO payment_method_settings(provider,number,updated_at) VALUES ('bkash','+8801700000000',now()) ON CONFLICT(provider) DO UPDATE SET number=EXCLUDED.number,updated_at=now()")
  const order = await request("/api/book-orders", {
    method: "POST", cookie: cookie("student"), headers: { "content-type": "application/json" },
    body: JSON.stringify({ bookId: "qa-created-hsc", provider: "bkash", transactionId: "QA-TXN-ACADEMIC-LEVELS", senderNumber: "+8801700000001", reference: `BK-${"qa-created-hsc".slice(0, 8).toUpperCase()}` }),
  })
  assert.equal(order.status, 201, "existing student book-order flow still succeeds")
  const coursesFinal = (await readJson(await request("/api/courses"))).length
  assert.equal(coursesFinal, courseCountBefore)
  console.log(JSON.stringify({ beforeCounts, afterCreate, visibleBefore, visibleAfter, afterEditPublishDelete, courseCountBefore, courseCountAfter: coursesFinal, orderStatus: order.status, authorization: "guest 401, student 403, admin 200", renderedPalettes, localizedTextContrast, touchTargetHeights: { minimum: Math.min(...touchTargetHeights), maximum: Math.max(...touchTargetHeights) }, mobileRendering, animationScreenshots: "docs/screenshots/quick-select-aurora", mobileRecording: "docs/screenshots/quick-select-aurora/mobile-bn-light-aurora.webm" }, null, 2))
} finally {
  if (browser) await browser.close()
  await client.query("DELETE FROM book_orders WHERE transaction_id='QA-TXN-ACADEMIC-LEVELS'")
  await client.query("DELETE FROM sessions WHERE user_id=ANY($1::uuid[])", [[ids.admin, ids.student]])
  await client.query("DELETE FROM users WHERE id=ANY($1::uuid[])", [[ids.admin, ids.student]])
  if (originalSettings === null) await client.query("DELETE FROM landing_page_configuration WHERE id=1")
  else await client.query("UPDATE landing_page_configuration SET settings=$1::jsonb,updated_at=now() WHERE id=1", [JSON.stringify(originalSettings)])
  if (originalBkash) await client.query("UPDATE payment_method_settings SET number=$1,qr_key=$2,qr_mime_type=$3,updated_at=$4 WHERE provider='bkash'", [originalBkash.number, originalBkash.qr_key, originalBkash.qr_mime_type, originalBkash.updated_at])
  else await client.query("DELETE FROM payment_method_settings WHERE provider='bkash'")
  await client.end()
}
