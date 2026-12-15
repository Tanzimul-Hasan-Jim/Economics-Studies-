# BD Economics — Semantic Keyword and Entity Map

**Snapshot:** 2026-12-15. This is a content planning record, not a search-volume report. Recheck the live public catalog and Search Console before acting on future batches or rankings.

## Verified live content snapshot

A read-only request to the public course catalog returned four published entries:

| Current public entry | Verified level/title signals | Intent that the page can serve | Caution |
| --- | --- | --- | --- |
| `/courses/e9e64af9-a310-44b2-81df-98f6884a5732` | HSC; title says HSC 2027 and Economics 1st + 2nd paper | HSC 2027 Economics; এইচএসসি ২০২৭ অর্থনীতি; HSC অর্থনীতি ১ম ও ২য় পত্র | Use only current database title, syllabus, dates, price, and schedule. |
| `/courses/demo-ssc-creative` | HSC; title says HSC 2028 and Economics 1st + 2nd paper | HSC 2028 Economics; এইচএসসি ২০২৮ অর্থনীতি; first/second paper | The ID says `demo-ssc` while the live title/level say HSC 2028. Do not infer synthetic status from the ID alone, but have the owner verify the record's intended public identity before promoting this exact URL. |
| `/courses/0179290e-5b2c-4c16-abcd-fda8babe9788` | Honours 2nd year; title “গণিত -০২” | Honours Economics Mathematics 02; অনার্স ২য় বর্ষ গণিত ০২ | Do not expand into topics not stated on the published course page. |
| `/courses/07d44407-fa1d-4456-9f7d-7cc828fdf1d9` | Honours 2nd year; title “পরিসংখ্যান-০২” | Honours Economics Statistics 02; অনার্স ২য় বর্ষ পরিসংখ্যান ০২ | Do not claim Econometrics or a syllabus coverage unless its published content supports it. |

The same response listed three books under `/books` and their current detail routes. Use the page's actual title and academic-level fields for book intent; do not invent book topics or authors. This live response is a public-catalog snapshot, not a complete private database inventory.

The course API's instructor text associates all four entries with a Bengali Sohel Rana name, but punctuation is inconsistent (`মোঃ` vs `মো;`). This is a data-quality and entity-identity review item. Do not silently rewrite production records or publish qualifications, institutions, aliases, a photo, or social links without administrator confirmation and consent.

The verified sitemap snapshot contained 11 URLs: root, About, Books, AI Tutor, four course details, and three book details. The root is the canonical course catalog; `/courses` remains a compatibility URL and should not be treated as a separate keyword landing page. No instructor profile route appeared in that snapshot.

## Keyword-to-page routing

| Search-intent cluster | Primary page | Secondary page or next step | Publication rule |
| --- | --- | --- | --- |
| `BD Economics`, `bdeconomics.com`, `বিডি ইকোনমিকস`, Bangladesh economics learning; Banglish `BD Economics course` / `Bangladesh e economics porashona` | `/` | `/about` | Keep platform identity, Bangladesh context, and education purpose consistent; avoid confusion with macroeconomic data sites. |
| HSC Economics 2027; HSC economics first and second paper; এইচএসসি ২০২৭ অর্থনীতি; Banglish `HSC economics 2027 course` | The HSC 2027 detail route above | `/` | Current published record only. Batch-year keywords expire; update them only when the administrator changes a genuine course batch. |
| HSC Economics 2028; HSC economics paper 1/2; এইচএসসি ২০২৮ অর্থনীতি; Banglish `HSC 2028 orthoniti course` | The HSC 2028 detail route above | `/` | First verify the `demo-ssc-creative` record is intended as a real public HSC course/demo. Do not build another duplicate HSC 2028 page. |
| Honours 2nd-year mathematics course; অনার্স গণিত ০২ | The Mathematics 02 route above | `/` | Target the exact published course; do not add a new Honours course landing page with duplicate content. |
| Honours 2nd-year statistics course; অনার্স পরিসংখ্যান ০২ | The Statistics 02 route above | `/` | Use only verified topics and exam resources from the actual course. |
| SSC Economics course | `/` only as a catalog discovery route | A dedicated course page only after a genuine published SSC Economics course exists | The current four-entry public catalog snapshot contains no SSC-level course; do not claim availability from the old `demo-ssc` slug. |
| SSC/HSC economics MCQ, CQ, board questions, model tests, exam preparation and revision (including Bengali and Banglish variants) | The matching published course detail or its public lesson/resource page | `/` | Publish only where the relevant public practice resource exists and is authorized; do not create keyword-only pages or expose paid lesson content. |
| Masters Economics; Microeconomics; Macroeconomics; Econometrics; Bangladesh economics | `/` or `/about` only for general platform discovery | A specific published course/resource page when real content exists | The current public snapshot does not verify individual Masters/Micro/Macro/Econometrics offerings. Avoid targeting them with unsupported page copy. |
| Economics books, HSC economics book/PDF, অর্থনীতি বই/নোট | `/books` | Actual published book detail page | Match each title, academic level, format and availability to its live record. Do not imply a PDF is free or downloadable unless the record says so. |
| Economics AI Tutor; অর্থনীতি AI Tutor; economics study help in Bengali | `/assistant` | `/` and relevant published courses | Describe capabilities and language support accurately; do not claim guaranteed answers or learning outcomes. |
| Sohel Rana Economics teacher; মোঃ সোহেল রানা অর্থনীতি শিক্ষক; Boss Teacher | No public profile page verified in the sitemap snapshot | Candidate `/instructors/sohel-rana` only after the owner supplies and verifies identity, bio, image, qualifications, affiliation, alias, official profiles and consent | Do not connect similarly named people or add `sameAs` links by guess. Existing course-name strings alone are insufficient to publish credentials or resolve identity for Google. |

Use one canonical page per real intent. Bengali and English can be served through the existing localization; Banglish variants are research language, not a reason to create thin duplicate routes.

## Search and competitor observations

The owner reported a Google session on 2026-12-15 where exact-domain and quoted-brand searches returned the site first, normal “BD Economics” returned it second, the AI Overview recognized it for exact queries, and a generic favicon appeared. These are owner-observed, session-specific results. Search Console was not connected here, so they are not independently verified rankings or a favicon defect diagnosis.

An independent web-search snapshot found a separate `BD Economics` identity at `bd-econ.com/about.html`, describing Brian W. Dew's macro-research/data work, and `bdeconomist.com` describing BD Econ Intelligence and Bangladesh economic data. These are not the education site and must never be added as `sameAs`. Distinguish the entities using the official `bdeconomics.com` URL, the Bangladesh education description, published courses, and administrator-verified instructor profiles.

Public competitor course pages were reviewed for information architecture, not copied:

- [10 Minute School HSC 2027 Geography and Economics batch](https://10minuteschool.com/product/hsc-27-geography-and-economics-online-batch/?banner=false) exposes teacher names, routine, chapter sheets, CQ/MCQ practice, exams, Q&A, audience, FAQ, contact and policy links.
- [I Education's HSC Economics page](https://development.ieducationbd.com/courses/hsceconomicsrec) makes its 200-mark / first-and-second-paper scope, class counts, price and enrollment action explicit.
- [Poralekha's HSC Economics Zero to Hero page](https://poralekha.info/courses/economics-zero-to-hero-batch26/) specifies batch year, paper coverage, teaching format, instructor, routine, fee and demo lesson links.
- [Economics Home](https://www.economicshome.com/) organizes university topics by year/session and names courses such as international economics, macroeconomics and statistics.

These examples suggest what students need to compare a course. BD Economics should add or clarify only administrator-verified facts that are actually missing from its individual course pages: level/year, paper and syllabus coverage, class format and schedule, instructor profile, resources/assessments, demo, price, duration/access, support and applicable refund/payment policy. Do not advertise a feature just because a competitor has it.

## Topic authority backlog — requires educator review

Create original, useful pages only when an instructor or editor can verify them against the relevant syllabus and source material:

1. HSC first/second paper chapter guides tied to the actual published HSC batches.
2. Bengali-English economics terminology and formula explanations with definitions, assumptions, worked examples and diagrams.
3. Honours Mathematics 02 and Statistics 02 study guides based on the associated course modules.
4. Public original CQ/MCQ practice with explanatory answers and clear authorship/source notes.
5. Course-selection FAQs that answer real student questions using current prices, schedules, access and enrollment rules.

For each page, record an educator author/reviewer, source or syllabus, last substantive review date and the actual published course/resource link. Keep paid material, student submissions and copyrighted book content private unless explicitly licensed for publication.

Use the same page model for verified SSC and future HSC batch years only after those offerings are actually published. For Maths/Statistics, use the exact lesson/module coverage and explain worked steps; do not infer a full degree syllabus from a course title. Add FAQ answers to the relevant course/resource page instead of generating near-duplicate language or year-only routes. Banglish is a prompt/query variation for understanding student intent, not a reason to publish transliterated duplicate pages.

## 30/60/90-day measurement

- **First 30 days:** owner confirms the HSC demo record identity and instructor spelling/profile facts; connect Search Console and export query/page baselines split by branded and non-branded intent. Operational target: review every currently eligible sitemap URL once; keep the technical target at 100% HTTP 200, indexable and self-canonical. The previously sampled 11/11 met this check. Do not estimate search volume.
- **By day 60:** publish only resources that have an identified educator reviewer, source/syllabus, review date and related live course. Operational target: 100% of new public resources pass the metadata/schema/canonical/sitemap audit before or immediately after publication. No arbitrary minimum article count is set without editor capacity and verified course material.
- **By day 90:** compare Search Console impressions, clicks, CTR, average position, indexed pages and branded-query share against the 30-day baseline over comparable date ranges. Target: increase qualified non-branded discovery and keep the eligible-page technical pass rate at 100%; traffic/ranking movement is an outcome to measure, not a guaranteed quota. Manually test the same Bengali, English and Banglish prompts in each supported AI search product and record citations/accuracy in the existing scorer. Report raw case counts and uncertainty; do not call small samples rankings.

## Source and access limits

- Live catalog and sitemap snapshot was inspected read-only on 2026-12-15. It may change as admins publish or edit content.
- Competitor structures were read from the publicly linked pages above. This does not measure traffic, ranking, student outcomes, or search volume.
- Search Console, Bing Webmaster, live Google URL Inspection, favicon selection in Google, and AI Overview results require connected owner accounts and were not inspected in this task.
- Do not send an ordinary course/book URL to Google's Indexing API. Use Search Console URL Inspection only for a real eligible URL and avoid duplicate requests.
