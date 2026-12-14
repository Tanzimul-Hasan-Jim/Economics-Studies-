import { z } from "zod"
import { resolveLocalizedField, type Language } from "@/lib/i18n/types"
import { defaultShowcaseItems, heroShowcaseSchema } from "@/lib/hero-showcase-data"
import { defaultYoutubeCommunity, normalizeYoutubeCommunitySettings, youtubeCommunitySchema } from "@/lib/youtube-community"
import { facebookCommunitySchema, instructorProfilesSchema } from "@/lib/public-community"
export { getDistinctShowcaseItems, getVisibleShowcaseItems, showcaseCategories } from "@/lib/hero-showcase-data"
export type { HeroShowcaseItem, ShowcaseCategory, ShowcasePanel } from "@/lib/hero-showcase-data"

export function readableTextColor(hex: string) {
  const red = Number.parseInt(hex.slice(1, 3), 16) / 255
  const green = Number.parseInt(hex.slice(3, 5), 16) / 255
  const blue = Number.parseInt(hex.slice(5, 7), 16) / 255
  const linear = (value: number) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  const luminance = 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue)
  return luminance > 0.179 ? "#0f172a" : "#ffffff"
}

export const landingSectionIds = ["hero", "highlights", "categories", "courses", "benefits", "closing"] as const
export type LandingSectionId = (typeof landingSectionIds)[number]

const copySchema = z.string().trim().min(1).max(300)
const studentLevelSelectorDefaults = {
  title: "আপনি কোন পর্যায়ে পড়ছেন?",
  description: "আপনার শ্রেণি বা স্তর বাছুন—তার সঙ্গে মেলে এমন কোর্সগুলো আগে দেখুন।",
  fieldLabel: "আপনার শ্রেণি বা স্তর বেছে নিন",
  placeholder: "শ্রেণি / স্তর বেছে নিন",
  buttonLabel: "আমার কোর্সগুলো দেখুন",
  note: "শিক্ষক বা অ্যাডমিন নতুন student group যোগ করলে সেটিও এখানে দেখা যাবে।",
}
const youtubeUrlSchema = z.string().trim().url().default("https://www.youtube.com/@economicsstudies2046")
  .refine((value) => {
    const url = new URL(value)
    return url.protocol === "https:" &&
      (url.hostname === "youtube.com" || url.hostname.endsWith(".youtube.com") || url.hostname === "youtu.be")
  }, "Enter an HTTPS YouTube channel or video link.")
const whatsappUrlSchema = z.string().trim().max(500).default("")
  .refine((value) => {
    if (!value) return true
    try {
      const url = new URL(value)
      return url.protocol === "https:" &&
        ["wa.me", "api.whatsapp.com", "web.whatsapp.com"].includes(url.hostname)
    } catch {
      return false
    }
  }, "Enter an HTTPS WhatsApp chat link, such as https://wa.me/8801XXXXXXXXX.")
const itemSchema = z.object({
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(300),
})

export const landingPageSchema = z.object({
  about: z.object({
    intro: z.string().trim().min(1).max(3000).default("Economics Studies makes economics easier to understand through clear lessons, practical examples, and supportive learning."),
    introBn: z.string().trim().max(3000).default("Economics Studies-এ আমরা সহজ ব্যাখ্যা, বাস্তব উদাহরণ ও সহায়ক শিক্ষার মাধ্যমে অর্থনীতি শেখাকে আরও সহজ করি।"),
    mission: z.string().trim().min(1).max(2000).default("Help learners build strong foundations in economics and use what they learn with confidence."),
    missionBn: z.string().trim().max(2000).default("শিক্ষার্থীদের অর্থনীতির মৌলিক বিষয়গুলো ভালোভাবে বুঝতে এবং আত্মবিশ্বাসের সঙ্গে শেখা বিষয় কাজে লাগাতে সহায়তা করা।"),
    vision: z.string().trim().min(1).max(2000).default("Make high-quality economics education approachable and accessible to learners everywhere."),
    visionBn: z.string().trim().max(2000).default("উন্নত মানের অর্থনীতি শিক্ষা সবার কাছে সহজবোধ্য ও সহজলভ্য করে তোলা।"),
    values: z.array(z.object({ title: z.string().trim().min(1).max(100), titleBn: z.string().trim().max(100).default(""), description: z.string().trim().min(1).max(500), descriptionBn: z.string().trim().max(500).default("") })).max(12).default([]),
    posts: z.array(z.object({ id: z.string().trim().min(1).max(100), title: z.string().trim().min(1).max(160), titleBn: z.string().trim().max(160).default(""), category: z.string().trim().min(1).max(80), categoryBn: z.string().trim().max(80).default(""), date: z.string().trim().max(40).default(""), excerpt: z.string().trim().min(1).max(500), excerptBn: z.string().trim().max(500).default(""), body: z.string().trim().min(1).max(5000), bodyBn: z.string().trim().max(5000).default(""), published: z.boolean().default(true) })).max(30).default([]),
  }).default({
    intro: "Economics Studies makes economics easier to understand through clear lessons, practical examples, and supportive learning.",
    introBn: "Economics Studies-এ আমরা সহজ ব্যাখ্যা, বাস্তব উদাহরণ ও সহায়ক শিক্ষার মাধ্যমে অর্থনীতি শেখাকে আরও সহজ করি।",
    mission: "Help learners build strong foundations in economics and use what they learn with confidence.",
    missionBn: "শিক্ষার্থীদের অর্থনীতির মৌলিক বিষয়গুলো ভালোভাবে বুঝতে এবং আত্মবিশ্বাসের সঙ্গে শেখা বিষয় কাজে লাগাতে সহায়তা করা।",
    vision: "Make high-quality economics education approachable and accessible to learners everywhere.",
    visionBn: "উন্নত মানের অর্থনীতি শিক্ষা সবার কাছে সহজবোধ্য ও সহজলভ্য করে তোলা।",
    values: [
      { title: "Learn with clarity", titleBn: "সহজভাবে শিখুন", description: "We break complex economic ideas into clear, manageable lessons.", descriptionBn: "জটিল অর্থনৈতিক ধারণাগুলোকে সহজ ও পরিষ্কার পাঠে ভাগ করে শেখানো হয়।" },
      { title: "Connect theory to life", titleBn: "বাস্তব জীবনের সঙ্গে মিলিয়ে শিখুন", description: "Examples and practice help learners see how economics works around them.", descriptionBn: "উদাহরণ ও অনুশীলনের মাধ্যমে চারপাশের জীবনে অর্থনীতির ব্যবহার বোঝানো হয়।" },
      { title: "Keep growing", titleBn: "শেখায় এগিয়ে চলুন", description: "We keep building courses and resources for learners at every stage.", descriptionBn: "সব পর্যায়ের শিক্ষার্থীদের জন্য আমরা নিয়মিত কোর্স ও শেখার উপকরণ তৈরি করি।" },
    ],
    posts: [
      { id: "welcome", title: "Welcome to Economics Studies", titleBn: "Economics Studies-এ স্বাগতম", category: "News", categoryBn: "খবর", date: "December 2026", excerpt: "A learning space for curious minds, practical economics, and steady progress.", excerptBn: "কৌতূহলী মন, ব্যবহারিক অর্থনীতি ও ধারাবাহিক শেখার জন্য একটি শিক্ষার পরিসর।", body: "Welcome to Economics Studies. We are building a friendly place to learn economics step by step. Explore our courses and books, meet the ideas behind our work, and check back as we share new learning resources and updates.", bodyBn: "Economics Studies-এ স্বাগতম। ধাপে ধাপে অর্থনীতি শেখার জন্য আমরা একটি সহায়ক শিক্ষার পরিসর গড়ে তুলছি। আমাদের কোর্স ও বই দেখুন, আমাদের কাজের পেছনের ভাবনা জানুন, আর নতুন শেখার উপকরণ ও খবরের জন্য সঙ্গে থাকুন।", published: true },
      { id: "learning-approach", title: "How we make economics easier to learn", titleBn: "আমরা যেভাবে অর্থনীতি শেখা সহজ করি", category: "Learning", categoryBn: "শেখা", date: "December 2026", excerpt: "Start with the idea, connect it to an example, then practise until it makes sense.", excerptBn: "ধারণা দিয়ে শুরু করুন, উদাহরণের সঙ্গে মিলিয়ে বুঝুন, তারপর অনুশীলন করুন।", body: "Our approach starts with clear explanations. We connect each concept to familiar examples, then give learners a chance to practise and check their understanding. The goal is to build confidence alongside knowledge.", bodyBn: "আমাদের শেখানোর শুরু হয় সহজ ব্যাখ্যা দিয়ে। প্রতিটি ধারণাকে পরিচিত উদাহরণের সঙ্গে মিলিয়ে দেখা হয়, এরপর শিক্ষার্থীরা অনুশীলন করে নিজেদের বোঝাপড়া যাচাই করতে পারে। জ্ঞানের পাশাপাশি আত্মবিশ্বাস তৈরি করাই আমাদের লক্ষ্য।", published: true },
      { id: "resources", title: "What you can find here", titleBn: "এখানে যা যা পাবেন", category: "Resources", categoryBn: "শেখার উপকরণ", date: "December 2026", excerpt: "Courses, books, practice, and updates to support your economics journey.", excerptBn: "আপনার অর্থনীতি শেখার পথে সহায়তার জন্য কোর্স, বই, অনুশীলন ও নানা খবর।", body: "Economics Studies brings together courses for different study levels, selected books, learning activities, and helpful updates. We will keep adding resources so learners can find the next useful step in one place.", bodyBn: "Economics Studies-এ বিভিন্ন শিক্ষাস্তরের কোর্স, বাছাই করা বই, শেখার কার্যক্রম ও প্রয়োজনীয় খবর একসঙ্গে পাবেন। শিক্ষার্থীরা যেন এক জায়গায় পরের ধাপের উপকরণ খুঁজে পায়, সে জন্য আমরা নিয়মিত নতুন রিসোর্স যোগ করব।", published: true },
    ],
  }),
  books: z.array(z.object({
    id: z.string().trim().min(1).max(100),
    title: z.string().trim().min(1).max(160),
    author: z.string().trim().max(160).default(""),
    description: z.string().trim().min(1).max(3000),
    category: z.string().trim().max(80).default("Economics"),
    level: z.string().trim().max(80).default(""),
    edition: z.string().trim().max(80).default(""),
    language: z.string().trim().max(50).default("বাংলা"),
    format: z.enum(["Printed", "Digital", "Both"]).default("Digital"),
    price: z.number().finite().min(0).max(1000000),
    discount: z.number().finite().min(0).max(100).default(0),
    rating: z.number().finite().min(0).max(5).default(0),
    reviewCount: z.number().int().min(0).max(10000000).default(0),
    inStock: z.boolean().default(true),
    image: z.string().trim().max(500).default("").refine((value) => !value || /^https:\/\/drive\.google\.com\/(?:file\/d\/[A-Za-z0-9_-]{10,110}(?:\/view)?|open\?id=[A-Za-z0-9_-]{10,110}|uc\?id=[A-Za-z0-9_-]{10,110})/.test(value), "Provide a Google Drive image sharing link for the book cover."),
    pdfUrl: z.string().trim().min(1).max(500).refine((value) => /^https:\/\/drive\.google\.com\/(?:file\/d\/[A-Za-z0-9_-]{10,110}(?:\/view)?|open\?id=[A-Za-z0-9_-]{10,110}|uc\?id=[A-Za-z0-9_-]{10,110})/.test(value), "Provide a Google Drive sharing link for the book PDF."),
    published: z.boolean().default(false),
  }).strict()).max(200).default([]),
  youtubeCommunity: youtubeCommunitySchema.optional().transform(normalizeYoutubeCommunitySettings),
  instructorsEnabled: z.boolean().default(true),
  facebookCommunityEnabled: z.boolean().default(true),
  instructors: instructorProfilesSchema,
  facebookCommunity: facebookCommunitySchema,
  heroShowcase: heroShowcaseSchema,
  localizedContent: z.record(
    z.string().trim().min(1).max(120),
    z.object({ en: z.string().trim().max(300).optional(), bn: z.string().trim().max(300).optional() }).strict(),
  ).default({}),
  logoUrl: z.string().trim().max(500).default("")
    .refine((value) => !value || /^\/api\/site-images\/[0-9a-f-]{36}\.(?:jpg|png|webp)$/i.test(value), "Upload a valid site logo image."),
  socialShare: z.object({
    imageUrl: z.string().trim().max(500).default("")
      .refine((value) => !value || /^\/api\/site-images\/[0-9a-f-]{36}\.(?:jpg|png|webp)$/i.test(value), "Upload a valid social preview image."),
    titleEn: z.string().trim().max(200).default("BD Economics | Learn Economics • Think Beyond"),
    titleBn: z.string().trim().max(200).default("বিডি ইকোনমিক্স | অর্থনীতি শিখুন, এগিয়ে যান"),
    descriptionEn: z.string().trim().max(300).default("Economics courses, video lessons, MCQ practice, and books for students in Bangladesh."),
    descriptionBn: z.string().trim().max(300).default("বাংলাদেশের শিক্ষার্থীদের জন্য অর্থনীতির কোর্স, ভিডিও ক্লাস, MCQ অনুশীলন ও বই।"),
  }).default({
    imageUrl: "",
    titleEn: "BD Economics | Learn Economics • Think Beyond",
    titleBn: "বিডি ইকোনমিক্স | অর্থনীতি শিখুন, এগিয়ে যান",
    descriptionEn: "Economics courses, video lessons, MCQ practice, and books for students in Bangladesh.",
    descriptionBn: "বাংলাদেশের শিক্ষার্থীদের জন্য অর্থনীতির কোর্স, ভিডিও ক্লাস, MCQ অনুশীলন ও বই।",
  }),
  catalogFilters: z.object({
    showClassFilter: z.boolean().default(true),
    showLevelFilter: z.boolean().default(true),
  }).default({ showClassFilter: true, showLevelFilter: true }),
  colors: z.object({
    primary: z.string().regex(/^#[\da-fA-F]{6}$/, "Choose a valid 6-digit hex color."),
    accent: z.string().regex(/^#[\da-fA-F]{6}$/, "Choose a valid 6-digit hex color."),
    background: z.string().regex(/^#[\da-fA-F]{6}$/, "Choose a valid 6-digit hex color."),
    surface: z.string().regex(/^#[\da-fA-F]{6}$/, "Choose a valid 6-digit hex color."),
    hero: z.string().regex(/^#[\da-fA-F]{6}$/, "Choose a valid 6-digit hex color."),
  }).default({ primary: "#2563eb", accent: "#7c3aed", background: "#f4f7ff", surface: "#ffffff", hero: "#111a33" }),
  hero: z.object({
    eyebrow: z.string().trim().min(1).max(100),
    headline: z.string().trim().min(1).max(120),
    accent: z.string().trim().min(1).max(80),
    headlineEnd: z.string().trim().min(1).max(100),
    description: copySchema,
    primaryLabel: z.string().trim().min(1).max(50),
    secondaryLabel: z.string().trim().min(1).max(50),
    youtubeLabel: z.string().trim().min(1).max(50).default("YouTube-এ ভিডিও ক্লাস"),
    youtubeUrl: youtubeUrlSchema,
    studentLevelSelector: z.object({
      title: z.string().trim().min(1).max(120).default(studentLevelSelectorDefaults.title),
      description: copySchema.default(studentLevelSelectorDefaults.description),
      fieldLabel: z.string().trim().min(1).max(120).default(studentLevelSelectorDefaults.fieldLabel),
      placeholder: z.string().trim().min(1).max(80).default(studentLevelSelectorDefaults.placeholder),
      buttonLabel: z.string().trim().min(1).max(50).default(studentLevelSelectorDefaults.buttonLabel),
      note: copySchema.default(studentLevelSelectorDefaults.note),
    }).default(studentLevelSelectorDefaults),
  }),
  highlights: z.array(itemSchema).length(3),
  categories: z.object({
    eyebrow: z.string().trim().min(1).max(100),
    title: z.string().trim().min(1).max(120),
  }),
  courses: z.object({
    eyebrow: z.string().trim().min(1).max(100),
    title: z.string().trim().min(1).max(120),
    description: copySchema,
  }),
  benefits: z.object({
    eyebrow: z.string().trim().min(1).max(100),
    title: z.string().trim().min(1).max(120),
    accent: z.string().trim().min(1).max(120),
    description: copySchema,
    items: z.array(itemSchema).length(3),
  }),
  closing: z.object({
    eyebrow: z.string().trim().min(1).max(100),
    title: z.string().trim().min(1).max(160),
    description: copySchema,
    buttonLabel: z.string().trim().min(1).max(50),
  }),
  featuredCourseIds: z.array(z.string().trim().min(1).max(100)).max(100).default([])
    .refine((ids) => new Set(ids).size === ids.length, "A homepage course can only be selected once."),
  support: z.object({
    whatsappUrl: whatsappUrlSchema,
  }).default({ whatsappUrl: "" }),
  footer: z.object({
    showDeveloperCredit: z.boolean().default(true),
  }).default({ showDeveloperCredit: true }),
  sectionOrder: z.array(z.enum(landingSectionIds)).length(landingSectionIds.length)
    .refine((order) => new Set(order).size === landingSectionIds.length, "Every landing page section must appear once."),
  sectionVisibility: z.object({
    hero: z.boolean(),
    highlights: z.boolean(),
    categories: z.boolean(),
    courses: z.boolean(),
    benefits: z.boolean(),
    closing: z.boolean(),
  }),
})

export type LandingPageSettings = z.infer<typeof landingPageSchema>

export function resolveLandingContent(settings: LandingPageSettings, key: string, language: Language, base?: string | null, fallback = "") {
  return resolveLocalizedField(settings.localizedContent[key], language, base, fallback)
}

export const defaultLandingPageSettings: LandingPageSettings = {
  about: {
    intro: "Economics Studies makes economics easier to understand through clear lessons, practical examples, and supportive learning.",
    introBn: "Economics Studies-এ আমরা সহজ ব্যাখ্যা, বাস্তব উদাহরণ ও সহায়ক শিক্ষার মাধ্যমে অর্থনীতি শেখাকে আরও সহজ করি।",
    mission: "Help learners build strong foundations in economics and use what they learn with confidence.",
    missionBn: "শিক্ষার্থীদের অর্থনীতির মৌলিক বিষয়গুলো ভালোভাবে বুঝতে এবং আত্মবিশ্বাসের সঙ্গে শেখা বিষয় কাজে লাগাতে সহায়তা করা।",
    vision: "Make high-quality economics education approachable and accessible to learners everywhere.",
    visionBn: "উন্নত মানের অর্থনীতি শিক্ষা সবার কাছে সহজবোধ্য ও সহজলভ্য করে তোলা।",
    values: [
      { title: "Learn with clarity", titleBn: "সহজভাবে শিখুন", description: "We break complex economic ideas into clear, manageable lessons.", descriptionBn: "জটিল অর্থনৈতিক ধারণাগুলোকে সহজ ও পরিষ্কার পাঠে ভাগ করে শেখানো হয়।" },
      { title: "Connect theory to life", titleBn: "বাস্তব জীবনের সঙ্গে মিলিয়ে শিখুন", description: "Examples and practice help learners see how economics works around them.", descriptionBn: "উদাহরণ ও অনুশীলনের মাধ্যমে চারপাশের জীবনে অর্থনীতির ব্যবহার বোঝানো হয়।" },
      { title: "Keep growing", titleBn: "শেখায় এগিয়ে চলুন", description: "We keep building courses and resources for learners at every stage.", descriptionBn: "সব পর্যায়ের শিক্ষার্থীদের জন্য আমরা নিয়মিত কোর্স ও শেখার উপকরণ তৈরি করি।" },
    ],
    posts: [
      { id: "welcome", title: "Welcome to Economics Studies", titleBn: "Economics Studies-এ স্বাগতম", category: "News", categoryBn: "খবর", date: "December 2026", excerpt: "A learning space for curious minds, practical economics, and steady progress.", excerptBn: "কৌতূহলী মন, ব্যবহারিক অর্থনীতি ও ধারাবাহিক শেখার জন্য একটি শিক্ষার পরিসর।", body: "Welcome to Economics Studies. We are building a friendly place to learn economics step by step. Explore our courses and books, meet the ideas behind our work, and check back as we share new learning resources and updates.", bodyBn: "Economics Studies-এ স্বাগতম। ধাপে ধাপে অর্থনীতি শেখার জন্য আমরা একটি সহায়ক শিক্ষার পরিসর গড়ে তুলছি। আমাদের কোর্স ও বই দেখুন, আমাদের কাজের পেছনের ভাবনা জানুন, আর নতুন শেখার উপকরণ ও খবরের জন্য সঙ্গে থাকুন।", published: true },
      { id: "learning-approach", title: "How we make economics easier to learn", titleBn: "আমরা যেভাবে অর্থনীতি শেখা সহজ করি", category: "Learning", categoryBn: "শেখা", date: "December 2026", excerpt: "Start with the idea, connect it to an example, then practise until it makes sense.", excerptBn: "ধারণা দিয়ে শুরু করুন, উদাহরণের সঙ্গে মিলিয়ে বুঝুন, তারপর অনুশীলন করুন।", body: "Our approach starts with clear explanations. We connect each concept to familiar examples, then give learners a chance to practise and check their understanding. The goal is to build confidence alongside knowledge.", bodyBn: "আমাদের শেখানোর শুরু হয় সহজ ব্যাখ্যা দিয়ে। প্রতিটি ধারণাকে পরিচিত উদাহরণের সঙ্গে মিলিয়ে দেখা হয়, এরপর শিক্ষার্থীরা অনুশীলন করে নিজেদের বোঝাপড়া যাচাই করতে পারে। জ্ঞানের পাশাপাশি আত্মবিশ্বাস তৈরি করাই আমাদের লক্ষ্য।", published: true },
      { id: "resources", title: "What you can find here", titleBn: "এখানে যা যা পাবেন", category: "Resources", categoryBn: "শেখার উপকরণ", date: "December 2026", excerpt: "Courses, books, practice, and updates to support your economics journey.", excerptBn: "আপনার অর্থনীতি শেখার পথে সহায়তার জন্য কোর্স, বই, অনুশীলন ও নানা খবর।", body: "Economics Studies brings together courses for different study levels, selected books, learning activities, and helpful updates. We will keep adding resources so learners can find the next useful step in one place.", bodyBn: "Economics Studies-এ বিভিন্ন শিক্ষাস্তরের কোর্স, বাছাই করা বই, শেখার কার্যক্রম ও প্রয়োজনীয় খবর একসঙ্গে পাবেন। শিক্ষার্থীরা যেন এক জায়গায় পরের ধাপের উপকরণ খুঁজে পায়, সে জন্য আমরা নিয়মিত নতুন রিসোর্স যোগ করব।", published: true },
    ],
  },
  books: [],
  youtubeCommunity: defaultYoutubeCommunity,
  instructorsEnabled: true,
  facebookCommunityEnabled: true,
  instructors: [],
  facebookCommunity: [],
  heroShowcase: { leftIntervalSeconds: 8, rightIntervalSeconds: 11, leftAutoRotate: true, rightAutoRotate: true, items: defaultShowcaseItems },
  localizedContent: {},
  logoUrl: "",
  socialShare: {
    imageUrl: "",
    titleEn: "BD Economics | Learn Economics • Think Beyond",
    titleBn: "বিডি ইকোনমিক্স | অর্থনীতি শিখুন, এগিয়ে যান",
    descriptionEn: "Economics courses, video lessons, MCQ practice, and books for students in Bangladesh.",
    descriptionBn: "বাংলাদেশের শিক্ষার্থীদের জন্য অর্থনীতির কোর্স, ভিডিও ক্লাস, MCQ অনুশীলন ও বই।",
  },
  catalogFilters: {
    showClassFilter: true,
    showLevelFilter: true,
  },
  colors: {
    primary: "#2563eb",
    accent: "#7c3aed",
    background: "#f4f7ff",
    surface: "#ffffff",
    hero: "#111a33",
  },
  hero: {
    eyebrow: "SSC · HSC · Honours · Masters",
    headline: "অর্থনীতি শিখুন।",
    accent: "বুঝে, অনুশীলন করে",
    headlineEnd: "আত্মবিশ্বাসের সঙ্গে।",
    description: "আপনি SSC, HSC, Honours বা Masters—যে স্তরেই থাকুন, নিজের স্তর বেছে নিন; দেখবেন আপনার জন্য প্রাসঙ্গিক অর্থনীতির কোর্স।",
    primaryLabel: "সব কোর্স দেখুন",
    secondaryLabel: "যাত্রা শুরু করুন",
    youtubeLabel: "YouTube-এ ভিডিও ক্লাস",
    youtubeUrl: "https://www.youtube.com/@economicsstudies2046",
    studentLevelSelector: studentLevelSelectorDefaults,
  },
  highlights: [
    { title: "অধ্যায়ভিত্তিক আলোচনা", description: "বিষয় বুঝুন ধাপে ধাপে" },
    { title: "সৃজনশীল প্রশ্ন অনুশীলন", description: "ধারণা কাজে লাগিয়ে উত্তর গড়ুন" },
    { title: "MCQ প্রস্তুতি", description: "গুরুত্বপূর্ণ ধারণা ঝালিয়ে নিন" },
  ],
  categories: {
    eyebrow: "পড়াশোনার স্তর অনুযায়ী",
    title: "আপনার স্তরের কোর্সগুলো খুঁজুন",
  },
  courses: {
    eyebrow: "জনপ্রিয় ও বাছাইকৃত কোর্স",
    title: "শিক্ষার্থীদের পছন্দের কোর্স",
    description: "ডিফল্টে বেশি শিক্ষার্থী থাকা কোর্সগুলো দেখানো হয়। অ্যাডমিন চাইলে যেকোনো স্তরের কোর্স বেছে নিয়ে নিজের মতো সাজাতে পারেন।",
  },
  benefits: {
    eyebrow: "বোঝা থেকে প্রয়োগ",
    title: "শুধু মুখস্থ নয়।",
    accent: "ধারণা বুঝে শিখুন।",
    description: "স্কুল, কলেজ ও বিশ্ববিদ্যালয় পর্যায়ের শিক্ষার্থীদের জন্য স্তরভিত্তিক পাঠ ও প্রশ্ন অনুশীলন সাজানো থাকবে।",
    items: [
      { title: "অধ্যায় ধরে এগোন", description: "বড় বিষয়কে ছোট ছোট শেখার ধাপে ভাগ করে নিন।" },
      { title: "প্রশ্নে প্রয়োগ করুন", description: "সৃজনশীল ও বহুনির্বাচনী প্রশ্নে শেখা ধারণা অনুশীলন করুন।" },
      { title: "নিজের অগ্রগতি দেখুন", description: "কোর্স, lesson ও assignment-এর অগ্রগতি এক জায়গায় রাখুন।" },
    ],
  },
  closing: {
    eyebrow: "আজ থেকেই শুরু",
    title: "নিজের স্তর বেছে নিয়ে শেখা শুরু করুন।",
    description: "আপনার শ্রেণি বা শিক্ষাস্তর অনুযায়ী অর্থনীতির কোর্স দেখুন; নতুন বিষয় ও স্তর অ্যাডমিন পরে যোগ করতে পারবেন।",
    buttonLabel: "কোর্স দেখুন",
  },
  featuredCourseIds: [],
  support: {
    whatsappUrl: "",
  },
  footer: {
    showDeveloperCredit: true,
  },
  sectionOrder: ["hero", "highlights", "categories", "courses", "benefits", "closing"],
  sectionVisibility: {
    hero: true,
    highlights: true,
    categories: true,
    courses: true,
    benefits: true,
    closing: true,
  },
}
