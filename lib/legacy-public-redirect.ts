const LEGACY_HOST = "economics-studies.vercel.app"
const CANONICAL_ORIGIN = "https://bdeconomics.com"
const PUBLIC_PATHS = new Set(["/", "/courses", "/books", "/about", "/home", "/notices"])

export function legacyPublicRedirect(host: string | null, method: string, pathname: string, search = "") {
  if (host?.toLowerCase().split(":", 1)[0] !== LEGACY_HOST) return null
  if (method !== "GET" && method !== "HEAD") return null
  if (!PUBLIC_PATHS.has(pathname)) return null
  const destinationPath = pathname === "/" ? "/courses" : pathname === "/home" ? "/about" : pathname
  return new URL(`${destinationPath}${search}`, CANONICAL_ORIGIN).toString()
}
