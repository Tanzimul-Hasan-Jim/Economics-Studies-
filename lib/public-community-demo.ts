import type { FacebookCommunityEntry, InstructorProfile } from "./public-community"

const sampleText = "Demonstration content only. Replace with verified information before publishing."
const sampleTextBn = "শুধু নকশা দেখানোর নমুনা। প্রকাশের আগে যাচাইকৃত তথ্য দিয়ে পরিবর্তন করুন।"

export const demoInstructor: InstructorProfile = {
  id: "demo-instructor-preview",
  slug: "sample-instructor-demo",
  nameEn: "Sample Economics Instructor (DEMO)",
  nameBn: "নমুনা অর্থনীতি শিক্ষক (ডেমো)",
  alternateNamesEn: "",
  alternateNamesBn: "",
  designationEn: "Sample designation — replace before publishing",
  designationBn: "নমুনা পদবি — প্রকাশের আগে পরিবর্তন করুন",
  statementEn: sampleText,
  statementBn: sampleTextBn,
  qualificationsEn: "Sample qualification field — enter only verified credentials.",
  qualificationsBn: "নমুনা যোগ্যতার ঘর — শুধু যাচাইকৃত তথ্য লিখুন।",
  institutionsEn: "Sample institution field — replace with verified information.",
  institutionsBn: "নমুনা প্রতিষ্ঠানের ঘর — যাচাইকৃত তথ্য দিয়ে পরিবর্তন করুন।",
  experienceEn: "Sample experience field — replace before publishing.",
  experienceBn: "নমুনা অভিজ্ঞতার ঘর — প্রকাশের আগে পরিবর্তন করুন।",
  expertiseEn: "Economics (sample)",
  expertiseBn: "অর্থনীতি (নমুনা)",
  biographyEn: sampleText,
  biographyBn: sampleTextBn,
  achievementsEn: "",
  achievementsBn: "",
  courseIds: [],
  bookIds: [],
  imageUrl: "",
  facebookUrl: "",
  youtubeUrl: "",
  linkedInUrl: "",
  email: "",
  whatsappUrl: "",
  contactConsent: false,
  demo: true,
  published: true,
  featured: true,
  order: 0,
}

function demoEntry(id: string, type: "PAGE" | "GROUP", nameEn: string, nameBn: string, order: number, featured = false): FacebookCommunityEntry {
  return {
    id,
    externalId: "",
    type,
    nameEn: `${nameEn} (DEMO)`,
    nameBn: `${nameBn} (ডেমো)`,
    descriptionEn: sampleText,
    descriptionBn: sampleTextBn,
    url: "https://www.facebook.com/",
    profileImageUrl: "",
    coverImageUrl: "",
    followerCount: null,
    memberCount: null,
    statisticsVerifiedAt: null,
    isPrivateGroup: false,
    officiallyVerified: false,
    demo: true,
    featured,
    enabled: true,
    order,
  }
}

export const demoFacebookCommunity: FacebookCommunityEntry[] = [
  demoEntry("demo-page-official", "PAGE", "Demo Official Facebook Page", "নমুনা অফিসিয়াল Facebook পেজ", 0, true),
  demoEntry("demo-page-learning", "PAGE", "Demo Economics Learning Page", "নমুনা অর্থনীতি শেখার পেজ", 1),
  demoEntry("demo-group-hsc", "GROUP", "Demo HSC Economics Community", "নমুনা এইচএসসি অর্থনীতি কমিউনিটি", 2),
  demoEntry("demo-group-honours", "GROUP", "Demo Honours Economics Community", "নমুনা অনার্স অর্থনীতি কমিউনিটি", 3),
  demoEntry("demo-group-circle", "GROUP", "Demo Economics Study Circle", "নমুনা অর্থনীতি স্টাডি সার্কেল", 4),
]

export function withCommunityDemos<T extends {
  instructors: InstructorProfile[]
  facebookCommunity: FacebookCommunityEntry[]
  instructorDemosDismissed?: boolean
  communityDemosDismissed?: boolean
}>(settings: T): T {
  const hasGenuineInstructor = settings.instructors.some((profile) => profile.published && !profile.demo)
  const hasGenuinePage = settings.facebookCommunity.some((entry) => entry.enabled && !entry.demo && entry.type === "PAGE")
  const hasGenuineGroup = settings.facebookCommunity.some((entry) => entry.enabled && !entry.demo && entry.type === "GROUP")
  const hasDemoInstructor = settings.instructors.some((profile) => profile.demo)
  const hasDemoPage = settings.facebookCommunity.some((entry) => entry.demo && entry.type === "PAGE")
  const hasDemoGroup = settings.facebookCommunity.some((entry) => entry.demo && entry.type === "GROUP")
  const instructors = hasDemoInstructor || hasGenuineInstructor || settings.instructorDemosDismissed
    ? settings.instructors
    : [...settings.instructors, demoInstructor]
  const facebookCommunity = settings.communityDemosDismissed
    ? settings.facebookCommunity
    : [
        ...settings.facebookCommunity,
        ...(!hasDemoPage && !hasGenuinePage ? demoFacebookCommunity.filter((entry) => entry.type === "PAGE") : []),
        ...(!hasDemoGroup && !hasGenuineGroup ? demoFacebookCommunity.filter((entry) => entry.type === "GROUP") : []),
      ]
  return { ...settings, instructors, facebookCommunity }
}
