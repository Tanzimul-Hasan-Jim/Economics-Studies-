import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import test from "node:test"

const readSource = (path) => readFile(new URL(path, import.meta.url), "utf8")

test("shared BookCover preserves complete covers in a centered 2:3 frame", async () => {
  const source = await readSource("../components/book-cover.tsx")
  assert.match(source, /aspect-\[2\/3\]/)
  assert.match(source, /object-contain object-center/)
  assert.doesNotMatch(source, /className="object-cover"/)
})

test("book listings, detail pages and admin previews share BookCover", async () => {
  const [booksPage, courseCatalog, detailPage, adminEditor] = await Promise.all([
    readSource("../app/books/page.tsx"),
    readSource("../app/courses/page.tsx"),
    readSource("../app/books/[id]/page.tsx"),
    readSource("../components/admin-books-editor.tsx"),
  ])
  for (const source of [booksPage, courseCatalog, detailPage, adminEditor]) assert.match(source, /<BookCover\b/)
})

test("public book cards show only a wrapping title and gold selling price", async () => {
  const [listingInfo, booksPage, courseCatalog, detailPage] = await Promise.all([
    readSource("../components/book-listing-info.tsx"),
    readSource("../app/books/page.tsx"),
    readSource("../app/courses/page.tsx"),
    readSource("../app/books/[id]/page.tsx"),
  ])
  assert.match(listingInfo, /max-w-\[220px\].*justify-between/s)
  assert.match(listingInfo, /<h3 className="min-w-0 flex-1 break-words/)
  assert.ok(listingInfo.indexOf("<h3") < listingInfo.indexOf('<p className="shrink-0 whitespace-nowrap'), "title and price share a compact row")
  assert.match(listingInfo, /\[overflow-wrap:anywhere\]/)
  assert.match(listingInfo, /text-\[#A77B18\] dark:text-\[#D4AF57\]/)
  assert.match(booksPage, /<BookListingInfo\b/)
  assert.match(courseCatalog, /<BookListingInfo\b/)
  assert.doesNotMatch(booksPage, /data-testid="book-product-card"[^>]*aria-label=/)
  assert.doesNotMatch(courseCatalog, /data-testid="book-product-card"[^>]*aria-label=/)
  assert.doesNotMatch(booksPage, /<BookTitleBox\b|Buy book|Available to order|Currently unavailable/)
  assert.doesNotMatch(courseCatalog, /<BookTitleBox\b|Buy book|Available to order|Currently unavailable/)
  assert.match(detailPage, /book\.inStock/)
  assert.match(detailPage, /<BookPurchase\b/)
})

test("course thumbnails retain their independent landscape crop behavior", async () => {
  const source = await readSource("../components/course-artwork.tsx")
  assert.match(source, /aspect-video/)
  assert.match(source, /object-cover/)
})
