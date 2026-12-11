/** Give mutable course-image uploads a new browser/CDN cache key after course edits. */
export function versionCourseArtworkUrl(image: string, version?: string | null) {
  if (!version || !image.startsWith("/api/course-images/")) return image
  try {
    const url = new URL(image, "https://economics-studies.invalid")
    url.searchParams.set("v", version)
    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return image
  }
}
