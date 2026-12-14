import { absolutePublicUrl } from "./seo.ts"

function allowedProfileUrl(value: string, hosts: string[]) {
  try {
    const url = new URL(value)
    if (url.protocol !== "https:" || url.username || url.password || !hosts.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`))) return undefined
    return url.href
  } catch {
    return undefined
  }
}

export function buildSiteIdentityJsonLd(input: {
  siteUrl: string
  logoUrl?: string
  youtubeUrls?: string[]
  facebookUrls?: string[]
}) {
  const logo = absolutePublicUrl(input.logoUrl, input.siteUrl)
  const sameAs = [...new Set([
    ...(input.youtubeUrls ?? []).map((url) => allowedProfileUrl(url, ["youtube.com", "youtu.be"])),
    ...(input.facebookUrls ?? []).map((url) => allowedProfileUrl(url, ["facebook.com"])),
  ].filter((url): url is string => Boolean(url)))].sort()
  const organizationId = `${input.siteUrl}/#organization`

  return [
    {
      "@context": "https://schema.org",
      "@type": ["Organization", "EducationalOrganization"],
      "@id": organizationId,
      name: "BD Economics",
      url: input.siteUrl,
      description: "A Bangladesh-based economics learning platform offering structured courses, video lessons, practice and books for students.",
      areaServed: { "@type": "Country", name: "Bangladesh" },
      knowsAbout: ["Economics education", "SSC Economics", "HSC Economics", "Honours Economics", "Masters Economics", "Economics MCQ practice"],
      ...(logo ? { logo: { "@type": "ImageObject", url: logo } } : {}),
      ...(sameAs.length ? { sameAs } : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": `${input.siteUrl}/#website`,
      name: "BD Economics",
      url: input.siteUrl,
      inLanguage: ["en-BD", "bn-BD"],
      publisher: { "@id": organizationId },
    },
  ]
}
