import { z } from "zod"

const publicImage = z.string().trim().max(500).default("").refine((value) => {
  if (!value) return true
  if (/^\/api\/(?:site|course)-images\/[0-9a-f-]{36}\.(?:jpg|png|webp)$/i.test(value)) return true
  try {
    const url = new URL(value)
    return url.protocol === "https:"
  } catch {
    return false
  }
}, "Use an HTTPS image URL or an uploaded site image.")

const facebookUrl = z.string().trim().url().max(500).refine((value) => {
  try {
    const url = new URL(value)
    return url.protocol === "https:" && (url.hostname === "facebook.com" || url.hostname.endsWith(".facebook.com"))
  } catch {
    return false
  }
}, "Use an official HTTPS Facebook URL.")

const optionalSocialUrl = (hosts: string[]) => z.string().trim().max(500).default("").refine((value) => {
  if (!value) return true
  try {
    const url = new URL(value)
    return url.protocol === "https:" && hosts.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`))
  } catch { return false }
})

export const instructorProfileSchema = z.object({
  id: z.string().trim().min(1).max(100),
  slug: z.string().trim().min(2).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  nameEn: z.string().trim().min(1).max(120),
  nameBn: z.string().trim().max(120).default(""),
  alternateNamesEn: z.string().trim().max(600).default(""),
  alternateNamesBn: z.string().trim().max(600).default(""),
  designationEn: z.string().trim().max(160).default(""),
  designationBn: z.string().trim().max(160).default(""),
  statementEn: z.string().trim().max(500).default(""),
  statementBn: z.string().trim().max(500).default(""),
  qualificationsEn: z.string().trim().max(1200).default(""),
  qualificationsBn: z.string().trim().max(1200).default(""),
  institutionsEn: z.string().trim().max(1200).default(""),
  institutionsBn: z.string().trim().max(1200).default(""),
  experienceEn: z.string().trim().max(1200).default(""),
  experienceBn: z.string().trim().max(1200).default(""),
  expertiseEn: z.string().trim().max(1200).default(""),
  expertiseBn: z.string().trim().max(1200).default(""),
  biographyEn: z.string().trim().max(5000).default(""),
  biographyBn: z.string().trim().max(5000).default(""),
  achievementsEn: z.string().trim().max(2000).default(""),
  achievementsBn: z.string().trim().max(2000).default(""),
  courseIds: z.array(z.string().trim().min(1).max(100)).max(100).default([]),
  bookIds: z.array(z.string().trim().min(1).max(100)).max(200).default([]),
  imageUrl: publicImage,
  facebookUrl: z.string().trim().max(500).default("").refine((value) => !value || facebookUrl.safeParse(value).success),
  youtubeUrl: optionalSocialUrl(["youtube.com", "youtu.be"]),
  linkedInUrl: optionalSocialUrl(["linkedin.com"]),
  email: z.string().trim().max(254).default("").refine((value) => !value || z.string().email().safeParse(value).success),
  whatsappUrl: z.string().trim().max(500).default("").refine((value) => !value || /^https:\/\/(?:wa\.me|api\.whatsapp\.com)\//i.test(value)),
  contactConsent: z.boolean().default(false),
  demo: z.boolean().default(false),
  published: z.boolean().default(false),
  featured: z.boolean().default(false),
  order: z.number().int().min(0).max(10000).default(0),
}).strict()

export const facebookCommunityEntrySchema = z.object({
  id: z.string().trim().min(1).max(100),
  externalId: z.string().trim().max(200).default(""),
  type: z.enum(["PAGE", "GROUP"]),
  nameEn: z.string().trim().min(1).max(120),
  nameBn: z.string().trim().max(120).default(""),
  descriptionEn: z.string().trim().max(500).default(""),
  descriptionBn: z.string().trim().max(500).default(""),
  url: facebookUrl,
  profileImageUrl: publicImage,
  coverImageUrl: publicImage,
  followerCount: z.number().int().min(0).max(1000000000).nullable().default(null),
  memberCount: z.number().int().min(0).max(1000000000).nullable().default(null),
  statisticsVerifiedAt: z.string().datetime().nullable().default(null),
  isPrivateGroup: z.boolean().default(false),
  officiallyVerified: z.boolean().default(false),
  demo: z.boolean().default(false),
  featured: z.boolean().default(false),
  enabled: z.boolean().default(false),
  order: z.number().int().min(0).max(10000).default(0),
}).strict()

export const instructorProfilesSchema = z.array(instructorProfileSchema).max(100).default([]).superRefine((items, context) => {
  const slugs = new Set<string>()
  for (const [index, item] of items.entries()) {
    if (slugs.has(item.slug)) context.addIssue({ code: "custom", path: [index, "slug"], message: "Instructor profile slugs must be unique." })
    slugs.add(item.slug)
  }
})

export const facebookCommunitySchema = z.array(facebookCommunityEntrySchema).max(100).default([]).superRefine((items, context) => {
  const ids = new Set<string>()
  for (const [index, item] of items.entries()) {
    if (ids.has(item.id)) context.addIssue({ code: "custom", path: [index, "id"], message: "Facebook community entry IDs must be unique." })
    ids.add(item.id)
    if (item.isPrivateGroup && item.memberCount !== null) context.addIssue({ code: "custom", path: [index, "memberCount"], message: "Private group membership counts cannot be published." })
  }
})

export type InstructorProfile = z.infer<typeof instructorProfileSchema>
export type FacebookCommunityEntry = z.infer<typeof facebookCommunityEntrySchema>

export function publicInstructorProfiles(profiles: InstructorProfile[]) {
  const hasGenuineInstructor = profiles.some((profile) => profile.published && !profile.demo)
  return profiles.filter((profile) => profile.published && (!profile.demo || !hasGenuineInstructor)).map((profile) => profile.contactConsent ? profile : {
    ...profile,
    facebookUrl: "",
    linkedInUrl: "",
    email: "",
    whatsappUrl: "",
  }).sort((left, right) => Number(right.featured) - Number(left.featured) || left.order - right.order)
}

export function publicRealInstructorProfiles(profiles: InstructorProfile[]) {
  return publicInstructorProfiles(profiles).filter((profile) => !profile.demo)
}

type AssociatedCourse = { id: string; published?: boolean; content?: { lessons?: { isPreview?: boolean; videoUrl?: string }[] }[] }
type AssociatedBook = { id: string; published: boolean }

export function instructorPublishedCourses<T extends AssociatedCourse>(profile: InstructorProfile, courses: T[]) {
  return courses.filter((course) => profile.courseIds.includes(course.id) && course.published !== false)
}

export function instructorPublishedBooks<T extends AssociatedBook>(profile: InstructorProfile, books: T[]) {
  return books.filter((book) => profile.bookIds.includes(book.id) && book.published)
}

export function instructorFreePreviewCourses<T extends AssociatedCourse>(courses: T[]) {
  return courses.filter((course) => (course.content ?? []).some((module) =>
    (module.lessons ?? []).some((lesson) => lesson.isPreview && Boolean(lesson.videoUrl)),
  ))
}

export function publicFacebookCommunity(entries: FacebookCommunityEntry[]) {
  const hasGenuinePage = entries.some((entry) => entry.enabled && !entry.demo && entry.type === "PAGE")
  const hasGenuineGroup = entries.some((entry) => entry.enabled && !entry.demo && entry.type === "GROUP")
  return entries.filter((entry) => entry.enabled
    && !(entry.type === "GROUP" && entry.isPrivateGroup)
    && (!entry.demo || (entry.type === "PAGE" ? !hasGenuinePage : !hasGenuineGroup)))
    .sort((left, right) => Number(right.featured) - Number(left.featured) || left.order - right.order).map((entry) => ({
    ...entry,
    followerCount: entry.statisticsVerifiedAt && entry.type === "PAGE" ? entry.followerCount : null,
    memberCount: entry.statisticsVerifiedAt && entry.type === "GROUP" && !entry.isPrivateGroup ? entry.memberCount : null,
  }))
}

export function featuredFacebookPage(entries: FacebookCommunityEntry[]) {
  return entries.find((entry) => entry.enabled && entry.type === "PAGE" && entry.featured) ?? null
}
