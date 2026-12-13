import assert from "node:assert/strict"
import test from "node:test"

import {
  generalNoticeInputSchema,
  isNoticeNew,
  noticeExternalLinkSchema,
  noticeUploadIntentSchema,
  publicNoticeOrder,
  publicNoticeWhere,
  createNoticeSlug,
  validateNoticeAssetSignature,
} from "./general-notices.ts"

const validNotice = {
  categorySlug: "general",
  titleEn: "Office schedule",
  summaryEn: "Updated opening hours",
  bodyEn: "The office opens at 10:00.",
  status: "DRAFT",
}

test("general notices require readable content and a valid category key", () => {
  assert.equal(generalNoticeInputSchema.safeParse(validNotice).success, true)
  assert.equal(generalNoticeInputSchema.safeParse({ ...validNotice, titleEn: "", titleBn: "নোটিশ" }).success, true)
  assert.equal(generalNoticeInputSchema.safeParse({ ...validNotice, categorySlug: "Not A Slug" }).success, false)
  assert.equal(generalNoticeInputSchema.safeParse({ ...validNotice, bodyEn: "", bodyBn: "" }).success, false)
  assert.equal(generalNoticeInputSchema.safeParse({ ...validNotice, untrusted: "extra" }).success, false)
})

test("scheduled publication and expiry dates must be coherent", () => {
  assert.equal(generalNoticeInputSchema.safeParse({ ...validNotice, status: "PUBLISHED", scheduledAt: "2030-01-01T12:00:00+06:00", expiresAt: "2030-01-01T11:00:00+06:00" }).success, false)
  assert.equal(generalNoticeInputSchema.safeParse({ ...validNotice, status: "PUBLISHED", scheduledAt: "2030-01-01T12:00:00+06:00", expiresAt: "2030-01-02T11:00:00+06:00" }).success, true)
  assert.equal(generalNoticeInputSchema.safeParse({ ...validNotice, status: "PUBLISHED", scheduledAt: "2020-01-01T12:00:00+06:00", expiresAt: "2020-01-02T11:00:00+06:00" }).success, false)
})

test("notice URLs preserve readable Bengali titles when no English title is provided", () => {
  assert.match(createNoticeSlug("পরীক্ষার সময়সূচি", "a1b2c3d4e5"), /^পরীক্ষার-সময়সূচি-a1b2c3d4e5$/u)
  assert.equal(createNoticeSlug("Exam Schedule", "a1b2c3d4e5"), "exam-schedule-a1b2c3d4e5")
})

test("external links only accept public HTTPS URLs and labeled links", () => {
  assert.equal(noticeExternalLinkSchema.safeParse({ labelEn: "Read more", labelBn: "", url: "https://example.org/notice" }).success, true)
  for (const url of ["http://example.org", "https://user:pass@example.org", "https://localhost/path", "javascript:alert(1)"]) {
    assert.equal(noticeExternalLinkSchema.safeParse({ labelEn: "Link", labelBn: "", url }).success, false, url)
  }
  assert.equal(noticeExternalLinkSchema.safeParse({ labelEn: "", labelBn: "", url: "https://example.org" }).success, false)
})

test("uploads enforce allowed MIME metadata and size limits", () => {
  assert.equal(noticeUploadIntentSchema.safeParse({ name: "notice.pdf", type: "application/pdf", size: 1024 }).success, true)
  assert.equal(noticeUploadIntentSchema.safeParse({ name: "large.pdf", type: "application/pdf", size: 4 * 1024 * 1024 + 1 }).success, false)
  assert.equal(noticeUploadIntentSchema.safeParse({ name: "script.svg", type: "image/svg+xml", size: 128 }).success, false)
})

test("uploaded content signatures must match the declared safe file type", () => {
  assert.equal(validateNoticeAssetSignature(Buffer.from("%PDF-1.7"), "application/pdf"), true)
  assert.equal(validateNoticeAssetSignature(Buffer.from("<script>"), "application/pdf"), false)
  assert.equal(validateNoticeAssetSignature(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), "image/png"), true)
  assert.equal(validateNoticeAssetSignature(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), "image/jpeg"), false)
})

test("public notice filters exclude drafts, future notices, expired notices, and inactive categories", () => {
  const where = publicNoticeWhere(new Date("2026-12-14T06:00:00.000Z"), "exam", "academic")
  assert.equal(where.status, "PUBLISHED")
  assert.equal(where.categorySlug, "academic")
  assert.deepEqual(where.category, { is: { isActive: true } })
  assert.equal(where.AND.length, 3)
  assert.deepEqual(where.AND[2].OR.map((field) => Object.keys(field)[0]), ["titleEn", "titleBn", "summaryEn", "summaryBn", "bodyEn", "bodyBn"])
})

test("pinned notices sort first without mutating input order and New respects its configured window", () => {
  const input = [
    { id: "old-pinned", isPinned: true, publishedAt: "2026-12-01T00:00:00Z", createdAt: "2026-12-01T00:00:00Z" },
    { id: "new", isPinned: false, publishedAt: "2026-12-13T00:00:00Z", createdAt: "2026-12-13T00:00:00Z" },
    { id: "recent-pinned", isPinned: true, publishedAt: "2026-12-14T00:00:00Z", createdAt: "2026-12-14T00:00:00Z" },
  ]
  assert.deepEqual(publicNoticeOrder(input).map((item) => item.id), ["recent-pinned", "old-pinned", "new"])
  assert.equal(input[0].id, "old-pinned")
  assert.equal(isNoticeNew("2026-12-08T00:00:00Z", new Date("2026-12-14T00:00:00Z"), 7), true)
  assert.equal(isNoticeNew("2026-12-06T00:00:00Z", new Date("2026-12-14T00:00:00Z"), 7), false)
  assert.equal(isNoticeNew("2026-12-15T00:00:00Z", new Date("2026-12-14T00:00:00Z"), 7), false)
})
