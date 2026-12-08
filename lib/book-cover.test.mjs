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

test("book cards use a wrapping title box with a theme-aware academic accent", async () => {
  const [titleBox, booksPage, courseCatalog] = await Promise.all([
    readSource("../components/book-title-box.tsx"),
    readSource("../app/books/page.tsx"),
    readSource("../app/courses/page.tsx"),
  ])
  assert.match(titleBox, /border-l-\[3px\] border-l-\[#D4AF57\]/)
  assert.match(titleBox, /dark:bg-\[#172538\]/)
  assert.match(titleBox, /overflow-wrap:anywhere/)
  assert.doesNotMatch(titleBox, /line-clamp|truncate|overflow-hidden/)
  assert.match(booksPage, /<BookTitleBox\b/)
  assert.match(courseCatalog, /<BookTitleBox\b/)
})

test("course thumbnails retain their independent landscape crop behavior", async () => {
  const source = await readSource("../components/course-artwork.tsx")
  assert.match(source, /aspect-video/)
  assert.match(source, /object-cover/)
})
