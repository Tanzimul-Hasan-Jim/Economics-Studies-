import { z } from "zod"

export const showcaseCategories = ["course-highlight", "upcoming-class", "learning-benefit", "important-update"] as const
export type ShowcaseCategory = (typeof showcaseCategories)[number]
export type ShowcasePanel = "left" | "right" | "both"

const showcaseItemSchema = z.object({
  id: z.string().trim().min(1).max(80),
  category: z.enum(showcaseCategories),
  panel: z.enum(["left", "right", "both"]),
  order: z.number().int().min(0).max(1000),
  enabled: z.boolean().default(true),
  status: z.enum(["draft", "published"]).default("published"),
  startsAt: z.string().datetime().nullable().default(null),
  endsAt: z.string().datetime().nullable().default(null),
  title: z.object({ en: z.string().trim().max(100).default(""), bn: z.string().trim().max(100).default("") }).strict(),
  description: z.object({ en: z.string().trim().max(240).default(""), bn: z.string().trim().max(240).default("") }).strict(),
  imageUrl: z.string().trim().max(500).default("").refine((value) => !value || /^\/api\/site-images\/[0-9a-f-]{36}\.(?:jpg|png|webp)$/i.test(value), "Upload a valid showcase image."),
  actionLabel: z.object({ en: z.string().trim().max(40).default(""), bn: z.string().trim().max(40).default("") }).strict(),
  actionUrl: z.string().trim().max(500).default("/courses").refine((value) => value.startsWith("/") && !value.startsWith("//") || (() => { try { return new URL(value).protocol === "https:" } catch { return false } })(), "Use a local path or HTTPS destination."),
}).strict().refine((item) => !item.startsAt || !item.endsAt || new Date(item.endsAt) > new Date(item.startsAt), { message: "Showcase end time must be after its start time." })

export type HeroShowcaseItem = z.infer<typeof showcaseItemSchema>

export function getVisibleShowcaseItems(items: HeroShowcaseItem[], panel: "left" | "right", now = new Date()) {
  return items.filter((item) => item.enabled && item.status === "published" &&
    (item.panel === panel || item.panel === "both") &&
    (!item.startsAt || new Date(item.startsAt) <= now) &&
    (!item.endsAt || new Date(item.endsAt) > now) &&
    item.title.en.trim() && item.title.bn.trim() && item.description.en.trim() && item.description.bn.trim())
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
  { id: "default-course-highlight-1", category: "course-highlight", panel: "left", order: 10, enabled: true, status: "published", startsAt: null, endsAt: null, title: { en: "Learn economics with confidence", bn: "আত্মবিশ্বাসের সঙ্গে অর্থনীতি শিখুন" }, description: { en: "Clear lessons, guided practice, and expert support for every stage of your studies.", bn: "পড়াশোনার প্রতিটি ধাপে সহজ পাঠ, অনুশীলন এবং অভিজ্ঞ শিক্ষকের সহায়তা।" }, imageUrl: "", actionLabel: { en: "Explore courses", bn: "কোর্স দেখুন" }, actionUrl: "/courses" },
  { id: "default-upcoming-class-1", category: "upcoming-class", panel: "right", order: 20, enabled: true, status: "published", startsAt: null, endsAt: null, title: { en: "Live learning, real progress", bn: "লাইভ ক্লাসে এগিয়ে চলুন" }, description: { en: "Join focused live sessions, ask questions, and practise with your instructor.", bn: "লাইভ ক্লাসে অংশ নিন, প্রশ্ন করুন এবং শিক্ষকের সঙ্গে অনুশীলন করুন।" }, imageUrl: "", actionLabel: { en: "See live courses", bn: "লাইভ কোর্স দেখুন" }, actionUrl: "/courses?category=Live" },
  { id: "default-learning-benefit-1", category: "learning-benefit", panel: "left", order: 30, enabled: true, status: "published", startsAt: null, endsAt: null, title: { en: "Build skills that stay with you", bn: "দীর্ঘমেয়াদি দক্ষতা গড়ে তুলুন" }, description: { en: "Understand the ideas, apply them to problems, and track your learning as you go.", bn: "ধারণা বুঝুন, সমস্যায় প্রয়োগ করুন এবং নিজের অগ্রগতি নিয়মিত দেখুন।" }, imageUrl: "", actionLabel: { en: "Start learning", bn: "শেখা শুরু করুন" }, actionUrl: "/courses" },
  { id: "default-important-update-1", category: "important-update", panel: "right", order: 40, enabled: true, status: "published", startsAt: null, endsAt: null, title: { en: "Your next study milestone starts here", bn: "আপনার পরবর্তী শেখার ধাপ এখানেই" }, description: { en: "Browse the latest courses and choose a path that fits your goals.", bn: "নতুন কোর্স দেখুন এবং আপনার লক্ষ্যের সঙ্গে মানানসই পথ বেছে নিন।" }, imageUrl: "", actionLabel: { en: "Find your course", bn: "কোর্স খুঁজুন" }, actionUrl: "/courses" },
  { id: "default-course-highlight-2", category: "course-highlight", panel: "left", order: 50, enabled: true, status: "published", startsAt: null, endsAt: null, title: { en: "A clearer path through every topic", bn: "প্রতিটি বিষয়ে শেখার সহজ পথ" }, description: { en: "Move from core concepts to confident answers with structured course plans.", bn: "গোছানো কোর্স পরিকল্পনায় মৌলিক ধারণা থেকে আত্মবিশ্বাসী উত্তরে পৌঁছান।" }, imageUrl: "", actionLabel: { en: "Browse the catalog", bn: "কোর্স ক্যাটালগ দেখুন" }, actionUrl: "/courses" },
  { id: "default-upcoming-class-2", category: "upcoming-class", panel: "right", order: 60, enabled: true, status: "published", startsAt: null, endsAt: null, title: { en: "Learn together, wherever you are", bn: "যেখানেই থাকুন, একসঙ্গে শিখুন" }, description: { en: "Explore scheduled and self-paced options designed around your timetable.", bn: "আপনার সময়ের সঙ্গে মানানসই নির্ধারিত ও স্ব-গতির কোর্স বেছে নিন।" }, imageUrl: "", actionLabel: { en: "View class options", bn: "ক্লাসের অপশন দেখুন" }, actionUrl: "/courses" },
  { id: "default-learning-benefit-2", category: "learning-benefit", panel: "left", order: 70, enabled: true, status: "published", startsAt: null, endsAt: null, title: { en: "Practice, get feedback, improve", bn: "অনুশীলন করুন, মতামত নিন, এগিয়ে যান" }, description: { en: "Use assignments and guided feedback to turn understanding into lasting progress.", bn: "অ্যাসাইনমেন্ট ও দিকনির্দেশনামূলক মতামতে শেখাকে স্থায়ী অগ্রগতিতে রূপ দিন।" }, imageUrl: "", actionLabel: { en: "Discover the approach", bn: "শেখার পদ্ধতি জানুন" }, actionUrl: "/courses" },
  { id: "default-important-update-2", category: "important-update", panel: "right", order: 80, enabled: true, status: "published", startsAt: null, endsAt: null, title: { en: "Choose a course for your next goal", bn: "পরবর্তী লক্ষ্যের জন্য কোর্স বেছে নিন" }, description: { en: "Compare subjects and study levels, then save the courses you want to revisit.", bn: "বিষয় ও শিক্ষার স্তর মিলিয়ে দেখুন, পরে দেখার জন্য কোর্স সংরক্ষণ করুন।" }, imageUrl: "", actionLabel: { en: "Explore the catalog", bn: "ক্যাটালগ ঘুরে দেখুন" }, actionUrl: "/courses" },
]

export const heroShowcaseSchema = z.object({
  leftIntervalSeconds: z.number().int().min(3).max(120).default(8),
  rightIntervalSeconds: z.number().int().min(3).max(120).default(11),
  items: z.array(showcaseItemSchema).max(100).default(defaultShowcaseItems),
}).default({ leftIntervalSeconds: 8, rightIntervalSeconds: 11, items: defaultShowcaseItems })
  .superRefine((showcase, context) => {
    const eligible = showcase.items.filter((item) => item.enabled && item.status === "published" && item.title.en.trim() && item.title.bn.trim() && item.description.en.trim() && item.description.bn.trim())
    if (eligible.filter((item) => item.panel === "left" || item.panel === "both").length < 2) context.addIssue({ code: "custom", path: ["items"], message: "Publish at least two enabled showcase items for the left panel." })
    if (eligible.filter((item) => item.panel === "right" || item.panel === "both").length < 2) context.addIssue({ code: "custom", path: ["items"], message: "Publish at least two enabled showcase items for the right panel." })
  })

