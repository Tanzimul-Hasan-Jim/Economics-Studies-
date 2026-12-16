import { absolutePublicUrl } from "./seo.ts"
import { googleDriveImageUrlFromShareLink } from "./google-drive.ts"
import type { InstructorProfile } from "./public-community.ts"

type Language = "en" | "bn"

function splitNames(value: string) {
  return value.split(/\r?\n/).map((name) => name.trim()).filter(Boolean)
}

export function instructorAlternateNames(profile: InstructorProfile) {
  const canonical = new Set([profile.nameEn, profile.nameBn].filter(Boolean).map((name) => name.toLocaleLowerCase("en")))
  const unique = new Map<string, string>()
  for (const name of [...splitNames(profile.alternateNamesEn), ...splitNames(profile.alternateNamesBn)]) {
    const key = name.toLocaleLowerCase("en")
    if (!canonical.has(key) && !unique.has(key)) unique.set(key, name)
  }
  return [...unique.values()]
}

export function instructorImageAlt(profile: InstructorProfile, language: Language) {
  const name = language === "bn" ? profile.nameBn || profile.nameEn : profile.nameEn || profile.nameBn
  const designation = language === "bn" ? profile.designationBn || profile.designationEn : profile.designationEn || profile.designationBn
  return language === "bn"
    ? `${name}${designation ? `, ${designation}` : ", BD Economics-এর অর্থনীতি শিক্ষক"}`
    : `${name}${designation ? `, ${designation}` : ", Economics instructor"} at BD Economics`
}

export function instructorPublicImageUrl(imageUrl: string, siteUrl: string) {
  if (!imageUrl.trim()) return undefined
  return absolutePublicUrl(googleDriveImageUrlFromShareLink(imageUrl) ?? imageUrl, siteUrl)
}

export function instructorSitemapImage(imageUrl: string, siteUrl: string) {
  const image = instructorPublicImageUrl(imageUrl, siteUrl)
  return image ? { images: [image] } : {}
}

export function buildInstructorProfileJsonLd(input: {
  profile: InstructorProfile
  canonicalUrl: string
  siteUrl: string
  language: Language
  description: string
  institutions: string
  qualifications: string
  expertise: string[]
  courses: Array<{ id: string; title: string }>
  books: Array<{ id: string; title: string }>
}) {
  const { profile, canonicalUrl, siteUrl, language } = input
  const organizationId = `${siteUrl}/#organization`
  const personId = `${canonicalUrl}#person`
  const image = instructorPublicImageUrl(profile.imageUrl, siteUrl)
  const alternateNames = [...new Set([profile.nameBn, ...instructorAlternateNames(profile)].filter((name) => name && name !== profile.nameEn))]
  const publicProfiles = [
    ...(profile.contactConsent ? [profile.facebookUrl, profile.linkedInUrl] : []),
    profile.youtubeUrl,
  ].filter((url): url is string => Boolean(url))
  const person = {
    "@type": "Person",
    "@id": personId,
    name: profile.nameEn,
    url: canonicalUrl,
    mainEntityOfPage: canonicalUrl,
    ...(alternateNames.length ? { alternateName: alternateNames } : {}),
    ...(profile.designationEn ? { jobTitle: profile.designationEn } : {}),
    ...(input.description ? { description: input.description } : {}),
    ...(image ? { image } : {}),
    ...(input.institutions.trim() ? { alumniOf: splitNames(input.institutions).map((name) => ({ "@type": "EducationalOrganization", name })) } : {}),
    ...(input.qualifications.trim() ? { hasCredential: splitNames(input.qualifications).map((name) => ({ "@type": "EducationalOccupationalCredential", credentialCategory: name })) } : {}),
    ...(input.expertise.length ? { knowsAbout: input.expertise } : {}),
    ...(publicProfiles.length ? { sameAs: [...new Set(publicProfiles)] } : {}),
    worksFor: { "@id": organizationId },
    ...(profile.contactConsent && profile.email ? { email: profile.email } : {}),
    ...((input.courses.length || input.books.length) ? { subjectOf: [
      ...input.courses.map((course) => ({ "@type": "Course", name: course.title, url: `${siteUrl}/courses/${encodeURIComponent(course.id)}` })),
      ...input.books.map((book) => ({ "@type": "Book", name: book.title, url: `${siteUrl}/books/${encodeURIComponent(book.id)}` })),
    ] } : {}),
  }
  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    "@id": `${canonicalUrl}#profilepage`,
    name: `${language === "bn" ? profile.nameBn || profile.nameEn : profile.nameEn} | BD Economics`,
    url: canonicalUrl,
    mainEntity: person,
  }
}
