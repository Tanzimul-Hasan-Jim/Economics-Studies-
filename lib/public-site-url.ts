export function publicSiteUrl() {
  const configured = process.env.SITE_URL?.trim()
  const deploymentDomain = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()
  const candidate = configured || (deploymentDomain ? `https://${deploymentDomain}` : "https://economics-studies.vercel.app")
  try {
    const url = new URL(candidate)
    if (url.protocol === "https:" && !url.username && !url.password) return url.origin
  } catch {}
  return "https://economics-studies.vercel.app"
}
