import { courses as catalogCourses } from "@/lib/site-data"
import type { ManagedCourse, ManagedModule } from "@/lib/course-store"

type DemoCourseDefinition = {
  id: string
  slug: string
  studentLevel: string
  title: string
  shortDescription: string
  description: string
  level: "Beginner" | "Intermediate" | "Advanced"
  duration: string
  learningOutcomes: string[]
  modules: Array<{ title: string; lessons: string[] }>
}

const demoCourseDefinitions: DemoCourseDefinition[] = [
  {
    id: "demo-ssc-lecture",
    slug: "ssc-economics-lecture-course",
    studentLevel: "SSC",
    title: "SSC Economics — Lecture Course",
    shortDescription: "নবম-দশম শ্রেণির অর্থনীতির মূল ধারণা অধ্যায় ধরে শিখুন।",
    description: "নবম-দশম শ্রেণির অর্থনীতির মৌলিক ধারণা সহজভাবে বোঝার জন্য একটি অধ্যায়ভিত্তিক ডেমো কোর্স। প্রকাশের আগে অ্যাডমিন থেকে শিক্ষক, মূল্য ও ব্যাচের তথ্য নিশ্চিত করুন।",
    level: "Beginner",
    duration: "৮ সপ্তাহ",
    learningOutcomes: ["অর্থনীতির মৌলিক ধারণা ব্যাখ্যা করতে পারা", "চাহিদা, যোগান ও বাজারের পরিচিত ধারণা বুঝতে পারা", "অধ্যায়ের শেষে সংক্ষিপ্ত অনুশীলন করা"],
    modules: [
      { title: "অর্থনীতির পরিচয়", lessons: ["অর্থনীতি কী ও কেন পড়ব", "অভাব, নির্বাচন ও সম্পদ"] },
      { title: "দৈনন্দিন জীবনে অর্থনীতি", lessons: ["চাহিদা ও যোগানের পরিচয়", "বাজার ও মূল্য"] },
    ],
  },
  {
    id: "demo-ssc-creative",
    slug: "ssc-economics-creative-solution",
    studentLevel: "SSC",
    title: "SSC Economics — সৃজনশীল প্রশ্ন সমাধান",
    shortDescription: "উদ্দীপক বিশ্লেষণ করে জ্ঞান, অনুধাবন ও প্রয়োগধর্মী উত্তর লিখুন।",
    description: "SSC অর্থনীতির সৃজনশীল প্রশ্ন বুঝে লেখার পদ্ধতি ও অধ্যায়ভিত্তিক অনুশীলনের ডেমো কোর্স। প্রকাশের আগে অ্যাডমিন থেকে শিক্ষক, মূল্য ও ব্যাচের তথ্য নিশ্চিত করুন।",
    level: "Intermediate",
    duration: "৪ সপ্তাহ",
    learningOutcomes: ["উদ্দীপকের অর্থনৈতিক তথ্য শনাক্ত করা", "প্রশ্নের নির্দেশনা অনুযায়ী উত্তর সাজানো", "নমুনা সৃজনশীল প্রশ্ন অনুশীলন করা"],
    modules: [
      { title: "উত্তর লেখার কৌশল", lessons: ["প্রশ্নের ধরন চেনা", "উদ্দীপক থেকে প্রাসঙ্গিক তথ্য নেওয়া"] },
      { title: "অধ্যায়ভিত্তিক সমাধান", lessons: ["সৃজনশীল প্রশ্ন অনুশীলন ১", "সৃজনশীল প্রশ্ন অনুশীলন ২"] },
    ],
  },
  {
    id: "demo-ssc-crash",
    slug: "ssc-economics-crash-course",
    studentLevel: "SSC",
    title: "SSC Economics — Exam Crash Course",
    shortDescription: "পরীক্ষার আগে গুরুত্বপূর্ণ ধারণা, CQ ও MCQ দ্রুত ঝালিয়ে নিন।",
    description: "SSC পরীক্ষার প্রস্তুতির জন্য গুরুত্বপূর্ণ অধ্যায় পুনরালোচনা ও প্রশ্ন অনুশীলনের ডেমো কোর্স। প্রকাশের আগে অ্যাডমিন থেকে শিক্ষক, মূল্য ও ব্যাচের তথ্য নিশ্চিত করুন।",
    level: "Intermediate",
    duration: "৩ সপ্তাহ",
    learningOutcomes: ["গুরুত্বপূর্ণ ধারণা পুনরালোচনা করা", "নির্বাচিত CQ ও MCQ অনুশীলন করা", "সময় ধরে মডেল প্রশ্ন সমাধান করা"],
    modules: [
      { title: "দ্রুত পুনরালোচনা", lessons: ["গুরুত্বপূর্ণ সংজ্ঞা ও ধারণা", "অধ্যায়ভিত্তিক MCQ"] },
      { title: "পরীক্ষা অনুশীলন", lessons: ["নির্বাচিত সৃজনশীল প্রশ্ন", "পূর্ণাঙ্গ মডেল টেস্ট"] },
    ],
  },
  {
    id: "demo-hsc-first-paper",
    slug: "hsc-economics-first-paper",
    studentLevel: "HSC",
    title: "HSC Economics — ১ম পত্র",
    shortDescription: "HSC অর্থনীতি ১ম পত্রের বিষয়গুলো অধ্যায়ভিত্তিকভাবে শিখুন।",
    description: "HSC অর্থনীতি ১ম পত্রের মৌলিক ও প্রয়োগধর্মী ধারণা সাজানো পাঠে শেখার ডেমো কোর্স। প্রকাশের আগে অ্যাডমিন থেকে শিক্ষক, মূল্য ও ব্যাচের তথ্য নিশ্চিত করুন।",
    level: "Beginner",
    duration: "১০ সপ্তাহ",
    learningOutcomes: ["১ম পত্রের মূল ধারণা পরিষ্কার করা", "চিত্র ও উদাহরণ দিয়ে অর্থনৈতিক সম্পর্ক বোঝা", "অধ্যায়ভিত্তিক CQ ও MCQ অনুশীলন করা"],
    modules: [
      { title: "অর্থনীতির মৌলিক ধারণা", lessons: ["অভাব ও নির্বাচন", "উৎপাদন সম্ভাবনা রেখা"] },
      { title: "চাহিদা ও ভোক্তা", lessons: ["চাহিদা ও স্থিতিস্থাপকতা", "উপযোগ ও প্রান্তিক উপযোগ"] },
    ],
  },
  {
    id: "demo-hsc-second-paper",
    slug: "hsc-economics-second-paper",
    studentLevel: "HSC",
    title: "HSC Economics — ২য় পত্র",
    shortDescription: "HSC অর্থনীতি ২য় পত্রের জাতীয় আয়, মুদ্রা ও বাংলাদেশের অর্থনীতি বুঝুন।",
    description: "HSC অর্থনীতি ২য় পত্রের নির্বাচিত বিষয় সহজভাবে ব্যাখ্যা ও অনুশীলনের ডেমো কোর্স। প্রকাশের আগে অ্যাডমিন থেকে শিক্ষক, মূল্য ও ব্যাচের তথ্য নিশ্চিত করুন।",
    level: "Beginner",
    duration: "১০ সপ্তাহ",
    learningOutcomes: ["জাতীয় আয় ও সামষ্টিক ধারণা ব্যাখ্যা করা", "মুদ্রা, ব্যাংক ও সরকারি অর্থব্যবস্থা বোঝা", "বাংলাদেশের অর্থনীতির নির্বাচিত বিষয় বিশ্লেষণ করা"],
    modules: [
      { title: "জাতীয় আয় ও সামষ্টিক অর্থনীতি", lessons: ["জাতীয় আয় পরিমাপ", "সামষ্টিক অর্থনৈতিক ধারণা"] },
      { title: "অর্থ ও বাংলাদেশের অর্থনীতি", lessons: ["মুদ্রা ও ব্যাংক", "বাংলাদেশের অর্থনীতির পরিচিতি"] },
    ],
  },
  {
    id: "demo-hsc-combined",
    slug: "hsc-economics-first-second-paper",
    studentLevel: "HSC",
    title: "HSC Economics — ১ম ও ২য় পত্র একসাথে",
    shortDescription: "দুই পত্রের পূর্ণ প্রস্তুতি একটি সমন্বিত শেখার পরিকল্পনায়।",
    description: "HSC অর্থনীতি ১ম ও ২য় পত্রের পাঠ ও পুনরালোচনা একসাথে সাজানোর ডেমো কোর্স। প্রকাশের আগে অ্যাডমিন থেকে শিক্ষক, মূল্য ও ব্যাচের তথ্য নিশ্চিত করুন।",
    level: "Intermediate",
    duration: "১৬ সপ্তাহ",
    learningOutcomes: ["দুই পত্রের অধ্যায় পরিকল্পনা করে এগোনো", "সম্পর্কিত ধারণাগুলো মিলিয়ে বোঝা", "নিয়মিত CQ ও MCQ অনুশীলন করা"],
    modules: [
      { title: "১ম পত্র: microeconomics", lessons: ["চাহিদা, যোগান ও বাজার", "উৎপাদন ও ব্যয়"] },
      { title: "২য় পত্র: macroeconomics", lessons: ["জাতীয় আয়", "মুদ্রা ও ব্যাংক ব্যবস্থা"] },
    ],
  },
  {
    id: "demo-hsc-creative",
    slug: "hsc-economics-creative-practice",
    studentLevel: "HSC",
    title: "HSC Economics — সৃজনশীল প্রশ্ন অনুশীলন",
    shortDescription: "উদ্দীপক, চিত্র ও অর্থনৈতিক তথ্য বিশ্লেষণ করে উত্তর লিখুন।",
    description: "HSC অর্থনীতি ১ম ও ২য় পত্রের নির্বাচিত সৃজনশীল প্রশ্ন সমাধান ও লেখার কৌশলের ডেমো কোর্স। প্রকাশের আগে অ্যাডমিন থেকে শিক্ষক, মূল্য ও ব্যাচের তথ্য নিশ্চিত করুন।",
    level: "Intermediate",
    duration: "৬ সপ্তাহ",
    learningOutcomes: ["উদ্দীপকের সঙ্গে সঠিক ধারণা যুক্ত করা", "চিত্রভিত্তিক প্রশ্নের উত্তর তৈরি করা", "সময় মেনে পূর্ণাঙ্গ CQ অনুশীলন করা"],
    modules: [
      { title: "১ম পত্রের CQ", lessons: ["ভোক্তা ও উৎপাদক বিষয়ক প্রশ্ন", "বাজার ও মূল্য নির্ধারণ"] },
      { title: "২য় পত্রের CQ", lessons: ["জাতীয় আয় বিষয়ক প্রশ্ন", "বাংলাদেশ অর্থনীতি বিষয়ক প্রশ্ন"] },
    ],
  },
  {
    id: "demo-hsc-board",
    slug: "hsc-economics-board-question-solution",
    studentLevel: "HSC",
    title: "HSC Economics — Board Question Solution",
    shortDescription: "বিগত বোর্ড প্রশ্ন ধরে অধ্যায়ভিত্তিক প্রস্তুতি নিন।",
    description: "বিভিন্ন বোর্ডের নির্বাচিত HSC অর্থনীতি প্রশ্ন ও উত্তর বিশ্লেষণের ডেমো কোর্স। প্রকাশের আগে অ্যাডমিন থেকে শিক্ষক, মূল্য ও ব্যাচের তথ্য নিশ্চিত করুন।",
    level: "Intermediate",
    duration: "৫ সপ্তাহ",
    learningOutcomes: ["বোর্ড প্রশ্নের পুনরাবৃত্ত বিষয় শনাক্ত করা", "প্রশ্নের মান অনুযায়ী উত্তর সাজানো", "নিজে সমাধান করে ভুল যাচাই করা"],
    modules: [
      { title: "১ম পত্রের বোর্ড প্রশ্ন", lessons: ["নির্বাচিত CQ সমাধান", "নির্বাচিত MCQ সমাধান"] },
      { title: "২য় পত্রের বোর্ড প্রশ্ন", lessons: ["নির্বাচিত CQ সমাধান", "নির্বাচিত MCQ সমাধান"] },
    ],
  },
  {
    id: "demo-hsc-mcq",
    slug: "hsc-economics-mcq-practice",
    studentLevel: "HSC",
    title: "HSC Economics — MCQ Practice & Model Test",
    shortDescription: "অধ্যায়ভিত্তিক MCQ কুইজ ও মডেল টেস্ট দিয়ে প্রস্তুতি যাচাই করুন।",
    description: "HSC অর্থনীতি ১ম ও ২য় পত্রের গুরুত্বপূর্ণ ধারণা নিয়ে MCQ অনুশীলনের ডেমো কোর্স। প্রকাশের আগে অ্যাডমিন থেকে শিক্ষক, মূল্য ও ব্যাচের তথ্য নিশ্চিত করুন।",
    level: "Intermediate",
    duration: "৪ সপ্তাহ",
    learningOutcomes: ["ধারণাভিত্তিক MCQ সমাধান করা", "ভুল উত্তরের কারণ বুঝে সংশোধন করা", "সময় ধরে মডেল টেস্ট দেওয়া"],
    modules: [
      { title: "অধ্যায়ভিত্তিক MCQ", lessons: ["১ম পত্রের MCQ অনুশীলন", "২য় পত্রের MCQ অনুশীলন"] },
      { title: "মডেল টেস্ট", lessons: ["পূর্ণাঙ্গ মডেল টেস্ট ১", "পূর্ণাঙ্গ মডেল টেস্ট ২"] },
    ],
  },
  {
    id: "demo-honours-micro",
    slug: "honours-microeconomics-foundations",
    studentLevel: "Honours",
    title: "Honours Economics — Microeconomics Foundations",
    shortDescription: "ভোক্তা, উৎপাদক, বাজার ও কল্যাণ বিশ্লেষণের ভিত্তি গড়ুন।",
    description: "অনার্স পর্যায়ের microeconomics ধারণা ও সমস্যা সমাধানের ভিত্তিমূলক ডেমো কোর্স। প্রকাশের আগে অ্যাডমিন থেকে শিক্ষক, মূল্য ও ব্যাচের তথ্য নিশ্চিত করুন।",
    level: "Intermediate",
    duration: "৮ সপ্তাহ",
    learningOutcomes: ["ভোক্তার পছন্দ ও উপযোগ বিশ্লেষণ করা", "উৎপাদন ও ব্যয় কাঠামো ব্যাখ্যা করা", "বাজারের ভারসাম্য বিশ্লেষণ করা"],
    modules: [
      { title: "Consumer theory", lessons: ["Preferences and utility", "Budget constraint and choice"] },
      { title: "Producer and markets", lessons: ["Production and cost", "Market equilibrium"] },
    ],
  },
  {
    id: "demo-honours-macro",
    slug: "honours-macroeconomics-foundations",
    studentLevel: "Honours",
    title: "Honours Economics — Macroeconomics Foundations",
    shortDescription: "জাতীয় আয়, কর্মসংস্থান, মূল্যস্তর ও নীতির সম্পর্ক শিখুন।",
    description: "অনার্স পর্যায়ের macroeconomics পাঠ ও মূল মডেল অনুশীলনের ডেমো কোর্স। প্রকাশের আগে অ্যাডমিন থেকে শিক্ষক, মূল্য ও ব্যাচের তথ্য নিশ্চিত করুন।",
    level: "Intermediate",
    duration: "৮ সপ্তাহ",
    learningOutcomes: ["জাতীয় আয় নির্ধারণের ধারণা বোঝা", "মুদ্রাস্ফীতি ও কর্মসংস্থান বিশ্লেষণ করা", "রাজস্ব ও মুদ্রানীতির প্রভাব ব্যাখ্যা করা"],
    modules: [
      { title: "জাতীয় আয়", lessons: ["আয় ও উৎপাদনের পরিমাপ", "সামষ্টিক ভারসাম্য"] },
      { title: "নীতি ও স্থিতিশীলতা", lessons: ["মুদ্রাস্ফীতি ও কর্মসংস্থান", "রাজস্ব ও মুদ্রানীতি"] },
    ],
  },
  {
    id: "demo-masters-economics",
    slug: "masters-applied-economics",
    studentLevel: "Masters",
    title: "Masters Economics — Applied Policy Analysis",
    shortDescription: "অর্থনৈতিক তথ্য ও নীতির প্রভাব বিশ্লেষণের প্রয়োগভিত্তিক অনুশীলন।",
    description: "Masters পর্যায়ে applied economics ও policy analysis-এর নির্বাচিত বিষয় নিয়ে ডেমো কোর্স। প্রকাশের আগে অ্যাডমিন থেকে শিক্ষক, মূল্য ও ব্যাচের তথ্য নিশ্চিত করুন।",
    level: "Advanced",
    duration: "৮ সপ্তাহ",
    learningOutcomes: ["অর্থনৈতিক তথ্য থেকে প্রাসঙ্গিক সূচক নির্বাচন করা", "নীতি বিকল্পের সম্ভাব্য প্রভাব তুলনা করা", "প্রমাণভিত্তিক বিশ্লেষণ উপস্থাপন করা"],
    modules: [
      { title: "Applied analysis", lessons: ["ডেটা ও অর্থনৈতিক সূচক", "প্রমাণভিত্তিক বিশ্লেষণ"] },
      { title: "Policy evaluation", lessons: ["নীতি বিকল্প তুলনা", "বিশ্লেষণ প্রতিবেদন তৈরি"] },
    ],
  },
  {
    id: "demo-masters-research",
    slug: "masters-economics-research-methods",
    studentLevel: "Masters",
    title: "Masters Economics — Research Methods",
    shortDescription: "গবেষণা প্রশ্ন, পদ্ধতি ও অর্থনৈতিক ডেটা বিশ্লেষণ সাজান।",
    description: "Masters পর্যায়ের economics research planning ও quantitative methods পরিচিতির ডেমো কোর্স। প্রকাশের আগে অ্যাডমিন থেকে শিক্ষক, মূল্য ও ব্যাচের তথ্য নিশ্চিত করুন।",
    level: "Advanced",
    duration: "৬ সপ্তাহ",
    learningOutcomes: ["গবেষণা প্রশ্ন ও testable hypothesis নির্ধারণ করা", "উপযুক্ত তথ্য ও পদ্ধতি নির্বাচন করা", "ফলাফল ও সীমাবদ্ধতা পরিষ্কারভাবে লেখা"],
    modules: [
      { title: "গবেষণা পরিকল্পনা", lessons: ["গবেষণা প্রশ্ন ও hypothesis", "সাহিত্য পর্যালোচনা ও তথ্য"] },
      { title: "বিশ্লেষণ ও লেখা", lessons: ["পরিমাণগত পদ্ধতির পরিচয়", "ফলাফল উপস্থাপন"] },
    ],
  },
]

function buildDemoCourse(definition: DemoCourseDefinition): ManagedCourse {
  const { modules, ...courseDefinition } = definition
  const content: ManagedModule[] = modules.map((module) => ({
    title: module.title,
    duration: "ডেমো পাঠ",
    lessons: module.lessons.map((title) => ({ title, videoUrl: "", materials: [], submodules: [] })),
  }))

  return {
    ...catalogCourses[0],
    ...courseDefinition,
    shortDescription: `ডেমো কোর্স — ${definition.shortDescription} ফি ও ব্যাচের তথ্য অ্যাডমিন থেকে ঠিক করুন।`,
    category: "Economics",
    instructor: "Economics Studies (ডেমো)",
    language: "বাংলা",
    type: "Recorded",
    price: 0,
    discount: 0,
    finalPrice: 0,
    rating: 0,
    students: 0,
    image: "/placeholder.svg",
    batch: definition.id === "demo-hsc-second-paper" ? "সোমবার ৩০ নভেম্বর" : "ডেমো—প্রকাশের আগে ব্যাচের তথ্য সম্পাদনা করুন",
    schedule: definition.id === "demo-hsc-second-paper" ? "রাত ১০:০০ - ১১:৩০ (সোম, বুধ)" : "ডেমো—রুটিনের তথ্য সম্পাদনা করুন",
    supportClassSchedule: definition.id === "demo-hsc-second-paper" ? "রাত ১০:০০ - ১১:০০ (শনি, মঙ্গল, বুধ)" : "",
    seatCapacity: definition.id === "demo-hsc-second-paper" ? 5 : null,
    curriculum: content.map((module) => ({
      title: module.title,
      duration: module.duration ?? "",
      items: module.lessons.map((lesson) => lesson.title),
    })),
    content,
    published: true,
    publishAt: "",
    kickoffAt: definition.id === "demo-hsc-second-paper" ? "2026-11-30T00:00:00.000Z" : "",
    featuredOrder: 0,
  }
}

export const demoCourses: ManagedCourse[] = demoCourseDefinitions.map(buildDemoCourse)
