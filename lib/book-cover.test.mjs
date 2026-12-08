import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import test from "node:test"
import { getBookCoverDisplaySize } from "./book-cover-layout.ts"

const readSource = (path) => readFile(new URL(path, import.meta.url), "utf8")

test("shared BookCover preserves complete covers in a centered 2:3 frame", async () => {
  const source = await readSource("../components/book-cover.tsx")
  assert.match(source, /aspect-\[2\/3\]/)
  assert.match(source, /object-contain object-center/)
  assert.doesNotMatch(source, /className="object-cover"/)
})

test("visible cover dimensions retain the old contain sizing for portrait, square and landscape images", () => {
  const portrait = getBookCoverDisplaySize(400, 600, 200)
  assert.ok(Math.abs(portrait.width - 400 / 3) < 0.001 && portrait.height === 200)
  assert.deepEqual(getBookCoverDisplaySize(500, 500, 200), { width: 200, height: 200 })
  const landscape = getBookCoverDisplaySize(1600, 900, 200)
  assert.ok(Math.abs(landscape.width - 220) < 0.001 && Math.abs(landscape.height - 123.75) < 0.001)
})

test("book listings, detail pages and admin previews share BookCover", async () => {
  const [booksPage, courseCatalog, booksContent, productCard, detailPage, adminEditor] = await Promise.all([
    readSource("../app/books/page.tsx"),
    readSource("../app/courses/page.tsx"),
    readSource("../components/books-page-content.tsx"),
    readSource("../components/book-product-card.tsx"),
    readSource("../app/books/[id]/page.tsx"),
    readSource("../components/admin-books-editor.tsx"),
  ])
  for (const source of [productCard, detailPage, adminEditor]) assert.match(source, /<BookCover\b/)
  assert.match(booksPage, /<BooksPageContent\b/)
  for (const source of [booksContent, courseCatalog]) assert.match(source, /<BookProductCard\b/)
})

test("public book cards show only a wrapping title and gold selling price", async () => {
  const [listingInfo, productCard, booksContent, booksPage, courseCatalog, detailPage] = await Promise.all([
    readSource("../components/book-listing-info.tsx"),
    readSource("../components/book-product-card.tsx"),
    readSource("../components/books-page-content.tsx"),
    readSource("../app/books/page.tsx"),
    readSource("../app/courses/page.tsx"),
    readSource("../app/books/[id]/page.tsx"),
  ])
  assert.match(listingInfo, /justify-between/)
  assert.match(listingInfo, /<h3 className="min-w-0 flex-1 break-words/)
  assert.ok(listingInfo.indexOf("<h3") < listingInfo.indexOf('<p className="shrink-0 whitespace-nowrap'), "title and price share a compact row")
  assert.match(productCard, /getBookCoverDisplaySize/)
  assert.match(productCard, /style=\{\{ width: displaySize\.width \}\}/)
  assert.match(listingInfo, /\[overflow-wrap:anywhere\]/)
  assert.match(listingInfo, /text-\[#A77B18\] dark:text-\[#D4AF57\]/)
  assert.match(booksPage, /<BooksPageContent\b/)
  assert.match(booksContent, /useLanguage\(\)/)
  assert.match(booksContent, /t\("books\.title"\)/)
  assert.match(booksContent, /t\("books\.backToCourses"\)/)
  assert.match(booksContent, /demoTitles/)
  assert.match(courseCatalog, /<BookProductCard\b/)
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
