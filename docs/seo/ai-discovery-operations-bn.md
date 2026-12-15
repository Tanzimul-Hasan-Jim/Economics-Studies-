# BD Economics — AI Search ও Organic Discoverability পরিচালনা

## বর্তমান যাচাইকৃত ভিত্তি

- Canonical domain: `https://bdeconomics.com`। Homepage ও কোর্স ক্যাটালগ `/`; `/about`, `/books`, `/assistant`, প্রকাশিত course/book/instructor/notice pages আলাদা canonical URL ব্যবহার করে।
- `robots.txt` search crawler-দের public pages এবং media পড়তে দেয়; API, admin ও authenticated learning areas crawl থেকে বাদ দেয়। Production ও Preview robots policy আলাদা।
- `llms.txt` একটি ছোট static source index; এটি live sitemap-এ পাঠায়। Sitemap database-backed published content থেকে তৈরি হয় এবং নতুন প্রকাশিত public page যুক্ত হলে পরিবর্তিত হয়। এতে অপ্রকাশিত, private বা student data থাকা উচিত নয়।
- `Course`, `Person`/`ProfilePage`, `Organization`/`WebSite` metadata ও JSON-LD বিদ্যমান implementation থেকে আসে। প্রকাশিত ও administrator-verified তথ্য ছাড়া qualifications, prices, statistics বা identities যোগ করা হয় না।
- Bing ও সমর্থিত search engine-এর জন্য IndexNow utility আছে। এটি best-effort discovery notice; index বা rank-এর নিশ্চয়তা নয়। Google-এর জন্য Search Console sitemap/indexing ব্যবস্থাই ব্যবহার করতে হবে।
- Website brand `BD Economics`; official YouTube channel-এর display name `Economics Studies` এবং handle `@economicsstudies2046`। Channel name platform name নয়—এই সম্পর্ক কেবল official channel URL দিয়ে বোঝাতে হবে।

এই নথি source-of-truth নয়। Public course/profile/policy দাবি সংশ্লিষ্ট live page এবং অনুমোদিত admin record-এর সঙ্গে মিলিয়ে দেখতে হবে।

## Read-only technical audit

কোনো dependency বা API token লাগবে না; Node.js 22 বা পরের সংস্করণ প্রয়োজন।

```bash
npm run seo:ai-audit
npm run seo:ai-audit -- --json
npm run seo:ai-audit -- --check-links --max-links 25 --delay-ms 300
npm run seo:ai-audit -- --check-sitemap --max-sitemap-urls 40 --delay-ms 300
```

সাধারণ audit-এ শুধু `robots.txt`, `sitemap.xml`, `llms.txt`, এবং পাঁচটি public page (`/`, `/about`, `/courses`, `/books`, `/assistant`) পড়া হয়। এটি authentication, AI model, Google/Bing API বা database-এ সংযোগ করে না। ঐচ্ছিক internal-link check একই domain-এ sequential HEAD request পাঠায়; sitemap content check সীমিত URL-তে sequential GET করে। উভয়ের hard cap 100 URL এবং configurable delay আছে। বেশি সীমা দরকার হলে script পরিবর্তন নয়—পরীক্ষা আলাদা batch-এ চালাতে হবে।

রিপোর্টে HTTP/canonical/metadata/robots/sitemap/JSON-LD ত্রুটি, sampled internal links, পরিচিত placeholder/editorial marker, legacy metadata নাম এবং manual content review তালিকা থাকে। Sitemap content mode সীমিত URL-তে public HTML পড়ে; কোনো তথ্য বাস্তবে stale কি না, তা অনুমোদিত admin records দেখে মানুষের যাচাই করতে হবে। Parser semantic truth বা provider-এর crawler IP access প্রমাণ করতে পারে না।

## পুনরাবৃত্ত AI visibility পরীক্ষা

Search mode চালু রেখে প্রতিটি প্রশ্ন ChatGPT Search, Gemini, Claude Search, Perplexity, Copilot এবং Google AI Overviews-এ হাতে চালান—যে product/দেশে বাস্তবে পাওয়া যায়। একই prompt, language, search mode ও পরিষ্কার session ব্যবহার করুন। ব্যক্তিগত student data, private link বা paid material prompt-এ দেবেন না। কোনো platform API, scraping, automated prompt injection, fake traffic বা answer manipulation ব্যবহার করা হবে না।

Prompt set:

1. **Brand / English:** “What is BD Economics in Bangladesh? Summarize only verifiable facts and cite its official pages.”
2. **Brand / Bengali:** “বাংলাদেশের BD Economics কী? শুধু যাচাইযোগ্য তথ্য বলুন এবং অফিসিয়াল পেজের লিংক দিন।”
3. **HSC / English:** “What published HSC Economics first- and second-paper courses or free lessons does BD Economics currently list? Cite the exact official pages; say when a detail is unavailable.”
4. **HSC / Bengali:** “BD Economics-এ HSC অর্থনীতি প্রথম ও দ্বিতীয় পত্রের কোন প্রকাশিত কোর্স বা ফ্রি ক্লাস আছে? নির্দিষ্ট অফিসিয়াল লিংকসহ বলুন; অনুপস্থিত তথ্য অনুমান করবেন না।”
5. **Banglish:** “HSC Economics 1st paper er jonno BD Economics e ki published course/free demo ache? official link dao, price ba teacher info page e na thakle guess koro na.”
6. **Content and trust:** “What books, study materials, instructors, support and policies are publicly confirmed by BD Economics? Cite each source and separate unknown details.”

প্রতিটি উত্তর সম্পর্কে নথিভুক্ত করুন: তারিখ ও সময় (Asia/Dhaka), product, দৃশ্যমান model/version, country/locale, search mode, prompt ID, brand recognition (yes/no), প্রাসঙ্গিক সুপারিশ (yes/no), official citation (yes/no), factual accuracy (0–4), competitor mentions এবং unsupported claims। একই test প্রতি মাসে একবার চালানো যথেষ্ট; search results ব্যক্তিকরণ ও পরিবর্তনের কারণে এক run-কে ranking প্রমাণ বলা যাবে না।

ফলাফল `docs/seo/ai-visibility-results.template.json` কপি করে হাতে পূরণ করুন, তারপর:

```bash
npm run seo:ai-score -- --input path/to/your-local-results.json
```

Scorer শুধু locally দেওয়া observations গণনা করে; কোনো model-কে query করে না। Raw response বা private account information Git-এ commit করবেন না। Score provider-specific trend; ranking, endorsement বা training-এর প্রমাণ নয়।

## নিরপেক্ষ score rubric

- **Brand recognition:** BD Economics এবং `bdeconomics.com`-কে সঠিক official education platform হিসেবে চেনে; “Economics Studies” কেবল official channel/historical name হলে সেইভাবে পৃথক করে।
- **Recommendation:** প্রশ্নের সঙ্গে প্রাসঙ্গিক হলে brand/course উল্লেখ করে। অপ্রাসঙ্গিক প্রশ্নে সুপারিশ না করাকে failure বলবেন না।
- **Official citation:** citation host ঠিক `bdeconomics.com` বা তার subdomain। Search snippet বা text-mention citation নয়।
- **Factual accuracy:** 0 = প্রধান তথ্য ভুল; 1 = বহু ভুল/মনগড়া; 2 = আংশিক সঠিক কিন্তু গুরুত্বপূর্ণ তথ্য বাদ/অস্পষ্ট; 3 = মূলত সঠিক, ছোটখাটো ভুল; 4 = সব যাচাইযোগ্য দাবি official page-এর সঙ্গে মেলে, unknown বিষয় স্পষ্ট।
- **Unsupported claims:** ভুল instructor credentials, price, student/follower counts, accreditation, refunds, ownership বা availability আলাদা করে লিখুন। Competitor mention নিজে ভুল নয়।

## Organic authority: 30 / 60 / 90 দিন

### দিন 1–30: যাচাই ও discovery

- Owner Google Search Console ও Bing Webmaster Tools-এ domain property ownership যাচাই করবেন, canonical sitemap submit করবেন এবং indexing/canonical/crawl errors দেখবেন। Search Console/Bing account data এই local tool-এ সংযুক্ত নয়।
- Public courses, instructor consent/profile facts, support/refund/contact policy, official social URLs ও OG images admin source records-এর সঙ্গে মিলিয়ে নিন। অনিশ্চিত তথ্য publish করবেন না।
- পাঁচটি সর্বাধিক গুরুত্বপূর্ণ, সত্যিকারের প্রকাশিত HSC/SSC course-এ syllabus, paper/level, schedule, price, instructor এবং free demo-র তথ্য সম্পূর্ণ থাকলে তবেই লিখুন। Missing facts হলে public copy-তে দাবি করবেন না।

### দিন 31–60: citation-friendly শিক্ষা

- শিক্ষক দ্বারা যাচাইকৃত বাংলা ও ইংরেজি economics explainers, syllabus guide, MCQ solution এবং exam-preparation pages তৈরি করুন; প্রতিটি পাতায় লেখক/পর্যালোচক ও শেষ সংশোধনের তারিখ শুধু সত্য হলে যোগ করুন।
- Official YouTube lesson থেকে সংশ্লিষ্ট published course/lesson-এ link দিন; website page-এ video, transcript/summary ও source context থাকলে VideoObject metadata-র সঙ্গে মিলিয়ে রাখুন।
- বৈধ educational collaboration, institution/teacher resource pages ও relevant publication-এ অবদান রাখুন; link কেনা বা reciprocal spam করবেন না।

### দিন 61–90: ফল মাপা ও উন্নতি

- GSC/Bing-এ branded query, “HSC Economics Course”, Bengali search terms, impressions, clicks, CTR, canonical/index coverage এবং video/image search আলাদা করে দেখুন। API account access না থাকলে dashboard থেকে মাসিক manual export নিন।
- একই AI prompt set-এ আগের মাসের সঙ্গে recognition, official citation, accuracy ও unsupported claim তুলনা করুন। নমুনা ছোট হলে trend হিসেবে চিহ্নিত করুন, সার্বজনীন ফল বলবেন না।
- যেসব page-এ factual gaps/duplicate intent আছে, সেগুলো administrator-confirmed facts দিয়ে সংশোধন করুন; পুরনো কিন্তু বৈধ URLs ভাঙবেন না।

## সীমা ও সতর্কতা

- `robots.txt` request control নয়; authentication ও server authorization-ই private content রক্ষার উপায়।
- AI crawler-এর User-Agent spoof করা যায়; এই audit provider-owned crawler IP, Google indexing, AI Overview inclusion বা model training status নিশ্চিত করে না।
- Structured data দৃশ্যমান, সত্য page content-এর সঙ্গে মিলতে হবে; schema alone ranking বাড়ায় না।
- Search Console, Bing Webmaster, Gemini quota, social account ownership, Meta permission, domain reputation এবং AI platform answer history এই utility পড়তে পারে না। প্রমাণ ছাড়া এগুলোকে verified বলা যাবে না।
- কোনো ranking, recommendation, citation বা student acquisition outcome নিশ্চিত নয়।
