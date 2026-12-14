# BD Economics — SEO যাচাই ও অর্গানিক গ্রোথ পরিকল্পনা

পর্যালোচনার তারিখ: ১৪ ডিসেম্বর ২০২৬ (Asia/Dhaka)

## যাচাইয়ের সীমা

Production website ও public sitemap-এ read-only HTTP পরীক্ষা করা হয়েছে। কোড পরিবর্তনের আগে `origin/main`-ভিত্তিক আলাদা SEO worktree ব্যবহার করা হয়েছে। Production database-এ কোনো লেখা, migration, import বা seed চালানো হয়নি। Production course ও book সংখ্যা এই পর্যবেক্ষণের সময় public catalog API থেকে পড়া: ৬টি published course (HSC ২, Honours ৪) এবং ৩টি published book (সব HSC)। এগুলো সময়ের সঙ্গে বদলাতে পারে; এই নথি কোনো স্থায়ী সংখ্যা hardcode করে না।

Google Search Console, Google Analytics, Search Console indexing/security/manual-action report এবং Google AI Overview-এর authenticated data পাওয়া যায়নি। তাই indexed-page সংখ্যা, ranking, impressions, clicks, CTR, keyword search volume বা domain reputation status সম্পর্কে কোনো অনুমান করা হয়নি। PageSpeed Insights API daily quota error (HTTP 429) দেওয়ায় এই পরীক্ষায় Core Web Vitals-এর নতুন সংখ্যা পাওয়া যায়নি।

## নিশ্চিত live ও code finding

- `https://bdeconomics.com/` course catalog দেখায় এবং root canonical URL। `/courses` legacy URL চালু আছে এবং course catalog-এর root canonical-এ যায়; course detail URLs স্বতন্ত্র থাকে।
- আগের live check-এ `/`, `/courses`, `/about`, `/books`, `/assistant`, `/notices`, `robots.txt`, `sitemap.xml` HTTP 200 ছিল; random nonexistent route প্রকৃত 404 দিয়েছে। ঐ সময় sitemap-এ থাকা ১৪টি URL-ও 200 ছিল। Release-এর পরে আবার যাচাই করতে হবে।
- Sitemap এখন live published course, published book এবং প্রকাশিত notice পড়ে; notice listing কেবল প্রকাশিত notice থাকলে অন্তর্ভুক্ত হয়। Known synthetic fixture content বাদ যায়; legacy `demo-` prefix একা বাদ দেওয়ার কারণ নয়, কারণ কিছু genuine production course-এর ID-তে ঐ prefix থাকলেও course content সত্যিকারের।
- Course `lastmod` ব্যবহৃত `updatedAt`-ভিত্তিক। Book records এক settings JSON row-তে থাকায় পৃথক book modification timestamp নেই; ভুল timestamp দেখানোর বদলে book URL-এ `lastmod` বাদ।
- Course catalog title/description এখন published catalog-এ বাস্তবে থাকা academic level থেকেই তৈরি হয়। Book metadata-ও published level এবং সত্যিকারের PDF URL থাকলে সেটি অনুযায়ী হয়। বর্তমান catalog-এ না থাকা SSC/Masters offer করার দাবি সরানো হয়েছে।
- `/notices` metadata ও sitemap কেবল enabled, published notice থাকা অবস্থায় indexable/public listing হিসেবে গণ্য হয়। Notice listing/detail-এ Open Graph/Twitter image এবং breadcrumb metadata আছে।
- About, AI Tutor, Books listing/detail ও Course detail-এর canonical/metadata এবং breadcrumb structured data সংশোধিত। Course detail থেকে `VideoObject` বাদ দেওয়া হয়েছে: app-এর `releaseAt` learner access date, আসল YouTube upload date নয়; সত্যিকারের `uploadDate` ছাড়া Google VideoObject দেওয়া বিভ্রান্তিকর।
- `/login`, `/signup`, `/forgot-password`, `/reset-password`-এ `noindex` যোগ হয়েছে। Robots.txt তাদের crawl বন্ধ করে না, যাতে crawler noindex দেখতে পারে। Preview/staging robots disallow অপরিবর্তিত। `/api/` বন্ধ থাকলেও অনুমোদিত public image endpoints-এর robots allow rule আছে; endpoints নিজেরাও public/authorization পরীক্ষা করে।
- Organization/Website branding-এ BD Economics ব্যবহৃত হয়। “Economics Studies” পুরোনো brand alias/official YouTube নাম হওয়ায় genuine alternate search phrase হিসেবে রাখা হয়েছে, ভুল brand metadata হিসেবে নয়।

## Bangladesh search intent ও keyword mapping

Search result-এ দেখা প্রশ্ন/ফিচারভিত্তিক intent নিচে দেওয়া হলো। এটি search volume বা ranking report নয়।

| Query cluster | Search intent | বর্তমান genuine destination | সতর্কতা |
|---|---|---|---|
| BD Economics, bdeconomics.com, Economics Studies | Brand/navigation | `/` এবং `/about` | GSC-তে branded impressions পর্যবেক্ষণ করুন |
| HSC Economics, HSC অর্থনীতি, অর্থনীতি ১ম/২য় পত্র | Course discovery | প্রকাশিত HSC course details এবং HSC books | কেবল প্রকাশিত course/book-এর paper/topic-ই title ও body-তে ব্যবহার করুন |
| Honours Economics, অনার্স অর্থনীতি | Course discovery | প্রকাশিত Honours course details | বর্তমান catalog-এ থাকা বিষয়বস্তুর বাইরে প্রতিশ্রুতি নয় |
| Economics MCQ, অর্থনীতি MCQ, model test | Practice intent | সংশ্লিষ্ট published course-এ থাকা genuine quiz/MCQ | আলাদা indexable practice page না থাকলে doorway URL তৈরি করবেন না |
| Economics notes, অর্থনীতি সাজেশন, PDF note | Learning material | Published course/book page-এ বাস্তবে উন্মুক্ত/বর্ণিত resource | Paid/protected file URL বা private material index করাবেন না |
| Free economics class, economics video lesson | Video discovery | Official YouTube এবং website-এর সত্যিকারের free demo lesson | বর্তমানে dedicated indexable watch-page inventory নেই |
| Masters Economics, SSC Economics, admission preparation | Informational/course discovery | বর্তমানে প্রযোজ্য published content থাকলে তবেই | এই catalog audit-এ SSC/Masters course নেই; কনটেন্ট প্রকাশের আগে keyword-targeted দাবি করবেন না |

স্বাভাবিক Banglish variations যেমন `HSC orthoniti 1st paper`, `economics MCQ Bangla`, `honours economics course BD` FAQ/query research-এ ব্যবহার করা যায়; এগুলো heading-এ জোর করে পুনরাবৃত্তি নয়।

## প্রতিযোগী পর্যবেক্ষণ

Public page sampling-এ কয়েকটি শিক্ষণীয় pattern দেখা গেছে:

- [10 Minute School](https://10minuteschool.com/en/) — বড় online learning catalog এবং batch/course navigation।
- [EdgeCourse BD](https://edgecoursebd.com/courses/137) — course outline, classes, materials, exams ও Q&A এক detail page-এ দেখায়।
- [Khata HSC Economics](https://khata.io/learn/hsc/economics) — chapter-wise notes, key terms ও sample MCQ-তে search intent সরাসরি মেটায়; [Bangla HSC page](https://khata.io/learn/bn/hsc/economics) ভাষাভিত্তিক কনটেন্ট দেখায়।
- [Poralekha Economics course](https://poralekha.info/courses/economics-crash-course-hsc-2027/) — batch/year ও course offer স্পষ্ট করে।
- [Somadhan HSC Economics chapter resource](https://somadhan.app/porashuna/hsc-arts/hsc-%E0%A6%85%E0%A6%B0%E0%A7%8D%E0%A6%A5%E0%A6%A8%E0%A7%80%E0%A6%A4%E0%A6%BF-%E0%A7%A8%E0%A7%9f-%E0%A6%AA%E0%A6%A4%E0%A7%8D%E0%A6%B0/%E0%A6%AC%E0%A6%BE%E0%A6%82%E0%A6%B2%E0%A6%BE%E0%A6%A6%E0%A7%87%E0%A6%B6%E0%A7%87%E0%A6%B0-%E0%A6%85%E0%A6%B0%E0%A7%8D%E0%A6%A5%E0%A6%A8%E0%A7%80%E0%A6%A4%E0%A6%BF%E0%A6%B0-%E0%A6%AA%E0%A6%B0%E0%A6%BF%E0%A6%9A%E0%A7%9F) — chapter-specific Bengali learning intent।

এগুলো feature/content pattern; BD Economics-এর ranking বা মানের তুলনামূলক মূল্যায়ন নয়। প্রস্তাব: আসল syllabus/ক্লাস থেকে শিক্ষক-যাচাইকৃত chapter explanation, MCQ explanation, glossary এবং free sample lesson প্রকাশ করা। একই লেখা ঘুরিয়ে বহু পাতায় দেওয়া উচিত নয়।

## Structured data ও indexable content

বর্তমান বাস্তব তথ্য দিয়ে Organization/WebSite, Course, Course list, Book/Product/Offer, Notice Article এবং BreadcrumbList প্রযোজ্য পেজে ব্যবহার করা হয়। মূল্য/availability published record থেকেই আসে। Fake review/rating/student statistic যোগ করা হয়নি। Instructor/ProfilePage route বর্তমান app-এ নেই, তাই Person profile schema তৈরি করা হয়নি। VideoObject আপাতত বন্ধ; সত্যিকারের upload date, public embed availability ও dedicated indexable page থাকলে পুনরায় যোগ করা যাবে।

Course, Book ও Notice detail page-এ original title/description রাখতে হবে; admin-authored content স্বয়ংক্রিয়ভাবে পুনর্লিখন নয়। Paid lesson, authenticated dashboard, learner progress, payment ও private file sitemap/indexing-এ অন্তর্ভুক্ত নয়।

Google-এর নির্দেশনা: [robots.txt এবং crawl controls](https://developers.google.com/search/docs/crawling-indexing/robots/intro), [noindex](https://developers.google.com/search/docs/crawling-indexing/block-indexing), [VideoObject](https://developers.google.com/search/docs/appearance/structured-data/video), [Course list](https://developers.google.com/search/docs/appearance/structured-data/course), [sitemap lastmod](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)।

## Domain history ও owner-only verification

একটি public `site:bdeconomics.com` search-এ পুরোনো domain owner-এর “Bangladesh Economy Daily Brief”, “Economy Digest” ও placeholder contact snippet দেখা গেছে; বর্তমান live page-এ BD Economics title/content দেখা গেছে। এটি stale historical index-এর প্রমাণ, বর্তমান app malware-এর প্রমাণ নয়। এই কাজ থেকে malware-free বা Safe Browsing পরিষ্কার—এমন সিদ্ধান্ত নেওয়া হয়নি।

Owner Google Search Console access পেলে:

1. `https://bdeconomics.com/` Domain property খুলে ownership, Manual actions, Security issues ও Page indexing পরীক্ষা করুন।
2. `https://bdeconomics.com/sitemap.xml` submit করে “Last read”, discovered pages, fetch errors দেখুন।
3. URL Inspection-এ root, একটি course, একটি book, `/about`, একটি published notice পরীক্ষা করে Google-selected canonical ও crawl/render status নোট করুন; তারপর প্রয়োজন হলে সীমিতভাবে indexing request দিন।
4. আগের owner-এর অপ্রাসঙ্গিক URL যদি 404/410 হয়, সেটিই রাখুন; অপ্রাসঙ্গিক content homepage-এ redirect করবেন না। Temporary removals কেবল নির্দিষ্ট stale search result দ্রুত লুকাতে ব্যবহার করুন; তা 404/410-এর বিকল্প নয়।
5. Search results-এ পুরোনো snippet থাকলে page recrawl-এর জন্য অপেক্ষা করুন; reindex timing বা ফল নিশ্চিত করা যায় না।
6. [Safe Browsing site status](https://transparencyreport.google.com/safe-browsing/search) এবং Search Console Security Issues নিজে যাচাই করুন।

## Performance ও monitoring

এই release-এ image/layout redesign বা extra polling নেই। Existing caching, database protection, 70% resource policy অপরিবর্তিত। Sitemap এবং public data existing cached store ব্যবহার করে; কোনো migration হয়নি।

PageSpeed Insights API quota error (HTTP 429) হওয়ায় LCP/INP/CLS measurement অনুপস্থিত। Console-এ owner GSC-এর Core Web Vitals report দেখবেন। প্রয়োজন হলে free Lighthouse-এ representative mobile page মাপুন এবং test date/device/URL লিখে রাখুন। Good thresholds: LCP ≤ 2.5s, INP ≤ 200ms, CLS ≤ 0.1; এগুলো লক্ষ্য, এই সাইটের মাপা ফল নয়।

Baseline পাওয়ার পর মাসে একবার GSC Performance-এ date range 28 days compare করে impressions, clicks, CTR, average position আলাদা করে দেখুন: brand query; HSC course; Honours course; book; Bengali vs English; Image/Video search type। Search Console-এ absent metric-কে শূন্য ধরে নেবেন না।

## ৩০/৬০/৯০ দিনের পরিকল্পনা

### প্রথম ৩০ দিন

- Sitemap status, root canonical, course/book sample URL inspection, security/manual-action status যাচাই করুন।
- GSC-এর 28-day baseline export করুন; query, country Bangladesh, Bengali/English landing pages আলাদা করুন।
- Published HSC ও Honours course-এ syllabus-aligned summary, learning outcomes, instructor-authored explanation এবং enrollment prerequisites আছে কি না editor-এর মাধ্যমে ঠিক করুন।
- 404/410 report-এ পুরোনো unrelated URL নিশ্চিত করুন; সমতুল্য পাতা না থাকলে redirect যোগ করবেন না।

### ৩১–৬০ দিন

- আসল course content থেকে কয়েকটি শিক্ষক-পর্যালোচিত Bengali/English chapter explainer এবং worked MCQ explanation তৈরি করুন; কেবল সম্পূর্ণ/উপকারী হলে প্রকাশ করুন।
- Free YouTube lesson-এর জন্য page-এ video visible, title/thumbnail সত্যিকারের এবং upload date source থেকে নিশ্চিত হলে dedicated indexable lesson page পরিকল্পনা করুন।
- Internal links: course → relevant book/chapter/demo lesson; notice বা paid content নয়।
- Search Console-এ নতুন indexed URLs এবং discovered-but-not-indexed কারণ পর্যালোচনা করুন।

### ৬১–৯০ দিন

- প্রথম ও পরের 28-day data তুলনা করুন; branded বনাম non-branded clicks/impressions এবং page group দেখুন। Search volume/rank tool না থাকলে ranking দাবি করবেন না।
- যে query-তে impressions আছে কিন্তু CTR কম, title/description বাস্তব পৃষ্ঠার সঙ্গে মিলিয়ে একবার সংশোধন করুন।
- ভালো ফল দেওয়া topic-এ আরও original lessons তৈরি করুন; ক্ষীণ বা duplicate page তৈরি করবেন না।
- Mobile Lighthouse ও Core Web Vitals owner report দিয়ে LCP/INP/CLS regression বেছে নিয়ে কাজ করুন।

## Release regression test

SEO metadata এবং sitemap filter-এ unit coverage আছে। এই release-এ `npm test` 102/102, TypeScript, সংশ্লিষ্ট ESLint files, `git diff --check`, isolated loopback-URL production build পাস করেছে। Build-এ Production DB connection করা হয়নি। Final deploy-এর পর live sitemap/robots ও indexed URL status আবার যাচাই করা release condition।
