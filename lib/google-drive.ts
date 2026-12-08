export type DriveAssetKind = "pdf" | "image"

const DRIVE_FILE_ID = /^[a-zA-Z0-9_-]{10,110}$/

export function parseGoogleDriveFileId(value: string): string | null {
  try {
    const url = new URL(value.trim())
    if (url.protocol !== "https:" || url.hostname.toLowerCase() !== "drive.google.com" || url.username || url.password || url.port) return null
    let fileId: string | null = null
    const pathMatch = url.pathname.match(/^\/file\/d\/([a-zA-Z0-9_-]{10,110})(?:\/view)?\/?$/)
    if (pathMatch) fileId = pathMatch[1]
    else if (url.pathname === "/open" || url.pathname === "/uc") fileId = url.searchParams.get("id")
    return fileId && DRIVE_FILE_ID.test(fileId) ? fileId : null
  } catch {
    return null
  }
}

export function googleDrivePreviewUrl(fileId: string) {
  return `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/preview`
}

export function googleDriveImageUrl(fileId: string, size = 1280) {
  return `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w${size}`
}

function isGoogleDeliveryHost(hostname: string) {
  const host = hostname.toLowerCase()
  return host === "drive.google.com" || host === "drive.usercontent.google.com" || host.endsWith(".googleusercontent.com")
}

function hasFileSignature(bytes: Uint8Array, kind: DriveAssetKind) {
  if (kind === "pdf") return new TextDecoder().decode(bytes.slice(0, 5)) === "%PDF-"
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return true
  if (bytes.length >= 8 && bytes[0] === 0x89 && new TextDecoder().decode(bytes.slice(1, 4)) === "PNG") return true
  return bytes.length >= 12 && new TextDecoder().decode(bytes.slice(0, 4)) === "RIFF" && new TextDecoder().decode(bytes.slice(8, 12)) === "WEBP"
}

export type DriveValidationResult = { ok: true } | { ok: false; reason: "unavailable" | "wrong_type" }

export async function verifyPublicDriveFile(fileId: string, kind: DriveAssetKind): Promise<DriveValidationResult> {
  if (!DRIVE_FILE_ID.test(fileId)) return { ok: false, reason: "unavailable" }
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 9000)
  try {
    let currentUrl = `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`
    let response: Response | undefined
    for (let redirects = 0; redirects <= 4; redirects += 1) {
      const url = new URL(currentUrl)
      if (!isGoogleDeliveryHost(url.hostname)) return { ok: false, reason: "unavailable" }
      response = await fetch(url, { headers: { Range: "bytes=0-63" }, redirect: "manual", signal: controller.signal, cache: "no-store" })
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("location")
        await response.body?.cancel()
        if (!location || redirects === 4) return { ok: false, reason: "unavailable" }
        currentUrl = new URL(location, url).toString()
        continue
      }
      break
    }
    if (!response?.ok || !isGoogleDeliveryHost(new URL(response.url || currentUrl).hostname)) {
      await response?.body?.cancel()
      return { ok: false, reason: "unavailable" }
    }
    const reader = response.body?.getReader()
    if (!reader) return { ok: false, reason: "unavailable" }
    const { value } = await reader.read()
    await reader.cancel()
    if (!value || !hasFileSignature(value, kind)) return { ok: false, reason: "wrong_type" }
    return { ok: true }
  } catch {
    return { ok: false, reason: "unavailable" }
  } finally {
    clearTimeout(timeout)
  }
}

export function googleDriveImageUrlFromShareLink(value: string) {
  const fileId = parseGoogleDriveFileId(value)
  return fileId ? googleDriveImageUrl(fileId) : null
}

export function isGoogleDriveImageShareLink(value: string) {
  return parseGoogleDriveFileId(value) !== null
}
