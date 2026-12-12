import assert from "node:assert/strict"
import test from "node:test"
import { getCatalogPage, parseCatalogPage } from "./catalog-pagination.ts"

test("catalog paging covers common catalog sizes without omissions or duplicates", () => {
  for (const total of [0, 4, 8, 9, 25, 50, 100]) {
    const source = Array.from({ length: total }, (_, index) => `item-${index}`)
    for (const pageSize of [4, 8]) {
      const collected = [...getCatalogPage(source, 0, pageSize).items]
      let offset = collected.length
      let page = getCatalogPage(source, offset, pageSize)
      while (page.hasMore) {
        collected.push(...page.items)
        offset += page.items.length
        page = getCatalogPage(source, offset, pageSize)
      }
      collected.push(...page.items)
      assert.deepEqual(collected, source, `total=${total}, pageSize=${pageSize}`)
      assert.equal(new Set(collected).size, total, `duplicates at total=${total}, pageSize=${pageSize}`)
    }
  }
})

test("catalog paging clamps request limits and offsets", () => {
  assert.deepEqual(parseCatalogPage(new URLSearchParams("limit=100&offset=-2")), { limit: 8, offset: 0 })
  assert.deepEqual(parseCatalogPage(new URLSearchParams("limit=4&offset=8")), { limit: 4, offset: 8 })
  assert.deepEqual(parseCatalogPage(new URLSearchParams("limit=invalid&offset=invalid")), { limit: 8, offset: 0 })
})
