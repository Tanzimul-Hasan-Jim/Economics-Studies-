const privatePaths = ["/admin/", "/dashboard/", "/profile", "/learn/", "/quizzes/", "/certificates/", "/live-updates/"]
const publicMediaPaths = [
  "/api/course-images/",
  "/api/site-images/",
  "/api/drive-images/",
  "/api/general-notice-assets/*.jpg$",
  "/api/general-notice-assets/*.png$",
  "/api/general-notice-assets/*.webp$",
]

function publicCrawlerRules() {
  return { allow: ["/", ...publicMediaPaths], disallow: ["/api/", ...privatePaths] }
}

export function buildCrawlerRules(preview: boolean) {
  if (preview) return [{ userAgent: "*", disallow: "/" }]
  return [
    { userAgent: "*", ...publicCrawlerRules() },
    { userAgent: ["Googlebot", "Bingbot", "OAI-SearchBot", "PerplexityBot", "Perplexity-User", "Claude-SearchBot", "Claude-User", "ChatGPT-User"], ...publicCrawlerRules() },
    // Google-Extended is a product token, not a separate HTTP crawler. It
    // supports non-Search Gemini grounding and training; Search AI features
    // are controlled separately in Search Console.
    { userAgent: "Google-Extended", ...publicCrawlerRules() },
    // Keep search visibility while opting out of model-training crawlers.
    { userAgent: ["GPTBot", "ClaudeBot"], disallow: "/" },
  ]
}

export function buildLlmsIndex(site: string) {
  return `# BD Economics

> BD Economics is a Bangladesh-based economics learning platform. Its public website provides a course catalog, educational information, books and study resources in English and Bengali.

## Official public pages

- [Course catalog](${site}/): Published courses and course details. The root URL is the canonical course catalog.
- [About BD Economics](${site}/about): Public platform information, mission, and any published instructor or community profiles.
- [Books and study resources](${site}/books): Publicly listed books and notes.
- [AI Tutor](${site}/assistant): Public information about the learning assistant.
- [Published public pages sitemap](${site}/sitemap.xml): Current indexable public content.

Course, book, notice, and instructor availability is determined by the live published catalog. Private dashboards, paid learning materials, student records, and unpublished content are not public sources.
`
}
