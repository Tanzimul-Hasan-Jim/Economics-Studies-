export const PUBLIC_CATALOG_PAGE_SIZE = 8
export const PUBLIC_CATALOG_MOBILE_PAGE_SIZE = 4

export type CatalogPage<T> = {
  items: T[]
  total: number
  offset: number
  limit: number
  hasMore: boolean
}

export function parseCatalogPage(search: URLSearchParams) {
  const requestedLimit = Number(search.get("limit"))
  const requestedOffset = Number(search.get("offset"))
  const limit = Number.isSafeInteger(requestedLimit) && requestedLimit > 0
    ? Math.min(requestedLimit, PUBLIC_CATALOG_PAGE_SIZE)
    : PUBLIC_CATALOG_PAGE_SIZE
  const offset = Number.isSafeInteger(requestedOffset) && requestedOffset >= 0
    ? Math.min(requestedOffset, 100_000)
    : 0
  return { offset, limit }
}

export function getCatalogPage<T>(items: readonly T[], offset: number, limit: number): CatalogPage<T> {
  const safeOffset = Number.isSafeInteger(offset) ? Math.max(0, offset) : 0
  const safeLimit = Number.isSafeInteger(limit) ? Math.max(1, Math.min(limit, PUBLIC_CATALOG_PAGE_SIZE)) : PUBLIC_CATALOG_PAGE_SIZE
  const pageItems = items.slice(safeOffset, safeOffset + safeLimit)
  return {
    items: pageItems,
    total: items.length,
    offset: safeOffset,
    limit: safeLimit,
    hasMore: safeOffset + pageItems.length < items.length,
  }
}
