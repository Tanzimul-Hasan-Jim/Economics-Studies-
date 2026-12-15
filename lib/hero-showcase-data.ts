import { z } from "zod"

export const showcaseCategories = ["course-highlight", "upcoming-class", "learning-benefit", "important-update"] as const
export type ShowcaseCategory = (typeof showcaseCategories)[number]
export type ShowcasePanel = "left" | "right" | "both"

const showcaseItemSchema = z.object({
  id: z.string().trim().min(1).max(80),
  category: z.enum(showcaseCategories),
  panel: z.enum(["left", "right", "both"]),
  type: z.enum(["text", "image"]).default("text"),
  order: z.number().int().min(0).max(1000),
  enabled: z.boolean().default(true),
  status: z.enum(["draft", "published"]).default("published"),
  startsAt: z.string().datetime().nullable().default(null),
  endsAt: z.string().datetime().nullable().default(null),
  title: z.object({ en: z.string().trim().max(100).default(""), bn: z.string().trim().max(100).default("") }).strict(),
  description: z.object({ en: z.string().trim().max(240).default(""), bn: z.string().trim().max(240).default("") }).strict(),
  imageUrl: z.string().trim().max(500).default("").refine((value) => !value || /^\/api\/site-images\/[0-9a-f-]{36}\.(?:jpg|png|webp)$/i.test(value) || /^\/showcase\/[a-z0-9-]+\.(?:jpg|png|webp)$/i.test(value), "Upload a valid showcase image."),
  actionLabel: z.object({ en: z.string().trim().max(40).default(""), bn: z.string().trim().max(40).default("") }).strict(),
  actionUrl: z.string().trim().max(500).default("/courses").refine((value) => value.startsWith("/") && !value.startsWith("//") || (() => { try { return new URL(value).protocol === "https:" } catch { return false } })(), "Use a local path or HTTPS destination."),
}).strict().superRefine((item, context) => {
  if (item.startsAt && item.endsAt && new Date(item.endsAt) <= new Date(item.startsAt)) context.addIssue({ code: "custom", path: ["endsAt"], message: "Showcase end time must be after its start time." })
  if (item.enabled && item.status === "published") {
    if (item.type === "image" && !item.imageUrl) context.addIssue({ code: "custom", path: ["imageUrl"], message: "Published image-only slides need an uploaded image." })
    if (item.type === "text" && (!item.title.en || !item.title.bn || !item.description.en || !item.description.bn)) context.addIssue({ code: "custom", path: ["title"], message: "Published text slides need English and Bengali headings and descriptions." })
  }
})

export type HeroShowcaseItem = z.infer<typeof showcaseItemSchema>

export function getVisibleShowcaseItems(items: HeroShowcaseItem[], panel: "left" | "right", now = new Date()) {
  return items.filter((item) => item.enabled && item.status === "published" &&
    (item.panel === panel || item.panel === "both") &&
    (!item.startsAt || new Date(item.startsAt) <= now) &&
    (!item.endsAt || new Date(item.endsAt) > now) &&
    (item.type === "image" ? item.imageUrl.trim() : item.title.en.trim() && item.title.bn.trim() && item.description.en.trim() && item.description.bn.trim()))
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id))
}

export function getDistinctShowcaseItems(left: HeroShowcaseItem[], right: HeroShowcaseItem[]) {
  const leftItems = left.filter((item) => item.panel === "left")
  const rightItems = right.filter((item) => item.panel === "right")
  for (const item of left.filter((entry) => entry.panel === "both")) {
    if (leftItems.length <= rightItems.length) leftItems.push(item)
    else rightItems.push(item)
  }
  return { left: leftItems, right: rightItems }
}

export const defaultShowcaseItems: HeroShowcaseItem[] = [
  { id: "default-course-highlight-1", category: "course-highlight", panel: "left", type: "text", order: 10, enabled: true, status: "published", startsAt: null, endsAt: null, title: { en: "Learn economics with confidence", bn: "আত্মবিশ্বাসের সঙ্গে অর্থনীতি শিখুন" }, description: { en: "Clear lessons and expert guidance for every stage of your studies.", bn: "পড়াশোনার প্রতিটি ধাপে সহজ পাঠ ও অভিজ্ঞ শিক্ষকের সহায়তা।" }, imageUrl: "", actionLabel: { en: "", bn: "" }, actionUrl: "/courses" },
  { id: "default-course-image-1", category: "course-highlight", panel: "left", type: "image", order: 20, enabled: true, status: "published", startsAt: null, endsAt: null, title: { en: "", bn: "" }, description: { en: "", bn: "" }, imageUrl: "/showcase/library-study.jpg", actionLabel: { en: "", bn: "" }, actionUrl: "/courses" },
  { id: "default-upcoming-class-1", category: "upcoming-class", panel: "left", type: "text", order: 30, enabled: true, status: "published", startsAt: null, endsAt: null, title: { en: "Join a live class and move forward", bn: "লাইভ ক্লাসে শিখুন, এগিয়ে যান" }, description: { en: "Ask questions, practise with your teacher, and build lasting understanding.", bn: "প্রশ্ন করুন, শিক্ষকের সঙ্গে অনুশীলন করুন এবং বিষয়টি ভালোভাবে বুঝুন।" }, imageUrl: "", actionLabel: { en: "", bn: "" }, actionUrl: "/courses" },
  { id: "default-learning-image-1", category: "learning-benefit", panel: "left", type: "image", order: 40, enabled: true, status: "published", startsAt: null, endsAt: null, title: { en: "", bn: "" }, description: { en: "", bn: "" }, imageUrl: "/showcase/classroom-learning.jpg", actionLabel: { en: "", bn: "" }, actionUrl: "/courses" },
  { id: "default-upcoming-image-1", category: "upcoming-class", panel: "right", type: "image", order: 10, enabled: true, status: "published", startsAt: null, endsAt: null, title: { en: "", bn: "" }, description: { en: "", bn: "" }, imageUrl: "/showcase/modern-classroom.jpg", actionLabel: { en: "", bn: "" }, actionUrl: "/courses" },
  { id: "default-learning-benefit-1", category: "learning-benefit", panel: "right", type: "text", order: 20, enabled: true, status: "published", startsAt: null, endsAt: null, title: { en: "Build skills you can put to work", bn: "শেখা দক্ষতা কাজে লাগান" }, description: { en: "Connect core ideas to real questions through guided practice.", bn: "দিকনির্দেশনামূলক অনুশীলনে মূল ধারণার সঙ্গে বাস্তব প্রশ্নের যোগসূত্র গড়ুন।" }, imageUrl: "", actionLabel: { en: "", bn: "" }, actionUrl: "/courses" },
  { id: "default-update-image-1", category: "important-update", panel: "right", type: "image", order: 30, enabled: true, status: "published", startsAt: null, endsAt: null, title: { en: "", bn: "" }, description: { en: "", bn: "" }, imageUrl: "/showcase/study-books.jpg", actionLabel: { en: "", bn: "" }, actionUrl: "/courses" },
  { id: "default-important-update-1", category: "important-update", panel: "right", type: "text", order: 40, enabled: true, status: "published", startsAt: null, endsAt: null, title: { en: "Choose a course for your next goal", bn: "পরবর্তী লক্ষ্যে কোর্স বেছে নিন" }, description: { en: "Explore study paths and find the right next step for you.", bn: "পড়াশোনার পথগুলো দেখুন, নিজের জন্য পরবর্তী ধাপটি বেছে নিন।" }, imageUrl: "", actionLabel: { en: "", bn: "" }, actionUrl: "/courses" },
]

const heroShowcaseBaseSchema = z.object({
  leftIntervalSeconds: z.number().int().min(3).max(120).default(8),
  rightIntervalSeconds: z.number().int().min(3).max(120).default(11),
  leftAutoRotate: z.boolean().default(true),
  rightAutoRotate: z.boolean().default(true),
  items: z.array(showcaseItemSchema).max(100).default(defaultShowcaseItems),
}).default({ leftIntervalSeconds: 8, rightIntervalSeconds: 11, leftAutoRotate: true, rightAutoRotate: true, items: defaultShowcaseItems })

// Per-item requirements are enforced by showcaseItemSchema. Sparse legacy
// collections remain readable so an administrator can repair them.
const heroShowcaseReadBaseSchema = heroShowcaseBaseSchema

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {}
}

function localized(value: unknown) {
  const source = record(value)
  return {
    en: typeof source.en === "string" ? source.en : "",
    bn: typeof source.bn === "string" ? source.bn : "",
  }
}

/** Normalize legacy database JSON for safe rendering without changing writes. */
export function normalizeHeroShowcaseForRead(value: unknown) {
  const source = record(value)
  if (value === undefined || value === null || Array.isArray(value) || typeof value !== "object") {
    return heroShowcaseReadBaseSchema.parse(undefined)
  }

  const rawItems = Array.isArray(source.items) ? source.items : source.items === undefined || source.items === null
    ? defaultShowcaseItems
    : []
  const items = rawItems.flatMap((raw, index) => {
    if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return []
    const item = record(raw)
    const fallback = defaultShowcaseItems[index % defaultShowcaseItems.length]
    const type = item.type === "image" ? "image" : "text"
    const title = localized(item.title)
    const description = localized(item.description)
    const actionLabel = localized(item.actionLabel)
    const rawImageUrl = typeof item.imageUrl === "string" ? item.imageUrl : ""
    const imageUrl = /^\/api\/site-images\/[0-9a-f-]{36}\.(?:jpg|png|webp)$/i.test(rawImageUrl) || /^\/showcase\/[a-z0-9-]+\.(?:jpg|png|webp)$/i.test(rawImageUrl) ? rawImageUrl : ""
    const rawActionUrl = typeof item.actionUrl === "string" ? item.actionUrl : "/courses"
    const actionUrl = rawActionUrl.startsWith("/") && !rawActionUrl.startsWith("//") || (() => { try { return new URL(rawActionUrl).protocol === "https:" } catch { return false } })() ? rawActionUrl : "/courses"
    const hasRequiredContent = type === "image"
      ? Boolean(imageUrl)
      : Boolean(title.en.trim() && title.bn.trim() && description.en.trim() && description.bn.trim())
    const status = item.status === "draft" || item.status === "published" ? item.status : "draft"
    const category = showcaseCategories.includes(item.category as ShowcaseCategory) ? item.category as ShowcaseCategory : fallback.category
    const panel = item.panel === "left" || item.panel === "right" || item.panel === "both" ? item.panel : fallback.panel
    const order = typeof item.order === "number" && Number.isInteger(item.order) && item.order >= 0 && item.order <= 1000 ? item.order : (index + 1) * 10
    const validDate = (candidate: unknown) => typeof candidate === "string" && !Number.isNaN(Date.parse(candidate)) ? new Date(candidate).toISOString() : null
    return [{
      id: typeof item.id === "string" && item.id.trim() ? item.id : `legacy-showcase-item-${index + 1}`,
      category,
      panel,
      type,
      order,
      enabled: typeof item.enabled === "boolean" ? item.enabled && hasRequiredContent : false,
      status: hasRequiredContent ? status : "draft",
      startsAt: validDate(item.startsAt),
      endsAt: validDate(item.endsAt),
      title,
      description,
      imageUrl,
      actionLabel,
      actionUrl,
    }]
  })

  return heroShowcaseReadBaseSchema.parse({
    leftIntervalSeconds: typeof source.leftIntervalSeconds === "number" ? source.leftIntervalSeconds : undefined,
    rightIntervalSeconds: typeof source.rightIntervalSeconds === "number" ? source.rightIntervalSeconds : undefined,
    leftAutoRotate: typeof source.leftAutoRotate === "boolean" ? source.leftAutoRotate : undefined,
    rightAutoRotate: typeof source.rightAutoRotate === "boolean" ? source.rightAutoRotate : undefined,
    items,
  })
}

export const heroShowcaseReadSchema = z.preprocess(normalizeHeroShowcaseForRead, heroShowcaseReadBaseSchema)

export const heroShowcaseSchema = z.preprocess(normalizeHeroShowcaseForRead, heroShowcaseBaseSchema.superRefine((showcase, context) => {
    const eligible = showcase.items.filter((item) => item.enabled && item.status === "published")
    if (eligible.filter((item) => item.panel === "left" || item.panel === "both").length < 2) context.addIssue({ code: "custom", path: ["items"], message: "Publish at least two enabled showcase items for the left panel." })
    if (eligible.filter((item) => item.panel === "right" || item.panel === "both").length < 2) context.addIssue({ code: "custom", path: ["items"], message: "Publish at least two enabled showcase items for the right panel." })
  }))

