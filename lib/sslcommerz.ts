import { externalSideEffectsAllowed } from "@/lib/runtime-safety"

const sandbox = () => process.env.SSLCOMMERZ_SANDBOX !== "false"

export function sslCommerzConfigured() {
  return externalSideEffectsAllowed() && Boolean(process.env.SSLCOMMERZ_STORE_ID?.trim() && process.env.SSLCOMMERZ_STORE_PASSWORD?.trim())
}

export function getSslCommerzSiteUrl() {
  const configuredUrl = process.env.SITE_URL?.trim()
  if (!configuredUrl) throw new Error("Set SITE_URL to your public HTTPS website address.")

  let url: URL
  try {
    url = new URL(configuredUrl)
  } catch {
    throw new Error("SITE_URL must be a valid public HTTPS website address.")
  }
  const hostname = url.hostname.toLowerCase()
  if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash ||
    hostname === "localhost" || hostname.endsWith(".localhost") || hostname.endsWith(".local") ||
    hostname === "127.0.0.1" || hostname === "[::1]") {
    throw new Error("Set SITE_URL to your public HTTPS website root; localhost and local addresses cannot receive payment callbacks.")
  }
  return url.origin
}

export function sslCommerzGatewayUrl() {
  return sandbox() ? "https://sandbox.sslcommerz.com/gwprocess/v4/api.php" : "https://securepay.sslcommerz.com/gwprocess/v4/api.php"
}

export function sslCommerzValidationUrl() {
  return sandbox() ? "https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php" : "https://securepay.sslcommerz.com/validator/api/validationserverAPI.php"
}

export async function validateSslCommerzTransaction(validationId: string) {
  if (!sslCommerzConfigured()) throw new Error("SSLCOMMERZ is not configured.")
  const url = new URL(sslCommerzValidationUrl())
  url.searchParams.set("val_id", validationId)
  url.searchParams.set("store_id", process.env.SSLCOMMERZ_STORE_ID!)
  url.searchParams.set("store_passwd", process.env.SSLCOMMERZ_STORE_PASSWORD!)
  url.searchParams.set("format", "json")
  const response = await fetch(url, { signal: AbortSignal.timeout(15_000), cache: "no-store" })
  if (!response.ok) throw new Error(`SSLCOMMERZ validation returned HTTP ${response.status}.`)
  return await response.json() as {
    status?: string
    tran_id?: string
    amount?: string
    currency?: string
    bank_tran_id?: string
    card_type?: string
    risk_level?: string
  }
}
