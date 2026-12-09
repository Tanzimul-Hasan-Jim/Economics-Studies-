# Economics Studies — Production Launch Guide

**উদ্দেশ্য:** বর্তমান production architecture-এ সাইটটি বাণিজ্যিকভাবে চালুর আগে owner/admin কী কী যাচাই ও কনফিগার করবেন তার ব্যবহারিক নির্দেশিকা। এটি বর্তমান release `1a22e089` এবং বিদ্যমান Vercel + Neon + Next.js architecture ধরে লেখা। অনুমান করে production settings, database record বা secret পরিবর্তনের নির্দেশ দেওয়া হয়নি।

> **নিরাপত্তা:** কোনো API key, password, database URL, webhook secret বা payment credential চ্যাট, Git, screenshot কিংবা এই গাইডে দেবেন না। কেবল সংশ্লিষ্ট provider-এর secure dashboard/environment-variable panel ব্যবহার করুন। Production পরিবর্তনের আগে backup ও rollback পদ্ধতি নিশ্চিত করুন।

## Launch checklist: কোন কাজ বাধ্যতামূলক

### বাণিজ্যিক launch-এর আগে সম্পন্ন করুন

1. Vercel-এর commercial-উপযোগী plan এবং খরচের alert চালু করুন।
2. Neon-এর backup/restore সুবিধা আপনার নির্বাচিত plan-এ আছে কি না যাচাই করে isolated branch-এ restore drill করুন।
3. Production database-এর বাইরে আলাদা QA/staging database দিয়ে file upload ও payment sandbox পরীক্ষা করুন।
4. যে payment method গ্রাহককে দেখাবেন, সেটির end-to-end verification করুন। SSLCOMMERZ live না হলে যাচাইকৃত manual-payment প্রক্রিয়া রাখুন।
5. Gemini Tutor চালু থাকলে বাস্তব বাংলা ও ইংরেজি test request এবং usage/quota alert যাচাই করুন; না হলে launch-এর আগে feature-টি বন্ধ রাখার সিদ্ধান্ত নিন।
6. CSP report-only ফলাফল এবং browser error পর্যালোচনা করুন। সব প্রয়োজনীয় integration যাচাই না হওয়া পর্যন্ত production-এ enforcement জোর করে চালু করবেন না।
7. বাস্তব Android ও iPhone-এ acceptance test সম্পন্ন করুন।
8. Handover-এর আগে privacy/terms/refund/support তথ্য, admin ownership, backup owner এবং incident contact নির্ধারণ করুন।

### ঐচ্ছিক বা মালিকের সিদ্ধান্তনির্ভর

- নিজস্ব branded domain: `.vercel.app`-এ সাইট চালানো যায়; ব্যবসায়িক পরিচিতি, payment callback ও password-reset link-এর জন্য নিজস্ব domain সুপারিশকৃত।
- WAF custom rules: Vercel-এর automatic DDoS protection আগে থেকেই থাকে; অতিরিক্ত পথ-ভিত্তিক rate-limit rule traffic/log দেখে নির্ধারণ করুন।
- PWA ও Android APK: ওয়েবসাইট launch সম্পন্ন না হওয়া পর্যন্ত আলাদা রাখুন।
- উন্নত analytics, বেশি retention বা অতিরিক্ত database capacity: প্রকৃত usage দেখে পরে সিদ্ধান্ত নিন।

## 1. Vercel hosting, commercial plan ও Firewall

### Plan ও আনুমানিক খরচ

Economics Studies-এ course/book বিক্রি বা অন্য বাণিজ্যিক কার্যক্রম থাকলে Hobby plan-এর non-commercial সীমার সঙ্গে তা মেলে না। Owner-কে Vercel Pro বা উপযুক্ত commercial plan নির্বাচন করতে হবে। Vercel-এর প্রকাশিত Pro মূল্য বর্তমানে **$20/মাস**, সঙ্গে **$20 usage credit**; অতিরিক্ত usage, seat বা add-on আলাদা হতে পারে। Dashboard-এ কেনার আগে বর্তমান মূল্য ও tax যাচাই করুন।

### Owner-এর dashboard ধাপ

1. Vercel-এ সঠিক Team/Account খুলুন → **economics-studies** project নির্বাচন করুন।
2. **Settings → Billing/Plan** থেকে commercial plan ও billing owner যাচাই করুন। Plan পরিবর্তন শুধু account owner করবেন।
3. **Team Settings → Billing → Spend Management** খুলুন। Owner-অনুমোদিত মাসিক সীমা বেছে email alert চালু করুন। 50%, 75%, 100% alert ব্যবহার করুন যদি dashboard-এ থাকে। “Pause deployments/production” চালু করলে সাইট 503 দিতে পারে; downtime অনুমোদিত না হলে pause না করে alert-only রাখুন।
4. Project → **Firewall** খুলে automatic DDoS mitigation/status দেখুন। mitigation-এর জন্য আলাদা rule প্রয়োজন হয় না।
5. **Firewall → Configure/Rules**-এ custom rate-limit/WAF rule যোগ করার আগে প্রথমে **Log/observe** mode ব্যবহার করুন। Logs-এ false positive নেই নিশ্চিত হয়ে, নির্দিষ্ট public API path-এ সীমিত rule দিন। Login, payment return/IPN, cron, static asset বা provider callback-এ blanket challenge/rate-limit দেবেন না।
6. Deployments/Functions/Firewall logs-এ 4xx/5xx, challenge এবং blocked request দেখুন। Alert threshold ও rule owner নথিভুক্ত করুন।

### মূল্য সম্পর্কে

Automatic DDoS mitigation সব plan-এ অন্তর্ভুক্ত বলে Vercel জানায়; custom WAF/rate limiting-এর সুবিধা ও usage মূল্য plan অনুযায়ী বদলাতে পারে। Vercel-এর WAF pricing পৃষ্ঠায় Pro-তে allowed rate-limit request-এর প্রতি 1M-এর জন্য **$0.50** উল্লেখ আছে—সক্রিয় করার আগে dashboard-এর বর্তমান হিসাব দেখুন।

## 2. Neon database backup, recovery ও restore drill

Production schema-তে migration `0016` বর্তমান release-এর আগে যাচাই করা হয়েছে; এই launch guide কোনো নতুন migration চায় না। Backup-এর বাস্তব artifact ও restore drill আলাদাভাবে owner-কে প্রমাণ করতে হবে।

### আনুমানিক খরচ ও plan যাচাই

Neon Free plan-এ সীমিত instant restore window (প্রকাশিত plan অনুযায়ী 6 ঘণ্টা, নির্দিষ্ট storage/change সীমাসহ) এবং সীমিত manual snapshot থাকে। Launch usage-based plan-এর প্রকাশিত typical spend **প্রায় $15/মাস**—এটি নিশ্চয়তা বা fixed subscription নয়। Published rates-এ PG storage **$0.35/GB-মাস**, Object Storage **$0.023/GB-মাস**, 500GB-এর বেশি egress **$0.09/GB**, scheduled backup history **$0.09/GB-মাস**, instant restore history **$0.20/GB-মাস** দেখা যায়। বাস্তব মূল্য অঞ্চল, usage ও plan অনুসারে Console-এ নিশ্চিত করুন।

### নিরাপদ restore drill

1. Neon Console → **Project → Branches**-এ production branch ও database নাম সঠিক কি না মিলিয়ে নিন।
2. **Billing/Usage**-এ plan, storage, compute, egress, restore history এবং spend alert দেখুন। Owner-এর বাজেটসীমা অনুযায়ী alert/spending limit সেট করুন।
3. **Branches → Create branch** থেকে production branch-এর timestamp-ভিত্তিক আলাদা recovery branch তৈরি করুন; সম্ভব হলে ঘটনা-পূর্ব সময় বেছে নিন। এটি production root branch overwrite করে না।
4. Recovery branch-এর connection string শুধু অনুমোদিত QA runner/secret store-এ দিন। Production URL যেন local `.env` বা QA environment-এ না থাকে তা যাচাই করুন।
5. Recovery branch-এ read-only যাচাই করুন: পরিচিত course/book row, migration history, প্রয়োজনীয় relation, PDF/link metadata এবং record count. Course/book/payment/user record edit বা delete করবেন না।
6. Drill-ын সময়, branch, timestamp, query/checklist, owner, outcome-কে private operations log-এ লিখুন; connection string বা ব্যক্তিগত তথ্য log করবেন না।
7. Incident না থাকলে root production branch restore করবেন না। Restore/branch promotion কেবল owner-এর explicit incident approval ও backup যাচাইয়ের পর।

**Restore-এ সতর্কতা:** root branch-এ restore schema ও data বদলাতে পারে এবং active connection ব্যাহত করতে পারে। প্রথমে recovery branch-এ পরীক্ষা করুন।

## 3. Neon Object Storage, CORS ও direct video upload

এই অ্যাপ course/video upload-এর জন্য browser-এ signed direct upload ব্যবহার করে; বর্তমান app validation-এর course video সীমা **50 MiB**। Storage credential browser-এ যায় না। Existing bucket-এ বাস্তব CORS rule কী আছে, তা না দেখে কোনো wildcard rule যোগ করবেন না।

### Dashboard ও environment variables

Neon Console → project → **Connect → Storage** (কিছু UI-তে Storage/Connect) থেকে endpoint, region ও access credentials পাওয়া যায়। Vercel → Project → **Settings → Environment Variables**-এ নিচের server-only variables-এর Production scope পরীক্ষা করুন:

| Variable | কাজ |
|---|---|
| `AWS_ENDPOINT_URL_S3` | Neon Object Storage S3 endpoint |
| `AWS_ACCESS_KEY_ID` | server-side storage access key |
| `AWS_SECRET_ACCESS_KEY` | server-side secret key |
| `AWS_REGION` | bucket/endpoint-এর region |

`NEXT_PUBLIC_` prefix দেবেন না। Secret value terminal output, issue, screenshot বা source control-এ প্রকাশ করবেন না। Preview-এ Production credential কপি করবেন না; Preview database ও storage আলাদা না থাকলে সেখানে upload test করবেন না।

### CORS ও upload যাচাই

1. Neon-এর S3-compatible `GetBucketCors`/Console bucket configuration দিয়ে বর্তমান bucket `assets`-এর CORS rule **read-only** দেখুন। Neon-created bucket-এ default CORS থাকতে পারে; S3 `CreateBucket` দিয়ে তৈরি bucket-এ CORS rule নাও থাকতে পারে।
2. Production browser origin-কে exact allowlist-এ রাখুন; production-এ wildcard `*` এড়িয়ে চলুন। Browser থেকে `POST` direct upload-এর জন্য প্রয়োজনীয় headers/method provider docs ও Network panel-এ যাচাই করুন।
3. CORS বদলানো দরকার হলে প্রথমে isolated QA bucket-এ প্রয়োগ করে test করুন; Production CORS পরিবর্তনে owner approval নিন। `DeleteBucketCors` দিলে browser upload বন্ধ হতে পারে।
4. Isolated QA account দিয়ে ছোট অনুমোদিত video দিন: upload progress শেষ হয়, object key/URL আসে, page refresh-এর পর video খোলে, play/pause/seek কাজ করে, invalid type/অতিরিক্ত size প্রত্যাখ্যাত হয়।
5. Network panel-এ upload সরাসরি Neon storage origin-এ যাচ্ছে কি না দেখুন; app server-এ raw video/Base64 পাঠানো হচ্ছে না নিশ্চিত করুন। Private PDF/course materials public-read করবেন না।
6. Production-এ real upload কেবল owner-approved maintenance window-তে, স্পষ্টভাবে QA object হিসেবে এবং delete/cleanup plan থাকলে করুন; production content record তৈরি বা বদলাবেন না।

Object Storage মূল্য বর্তমানে প্রায় **$0.023/GB-মাস**; egress/অন্যান্য usage আলাদা হতে পারে।

## 4. SSLCOMMERZ sandbox ও secure manual payment

### SSLCOMMERZ sandbox

1. Merchant-এর SSLCOMMERZ account-এ sandbox access/credential নিন। **Sandbox ও Live credential আলাদা**; dashboard-এ environment স্পষ্টভাবে চিহ্নিত করুন।
2. এই project-এ Vercel Preview/local-এ external side effects নিরাপত্তার কারণে বন্ধ থাকে। তাই Preview-তে আসল gateway transaction বা production storage upload কাজ নাও করতে পারে। Preview-তে production key দেবেন না। Sandbox end-to-end test-এর জন্য isolated database-সহ অনুমোদিত staging runtime প্রয়োজন; staging ব্যবস্থা না থাকলে আগে সেই ব্যবস্থা owner/developer-কে করতে হবে।
3. Isolated staging-এ server-only variables দিন: `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, `SSLCOMMERZ_SANDBOX=true`, `SITE_URL=https://<staging-domain>`। Staging database অবশ্যই production থেকে আলাদা।
4. Merchant panel-এ IPN URL দিন: `https://<staging-domain>/api/payments/sslcommerz/ipn`। App-এর return path: `/api/payments/sslcommerz/return`। Provider-এর server-to-server validation, amount, currency, transaction status ও local order association সফল না হলে payment approve করবেন না। শুধু browser return URL-কে proof ধরবেন না।
5. Provider-এর official sandbox test credential/instrument ব্যবহার করে success, cancel/failure এবং duplicate callback পরীক্ষা করুন। Sandbox transaction-কে production enrollment/payment হিসেবে তৈরি করবেন না।
6. Live launch-এর আগে merchant live approval/credentials, callback domain, refund/chargeback/contact policy ও provider validation owner দ্বারা নিশ্চিত করুন। `SSLCOMMERZ_SANDBOX=false` কেবল অনুমোদিত live configuration-এ।

### Manual payment-এর নিরাপদ পদ্ধতি

1. Student-কে কেবল বর্তমান admin-configured payment instruction/QR/merchant account ব্যবহার করতে বলুন। Wallet PIN, OTP বা password কখনো চাইবেন না।
2. Student-এর দেওয়া provider, TrxID, sender/receiver, amount ও সময় মিলিয়ে official merchant app/statement-এ transaction নিজে যাচাই করুন। SMS screenshot বা user screenshot একা যথেষ্ট নয়।
3. একই TrxID অন্য request-এ ব্যবহৃত হয়েছে কি না এবং amount ঠিক কি না পরীক্ষা করুন।
4. কেবল verified, matching, non-duplicate transaction হলে Admin → **Payments**-এ সংশ্লিষ্ট request approve করুন। সন্দেহ হলে pending রাখুন ও student-কে support channel-এ জানান।
5. “Archive” queue থেকে সরায়; record মুছে ফেলার সমান নয়। Payment audit trail সংরক্ষণ করুন।

SSLCOMMERZ merchant transaction fee নির্দিষ্টভাবে স্থির নয়; merchant contract, payment method ও tax অনুযায়ী লিখিত rate নিন।

## 5. CSP report review ও safe enforcement

বর্তমান app `CSP_MODE=report-only`-এ browser-কে policy violation report করে, কিন্তু `middleware.ts`-এ `report-uri`/`report-to` endpoint নেই। তাই violation স্বয়ংক্রিয়ভাবে central report database-এ জমা হবে ধরে নেবেন না; browser Console/Network ও Vercel request logs-এ হাতে পর্যবেক্ষণ দরকার।

1. Vercel Project → **Settings → Environment Variables**-এ Production-এর `CSP_MODE` বর্তমান `report-only` কি না যাচাই করুন।
2. Production URL-এ browser DevTools → Network → document response-এর `Content-Security-Policy-Report-Only` header এবং Console-এর CSP warning দেখুন। Chrome/Edge, Firefox এবং iPhone Safari-তে Home, Courses, Books, login, AI Tutor, YouTube/video, payment redirect (sandbox only), storage preview এবং admin pages-এর অনুমোদিত flow দেখুন।
3. প্রতিটি blocked origin/inline script legit কিনা, policy-তে অনুমোদিত হওয়া দরকার কিনা যাচাই করুন। অপরিচিত origin অনুমোদন করবেন না; nonce bypass বা `'unsafe-eval'` যোগ করে warning ঢাকবেন না।
4. Preview-তে payment/storage external side effects disabled থাকতে পারে—এ কারণে Preview test সম্পন্ন হলেই সেই integrations CSP-compatible প্রমাণ হয় না। Isolated staging integration দরকার।
5. সব user-critical integration যাচাই ও CSP warnings সমাধানের পরই owner enforcement অনুমোদন বিবেচনা করবেন। `CSP_MODE=enforce` বদলালে নতুন deployment লাগে; আগে Preview/staging-এ পরীক্ষা করুন। Production enforcement-এ প্রয়োজনীয় page/script/payment/video নষ্ট হলে আগের `report-only` মানে rollback করে redeploy করুন।

## 6. Gemini quota, usage ও privacy

### Variables

Production server-এ বর্তমান key নিরাপদে আছে কি না Google AI Studio ও Vercel scope-এ মিলিয়ে দেখুন:

- `GEMINI_API_KEY` — production server-side key।
- `GEMINI_MODEL` — app-এর বর্তমান configured model `gemini-3.8-flash`; Google project-এ modelটি available/permission আছে কি না যাচাই করুন। Availability name দেখে অনুমান করবেন না।
- Preview test হলে আলাদা `GEMINI_PREVIEW_ENABLED=true` এবং **আলাদা** `GEMINI_PREVIEW_API_KEY` লাগে; production key পুনর্ব্যবহার করবেন না।

কোনো key `NEXT_PUBLIC_` দিয়ে প্রকাশ করবেন না। AI Studio → **Dashboard → Usage / Rate limits**-এ RPM, TPM, RPD, errors ও project usage দেখুন; quota/usage notification বা monthly spend cap সুবিধা থাকলে owner budget অনুযায়ী সেট করুন। Google-এর modelভেদে দাম/token rate বদলায়; AI Studio pricing page-এ ব্যবহৃত model ও input/output token দিয়ে হিসাব করুন। নির্দিষ্ট মাসিক খরচ usage না জেনে বলা যায় না।

### বাস্তব ছোট পরীক্ষা

1. Owner-approved test account দিয়ে বাংলায় একটি সাধারণ economics প্রশ্ন এবং ইংরেজিতে আরেকটি ছোট প্রশ্ন করুন; Banglish প্রশ্নেও ভাষা-আচরণ যাচাই করুন।
2. উত্তরের ভাষা, latency, provider error, rate-limit/quota এবং browser console দেখুন। কেবল `/availability` status endpoint যথেষ্ট নয়।
3. Usage dashboard-এ test request দেখা যায় এবং প্রত্যাশিত project/key-তে charge/quota গণনা হচ্ছে নিশ্চিত করুন। অতিরিক্ত repeated test করবেন না।
4. Live response ব্যর্থ হলে error code/provider message ও project model access পরীক্ষা করুন। অনুমোদন ছাড়া ব্যয়বহুল model-এ switch করবেন না।
5. AI Tutor launch feature হলে quota/error handling ও Bengali response গ্রহণযোগ্য না হওয়া পর্যন্ত owner সিদ্ধান্ত নিন: feature সংশোধন/credential ঠিক করা অথবা AI Tutor সাময়িকভাবে প্রকাশ না করা।

Google-এর Free/Paid data-use শর্ত আলাদা হতে পারে; শিক্ষার্থীর ব্যক্তিগত তথ্য prompt-এ না দিতে UI/privacy policy-তে নির্দেশনা দিন এবং ব্যবহারের আগে Google-এর বর্তমান terms/privacy শর্ত owner যাচাই করুন।

## 7. Custom domain, DNS, SSL, auth origin ও callbacks

নিজস্ব domain এখনো না থাকলে এটি owner-এর পছন্দ; তবে branded commercial handover-এ সুপারিশকৃত। Cloudflare Registrar-এর `.com`-এর প্রকাশিত estimate **প্রায় $11.17/বছর**; tax/renewal/registrar ভেদে বদলায়। কেনার আগে বর্তমান checkout price যাচাই করুন।

1. Domain owner/organization-এর নামে কিনুন; personal developer account-এ আটকে রাখবেন না। MFA চালু ও recovery contact সংরক্ষণ করুন।
2. Vercel dashboard → economics-studies Project → **Settings → Domains** (অথবা dashboard-এর Domains) → root domain এবং প্রয়োজন হলে `www` যোগ করুন।
3. Vercel যে project-specific DNS record দেখায় সেটিই registrar/DNS provider-এ বসান। উদাহরণের A/CNAME blindly কপি করবেন না; account/project অনুযায়ী record ভিন্ন হতে পারে। Existing email MX/TXT record মুছবেন না।
4. Vercel-এ domain **Valid Configuration** হওয়া এবং SSL certificate provision হওয়া পর্যন্ত অপেক্ষা করুন। HTTPS redirect, root/`www` canonical choice, `/courses` ও `/books` যাচাই করুন।
5. Vercel → Settings → Environment Variables → Production-এ `SITE_URL=https://<canonical-domain>` দিন। এটি auth/email link/payment callback-এর public base URL; Preview-তে আলাদা Preview URL ব্যবহার করুন।
6. App যদি same-origin session cookie ব্যবহার করে, নতুন domain-এ login/logout/refresh যাচাই করুন। Password-reset/email link থাকলে নতুন canonical URL থেকে তৈরি হচ্ছে দেখুন; stale `.vercel.app` origin যেন না থাকে। External OAuth provider configured থাকলে তার allowed origin/callback list-ও owner আপডেট করবেন; কোনো OAuth provider অনুমান করে যোগ করবেন না।
7. SSLCOMMERZ merchant panel-এ নতুন domain-এর `https://<domain>/api/payments/sslcommerz/ipn` এবং return callback configure করুন; sandbox/staging এবং Live আলাদা রাখুন।
8. Neon Object Storage bucket CORS-এ কেবল প্রয়োজনীয় Production origin যোগ করুন, exact domain ব্যবহার করুন; test শেষে stale preview origin সরানোর আগে active workflow যাচাই করুন।

DNS propagation-এর সময় অঞ্চল/TTL অনুসারে কয়েক মিনিট থেকে 24–48 ঘণ্টা লাগতে পারে।

## 8. Physical Android ও iPhone acceptance test

Browser emulation বাস্তব device test-এর বিকল্প নয়। Owner/team-এর হাতে বাস্তব ফোনে এই checklist চালান; model, OS, browser version, network এবং ফল নথিভুক্ত করুন।

1. Android: Chrome stable; iPhone: Safari stable। Wi-Fi এবং cellular—দুই network-এ site খুলুন।
2. Public Home, Courses, Books, Course Details, Book Details/PDF ও AI Tutor page খুলুন। Existing production record অপরিবর্তিত আছে কি না visually মিলিয়ে নিন।
3. Bengali/English language বদলান, page navigation ও refresh-এর পর language বজায় থাকে কি না দেখুন; light/dark toggle পরীক্ষা করুন।
4. 320–430 CSS px-সদৃশ narrow viewport-এ horizontal scroll, clipped text, modal/drawer, touch target ও keyboard/input আচরণ দেখুন। Browser zoom/OS text scaling থাকলে অন্তত একবার বড় text-এ দেখুন।
5. যেসব course-এ অনুমোদিত demo video আছে সেগুলোতে thumbnail, play/pause, seek, audio, fullscreen, rotate, close/reopen এবং slow network/error আচরণ পরীক্ষা করুন। Demo video না থাকলে “যাচাই হয়নি” লিখুন।
6. Login, sign-up/forgot password (চালু থাকলে) ও payment instruction flow দেখুন; বাস্তব payment করবেন না। Payment test কেবল isolated sandbox staging-এ।
7. AI Tutor-এ একটি ছোট Bengali, একটি English, একটি Banglish test করুন; provider error/slow network এবং submit button/input কার্যকর কি না দেখুন।
8. ফলাফল নিয়ে owner-এর acceptance sign-off নিন। PWA install prompt/offline cache ও Android APK এই website acceptance checklist-এর বাইরে থাকবে।

## 9. Final customer handover

Handover meeting-এ owner/admin-এর সঙ্গে নিচের সবকিছু একে একে নিশ্চিত করুন:

- [ ] Production URL/domain, Vercel team/project owner, billing owner, deployment/rollback owner। Current release reference: `1a22e089`; prior known stable reference `09a424d`—rollback প্রয়োজন হলে Vercel deployment rollback ব্যবহার করে owner compatibility যাচাই করবেন।
- [ ] Neon project/branch owner, backup schedule/retention, recovery branch drill result, incident contact; secret URL নয়, access ownership handover করুন।
- [ ] Admin login কাজ করে, MFA/strong password policy অনুসৃত, account recovery কে পরিচালনা করবে নির্ধারিত; কোনো test account থাকলে owner-approvedভাবে নিষ্ক্রিয় করুন।
- [ ] Course/book catalog, current thumbnails/PDF links ও order/payment status spot-check; production record count/record edit প্রয়োজন নেই।
- [ ] Manual payment verification SOP, SSLCOMMERZ sandbox/live status, refund/escalation contact; PIN/OTP কখনো সংগ্রহ নয়।
- [ ] Gemini quota/billing owner, support expectation, Bengali/English test evidence; API key handover নয়—account ownership দিন।
- [ ] Privacy policy, Terms, refund/cancellation, contact/support details, data retention ও student support responsibility প্রকাশিত/অনুমোদিত।
- [ ] Outage/reporting channel, Vercel/Neon bill alerts কে দেখবে, backup restore কে অনুমোদন করবে, security incident এ কাকে ফোন করবে।
- [ ] `.env.example`, admin guide ও operations runbook দেওয়া; actual `.env`, key, database URL, production screenshot with private data handover নয়।
- [ ] Owner sign-off: launch date, payment mode, known limitations, mobile test results, rollback/contact path।

## 10. বর্তমান environment variables — কোথায় ও কীভাবে

Vercel → Project → **Settings → Environment Variables**-এ value যোগ/পরিবর্তন করুন। Scope (Production/Preview/Development) আলাদা করে নির্বাচন করুন; Save-এর পরে নতুন deployment ছাড়া অনেক variable কার্যকর হয় না। Production value কপি করে Preview-তে দেবেন না। `.env.example` হলো variable নামের reference, secret value নয়।

| Variable | Production কখন লাগে | সতর্কতা |
|---|---|---|
| `DATABASE_URL` | pooled Neon connection | Production branch-এর; Preview আলাদা branch |
| `DATABASE_URL_UNPOOLED` | direct Neon connection/migration tooling | local command চালানোর আগে safety target যাচাই; production URL local test-এ নয় |
| `SITE_URL` | canonical HTTPS domain | domain বদলের পর update এবং নতুন deploy |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | initial/admin bootstrap setup অনুযায়ী | existing account reset variable বদলে হবে ধরে নেবেন না; secret, strong value |
| `CRON_SECRET` | notification cron endpoint | দীর্ঘ random secret; URL/log/chat-এ নয় |
| `RATE_LIMIT_HASH_SECRET` | stable rate-limit identity hashing (recommended) | আলাদা random secret রাখুন; rotate করলে rate-limit buckets reset হতে পারে |
| `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION` | upload/storage | server-only, production bucket credential |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | AI Tutor | provider project/model/quota যাচাই |
| `GEMINI_PREVIEW_ENABLED`, `GEMINI_PREVIEW_API_KEY` | authorized Preview AI test only | dedicated Preview key; Production key নয় |
| `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, `SSLCOMMERZ_SANDBOX` | gateway checkout | sandbox/live পৃথক; Preview side effect restriction মনে রাখুন |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | email notification/reset flow, configured feature অনুযায়ী | SMTP password secret; test inbox ব্যবহার করুন |
| `CSP_MODE` | বর্তমান `report-only`; owner-approved enforcement হলে `enforce` | warning review ও integration tests ছাড়া enforce নয় |

Vercel-এর system `VERCEL_ENV` নিজে override করবেন না। যেসব optional variable অনুপস্থিত, সেগুলো অকারণে বানাবেন না।

## 11. Owner বনাম নিরাপদে সহায়তা করা যায় এমন কাজ

### Owner/provider administrator করবেন

- Plan কেনা/upgrade, spend budget, billing card, tax ও provider terms গ্রহণ।
- Neon plan/backup/billing পরিবর্তন এবং restore/promotion অনুমোদন।
- Production environment secret তৈরি/rotate/paste করা।
- DNS/domain কেনা, nameserver/record বদল, mail DNS অক্ষুণ্ণ রাখা।
- SSLCOMMERZ merchant account, sandbox/live credentials, fees/refund rules/callback registration।
- Gemini AI Studio account, quota/spend cap ও data terms।
- Production payment approve, production content/admin account/data edit।
- Real Android/iPhone হাতে নিয়ে acceptance sign-off; launch decision।

### নিরাপদ সীমার মধ্যে সহায়তা করা যায়

- Read-only configuration review, dashboard screenshot/metadata দেখে ভুল scope বা missing item শনাক্ত করা (secret values ঢেকে)।
- Isolated QA branch-এ synthetic tests/restore drill পরিকল্পনা, test result log ও user guide লেখা।
- Provider dashboard-এ owner নিজে সেটিং করার জন্য exact checklist দেওয়া; change preview/rollback plan তৈরি।
- Production-এ read-only smoke checks এবং owner-approved test request; কোনো paid API call/transaction আগে explicit budget approval প্রয়োজন।
- Code fix, deploy, DNS/database/secret changes—এই guide-এর কাজের মধ্যে অন্তর্ভুক্ত নয়; আলাদা approval লাগবে।

## 12. Official references and cost caveat

USD figures are public list prices checked for this guide, not a quote. Tax, regional rates, usage, contract discount, included credits and plan terms can change. Confirm in the provider's own billing dashboard before purchase.

- [Vercel pricing](https://vercel.com/pricing), [commercial-use/fair-use policy](https://vercel.com/docs/limits/fair-use-guidelines), [DDoS mitigation](https://vercel.com/docs/vercel-firewall/ddos-mitigation), [Firewall pricing](https://vercel.com/docs/vercel-firewall/vercel-waf/usage-and-pricing), [Spend Management](https://vercel.com/docs/spend-management)
- [Vercel custom domains](https://vercel.com/docs/domains/set-up-custom-domain)
- [Neon plans and pricing](https://neon.com/docs/introduction/plans), [branch restore](https://neon.com/docs/postgres/backup-restore/branch-restore), [Object Storage overview](https://neon.com/docs/storage/overview), [S3 compatibility and CORS](https://neon.com/docs/storage/s3-compatibility)
- [Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing), [Google AI Studio usage/cost controls](https://blog.google/innovation-and-ai/technology/developers-tools/more-control-over-gemini-api-costs/)
- [SSLCOMMERZ sandbox portal](https://sandbox-gw.sslcommerz.com/), [SSLCOMMERZ sandbox documentation](https://sandbox-gw.sslcommerz.com/docs)
- [Cloudflare Registrar pricing](https://pricing.registrar.cloudflare.com/?q=com)

**PWA ও Android APK:** এই launch guide-এর বাইরে। Website launch ও customer handover শেষ না হওয়া পর্যন্ত এগুলোর code/config/cache behavior production release-এ মেশাবেন না।
