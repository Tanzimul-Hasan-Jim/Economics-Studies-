# Economics Studies
## Project Documentation & User Manual

**প্রকল্প:** Economics Studies learning platform
**ডকুমেন্টের ধরন:** ডেভেলপার হ্যান্ডবুক + অ্যাডমিন গাইড + শিক্ষার্থী/ভিজিটর ব্যবহারবিধি
**যাচাইয়ের তারিখ:** ৮ ডিসেম্বর ২০২৬
**ভাষা:** বাংলা; code, API, database ও UI-এর আসল নাম ইংরেজিতে রাখা হয়েছে।

> এই নথি repository-র কোড, Prisma schema, deployment configuration, `ADMIN_SETUP.md` এবং `http://localhost:3000`-এ চলমান ওয়েবসাইট দেখে তৈরি। Screenshots স্থানীয় development runtime থেকে নেওয়া। Admin ও signed-in student-এর ব্যক্তিগত screen-এর screenshot যোগ করা হয়নি, কারণ authenticated account দিয়ে session তৈরি করা হয়নি; সেসব workflow-এর নির্দেশনা source code থেকে যাচাই করা। `.env.local` এবং কোনো secret value নথিতে অন্তর্ভুক্ত নয়।

## সূচিপত্র

1. [Project overview ও architecture](#1-project-overview-ও-architecture)
2. [Technology stack](#2-technology-stack)
3. [Project structure](#3-project-structure)
4. [বাস্তব UI walkthrough ও screenshot](#4-বাস্তব-ui-walkthrough-ও-screenshot)
5. [Visitor ও student user manual](#5-visitor-ও-student-user-manual)
6. [Admin panel guide](#6-admin-panel-guide)
7. [Business logic ও code map](#7-business-logic-ও-code-map)
8. [Database documentation](#8-database-documentation)
9. [API reference](#9-api-reference)
10. [Installation ও local setup](#10-installation-ও-local-setup)
11. [Deployment, backup ও maintenance](#11-deployment-backup-ও-maintenance)
12. [Troubleshooting](#12-troubleshooting)
13. [নিরাপত্তা ও operational notes](#13-নিরাপত্তা-ও-operational-notes)
14. [Source verification index](#14-source-verification-index)

---

## 1. Project overview ও architecture

Economics Studies হলো economics course discovery, online learning ও course administration platform। Visitor public course ও book catalog দেখতে পারে; learner account খুলে approval পাওয়ার পর course payment/enrollment করে lesson, live class, quiz, assignment ও certificate flow ব্যবহার করে। Admin একই ওয়েব অ্যাপের `/admin` workspace থেকে course, learner, payment, content এবং site settings পরিচালনা করে।

### 1.1 মূল user role

| Role | কী করতে পারে |
|---|---|
| Visitor | Catalog, published course/book detail, About Us ও assistant landing দেখতে পারে; signup/login করতে পারে। |
| Student | Approved account দিয়ে sign in, payment request, enrollment-পরবর্তী learning, quiz, assignment, Q&A, review, notification, profile ও certificate ব্যবহার করে। |
| Admin | Admin workspace-এ content ও account পরিচালনা, payment review, course/assignment moderation, settings ও notices পরিচালনা করে। Server-side route-এ role যাচাই হয়। |

### 1.2 Request থেকে data পর্যন্ত

1. Next.js App Router `app/`-এর page অথবা API route resolve করে।
2. Shared layout session language, theme, header/footer এবং site settings যুক্ত করে।
3. Client component UI event অনুযায়ী `/api/...` request করে।
4. Route handler session/role/ownership যাচাই করে এবং Zod দিয়ে input validate করে।
5. Domain/store helper business rule চালায়; Prisma PostgreSQL/Neon-এ row ও JSONB data রাখে।
6. File upload S3-compatible object storage-এ থাকে; local development-এ কিছু path filesystem-backed হতে পারে। Protected learning material authorization পার হয়ে stream হয়।
7. Scheduled learning notifications server worker অথবা secured cron endpoint-এ process হয়।

### 1.3 Route map

| URL | উদ্দেশ্য |
|---|---|
| `/` | স্থায়ীভাবে `/courses`-এ redirect। |
| `/courses`, `/courses/[id]`, `/courses/[id]/enroll` | Catalog, course detail, enrollment/payment initiation। |
| `/books`, `/books/[id]` | Published book catalog ও detail/order flow। |
| `/about` | প্রতিষ্ঠান পরিচিতি, mission/vision/values ও published updates। |
| `/assistant` | Course context-ভিত্তিক study assistant। |
| `/signup`, `/login`, `/forgot-password`, `/reset-password` | Account ও recovery। |
| `/dashboard`, `/dashboard/my-courses`, `/dashboard/assignments` | Student summary, enrollment ও assignment workspace। |
| `/learn/[courseId]`, `/quizzes/[courseId]/[weekIndex]` | Course player ও weekly quiz। |
| `/certificates/[courseId]`, `/leaderboard/[courseId]`, `/live-updates`, `/profile` | Certificate, leaderboard, notices এবং profile। |
| `/admin`, `/admin/preview/courses`, `/admin/preview/courses/[courseId]` | Admin workspace ও preview। |

---

## 2. Technology stack

| স্তর | ব্যবহৃত প্রযুক্তি | ব্যবহার |
|---|---|---|
| Language | TypeScript, JavaScript, CSS | App, API, business logic, styles। |
| Web framework | Next.js 15 App Router | Server/client pages, API route handlers, production build। |
| UI | React 19, Tailwind CSS 3, Radix UI primitives, shadcn-style local UI components, Lucide icons | Responsive forms, dashboard, accessible controls, icons। |
| Database | PostgreSQL; Neon adapter / `pg`; Prisma 7 | Relational data, JSONB course/settings data, migrations। |
| Validation/auth | Zod 4, `bcryptjs`, secure session cookie logic | Request validation, password hashing, session/account control। |
| File/object storage | AWS SDK S3 clients, Neon Object Storage compatible endpoint | Uploaded images, materials, PDFs, assignment files, QR assets। |
| Email | Nodemailer / SMTP | Password recovery and supported learning notifications। |
| Payment | SSLCOMMERZ integration; manual wallet flow; optional Android SMS relay | Payment checkout or payment-match assistance; admin still reviews payment before enrollment. |
| AI | Google Gemini API (optional) | Study assistant and admin question suggestions when configured। |
| Runtime/deploy | Node.js `>=22.12.0`; Vercel config exists | Local Node server or configured production host। |
| Tests/tooling | ESLint 9, TypeScript, Node test runner | Static checks and six domain test files invoked by `npm test`। |

---

## 3. Project structure

| Path | দায়িত্ব |
|---|---|
| `app/` | App Router pages, layouts ও `app/api/**/route.ts` API endpoints। |
| `app/courses/` | Course catalog, detail, enrollment route। |
| `app/books/`, `app/about/`, `app/assistant/` | Public book, organization, assistant pages। |
| `app/dashboard/`, `app/learn/`, `app/quizzes/` | Student workspace ও learning routes। |
| `app/admin/` | Admin workspace ও preview pages। |
| `app/api/` | Auth, catalog, learning, payments, admin, upload, integrations ও scheduled handlers। |
| `components/` | Site header/footer, course player, admin panel/editor, form, language/theme, reusable UI। `components/ui/` contains low-level primitives। |
| `lib/` | Domain rules, auth, database stores, payment, grading, notifications, schedule, storage, i18n। |
| `lib/i18n/` | Language provider, English/Bengali messages and field resolver। |
| `prisma/schema.prisma` | PostgreSQL data model and relations। |
| `prisma/migrations/` | Ordered SQL schema migrations (`0001`–`0015` in this checkout)। |
| `scripts/` | Database checks/imports and object-storage migration/sync helpers। |
| `data/` | Local/legacy JSON and local uploads; ignored from Git. Production durability must be verified separately. |
| `public/` | Public static images, icons and showcase photographs। |
| `styles/globals.css` | Global theme, layout effects, animation and reusable CSS। |
| `hooks/` | Reusable UI hooks। |
| `.env.example` | Environment variable names and safe placeholder examples; not live credentials। |
| `ADMIN_SETUP.md` | Extended operational and admin setup notes already in repository। |
| `next.config.mjs` | Build output directory, dev origins, image host and security response headers। |
| `prisma7.config.ts` | Prisma CLI connection selection and Neon pooled/direct URL guardrails। |
| `vercel.json` | Current Vercel cron declaration (`/api/cron/notifications`, daily schedule)। |

<!-- SOURCE_FILE_INDEX_START -->
### 3.1 Complete source file index
এই index repository-র বর্তমান source/runtime tree থেকে তৈরি; `node_modules`, `.next`, environment/secrets এবং `data/`-এর ব্যক্তিগত runtime JSON/upload ইচ্ছাকৃতভাবে বাদ। Folder-wise responsibility উপরের table-এ; domain logic-এর বিস্তারিত map পরের subsection-এ।

**`app/`**
- `app/about/page.tsx`
- `app/admin/page.tsx`
- `app/admin/preview/courses/[courseId]/page.tsx`
- `app/admin/preview/courses/page.tsx`
- `app/api/admin/book-orders/route.ts`
- `app/api/admin/books/route.ts`
- `app/api/admin/courses/route.ts`
- `app/api/admin/enrollments/route.ts`
- `app/api/admin/instructors/route.ts`
- `app/api/admin/landing/route.ts`
- `app/api/admin/lesson-questions/[id]/route.ts`
- `app/api/admin/lesson-questions/route.ts`
- `app/api/admin/notices/route.ts`
- `app/api/admin/payment-requests/notifications/route.ts`
- `app/api/admin/payment-requests/route.ts`
- `app/api/admin/payment-review-mode/route.ts`
- `app/api/admin/payment-settings/qr/route.ts`
- `app/api/admin/payment-settings/route.ts`
- `app/api/admin/quiz-question-suggestions/route.ts`
- `app/api/admin/session-policy/route.ts`
- `app/api/admin/site-images/route.ts`
- `app/api/admin/students/[id]/route.ts`
- `app/api/admin/students/route.ts`
- `app/api/admin/suspension-appeals/route.ts`
- `app/api/admin/upload/route.ts`
- `app/api/assignments/[id]/route.ts`
- `app/api/assignments/route.ts`
- `app/api/assignments/submissions/[id]/file/route.ts`
- `app/api/assignments/submissions/route.ts`
- `app/api/assistant/route.ts`
- `app/api/auth/forgot-password/route.ts`
- `app/api/auth/login/route.ts`
- `app/api/auth/logout/route.ts`
- `app/api/auth/profile/route.ts`
- `app/api/auth/register/route.ts`
- `app/api/auth/reset-password/route.ts`
- `app/api/auth/session/route.ts`
- `app/api/auth/suspension-appeals/route.ts`
- `app/api/book-orders/route.ts`
- `app/api/books/[id]/pdf/route.ts`
- `app/api/catalog-settings/route.ts`
- `app/api/course-images/[filename]/route.ts`
- `app/api/course-material-preview/route.ts`
- `app/api/courses/[courseId]/availability/route.ts`
- `app/api/courses/[courseId]/lessons/[lessonId]/questions/route.ts`
- `app/api/courses/[courseId]/live/[weekIndex]/[liveIndex]/route.ts`
- `app/api/courses/[courseId]/reviews/route.ts`
- `app/api/courses/route.ts`
- `app/api/cron/notifications/route.ts`
- `app/api/drive-images/[fileId]/route.ts`
- `app/api/enrollments/[courseId]/progress/route.ts`
- `app/api/enrollments/route.ts`
- `app/api/integrations/android-sms/route.ts`
- `app/api/live-announcements/live/route.ts`
- `app/api/live-announcements/route.ts`
- `app/api/materials/[filename]/route.ts`
- `app/api/payment-qr/[provider]/route.ts`
- `app/api/payment-requests/route.ts`
- `app/api/payments/sslcommerz/ipn/route.ts`
- `app/api/payments/sslcommerz/return/route.ts`
- `app/api/payments/sslcommerz/start/route.ts`
- `app/api/quizzes/[courseId]/[weekIndex]/route.ts`
- `app/api/site-images/[filename]/route.ts`
- `app/api/student/notifications/route.ts`
- `app/api/support/route.ts`
- `app/assistant/page.tsx`
- `app/books/[id]/page.tsx`
- `app/books/page.tsx`
- `app/certificates/[courseId]/page.tsx`
- `app/courses/[id]/enroll/page.tsx`
- `app/courses/[id]/page.tsx`
- `app/courses/loading.tsx`
- `app/courses/page.tsx`
- `app/dashboard/assignments/page.tsx`
- `app/dashboard/layout.tsx`
- `app/dashboard/my-courses/page.tsx`
- `app/dashboard/page.tsx`
- `app/forgot-password/page.tsx`
- `app/layout.tsx`
- `app/leaderboard/[courseId]/page.tsx`
- `app/learn/[courseId]/page.tsx`
- `app/live-updates/page.tsx`
- `app/loading.tsx`
- `app/login/page.tsx`
- `app/page.tsx`
- `app/profile/page.tsx`
- `app/quizzes/[courseId]/[weekIndex]/page.tsx`
- `app/reset-password/page.tsx`
- `app/signup/page.tsx`

**`components/`**
- `components/about-page-view.tsx`
- `components/admin-about-editor.tsx`
- `components/admin-book-orders.tsx`
- `components/admin-books-editor.tsx`
- `components/admin-dashboard.tsx`
- `components/admin-lesson-question-notifier.tsx`
- `components/admin-lesson-questions.tsx`
- `components/admin-notice-composer.tsx`
- `components/admin-payment-request-notifier.tsx`
- `components/admin-profile-editor.tsx`
- `components/ambient-effects.tsx`
- `components/book-purchase.tsx`
- `components/catalog-page-editor.tsx`
- `components/channel-logo-editor.tsx`
- `components/course-artwork.tsx`
- `components/course-leaderboard.tsx`
- `components/course-player.tsx`
- `components/course-rating-summary.tsx`
- `components/course-reviews.tsx`
- `components/course-schedule-calendar.tsx`
- `components/course-schedule-editor.tsx`
- `components/course-seat-count.tsx`
- `components/demo-video-frame.tsx`
- `components/enroll-button.tsx`
- `components/hero-showcase.tsx`
- `components/home-hero.tsx`
- `components/landing-page-editor.tsx`
- `components/language-provider.tsx`
- `components/language-switcher.tsx`
- `components/lesson-questions.tsx`
- `components/live-announcements-client.tsx`
- `components/my-courses-view.tsx`
- `components/notification-bell.tsx`
- `components/payment-admin-panel.tsx`
- `components/payment-gateway-checkout.tsx`
- `components/payment-request-form.tsx`
- `components/personal-assistant.tsx`
- `components/print-certificate.tsx`
- `components/promo-popup.tsx`
- `components/quiz-attempt-form.tsx`
- `components/reveal-section.tsx`
- `components/session-policy-panel.tsx`
- `components/site-footer.tsx`
- `components/site-header.tsx`
- `components/student-assignments.tsx`
- `components/student-dashboard-view.tsx`
- `components/theme-provider.tsx`
- `components/ui/accordion.tsx`
- `components/ui/alert-dialog.tsx`
- `components/ui/alert.tsx`
- `components/ui/aspect-ratio.tsx`
- `components/ui/avatar.tsx`
- `components/ui/badge.tsx`
- `components/ui/breadcrumb.tsx`
- `components/ui/button-group.tsx`
- `components/ui/button.tsx`
- `components/ui/calendar.tsx`
- `components/ui/card.tsx`
- `components/ui/carousel.tsx`
- `components/ui/chart.tsx`
- `components/ui/checkbox.tsx`
- `components/ui/collapsible.tsx`
- `components/ui/command.tsx`
- `components/ui/context-menu.tsx`
- `components/ui/dialog.tsx`
- `components/ui/drawer.tsx`
- `components/ui/dropdown-menu.tsx`
- `components/ui/empty.tsx`
- `components/ui/field.tsx`
- `components/ui/form.tsx`
- `components/ui/hover-card.tsx`
- `components/ui/input-group.tsx`
- `components/ui/input-otp.tsx`
- `components/ui/input.tsx`
- `components/ui/item.tsx`
- `components/ui/kbd.tsx`
- `components/ui/label.tsx`
- `components/ui/menubar.tsx`
- `components/ui/navigation-menu.tsx`
- `components/ui/pagination.tsx`
- `components/ui/popover.tsx`
- `components/ui/progress.tsx`
- `components/ui/radio-group.tsx`
- `components/ui/resizable.tsx`
- `components/ui/scroll-area.tsx`
- `components/ui/select.tsx`
- `components/ui/separator.tsx`
- `components/ui/sheet.tsx`
- `components/ui/sidebar.tsx`
- `components/ui/skeleton.tsx`
- `components/ui/slider.tsx`
- `components/ui/sonner.tsx`
- `components/ui/spinner.tsx`
- `components/ui/switch.tsx`
- `components/ui/table.tsx`
- `components/ui/tabs.tsx`
- `components/ui/textarea.tsx`
- `components/ui/toast.tsx`
- `components/ui/toaster.tsx`
- `components/ui/toggle-group.tsx`
- `components/ui/toggle.tsx`
- `components/ui/tooltip.tsx`
- `components/ui/use-mobile.tsx`
- `components/ui/use-toast.ts`
- `components/whatsapp-support.tsx`

**`hooks/`**
- `hooks/use-mobile.ts`
- `hooks/use-toast.ts`

**`lib/`**
- `lib/assignment-store.ts`
- `lib/auth.ts`
- `lib/course-audience.ts`
- `lib/course-notifications.ts`
- `lib/course-order.ts`
- `lib/course-payment.ts`
- `lib/course-progress.test.mjs`
- `lib/course-progress.ts`
- `lib/course-schedule.ts`
- `lib/course-store.ts`
- `lib/course-text.test.mjs`
- `lib/course-text.ts`
- `lib/demo-courses.ts`
- `lib/demo-video-coordination.ts`
- `lib/email.ts`
- `lib/google-drive.test.mjs`
- `lib/google-drive.ts`
- `lib/grading.ts`
- `lib/hero-showcase-data.ts`
- `lib/i18n/messages/bn.ts`
- `lib/i18n/messages/en.ts`
- `lib/i18n/resolver.test.mjs`
- `lib/i18n/server.ts`
- `lib/i18n/types.ts`
- `lib/instructor-schedule.test.mjs`
- `lib/instructor-schedule.ts`
- `lib/landing-page-store.ts`
- `lib/landing-page.test.mjs`
- `lib/landing-page.ts`
- `lib/leaderboard.ts`
- `lib/learning-notification-service.ts`
- `lib/learning.ts`
- `lib/lesson-questions.ts`
- `lib/object-storage.ts`
- `lib/password-reset.ts`
- `lib/payment-store.ts`
- `lib/prisma.ts`
- `lib/quiz-store.ts`
- `lib/realtime.ts`
- `lib/request-guards.ts`
- `lib/session-policy.ts`
- `lib/site-data.ts`
- `lib/site-image-store.ts`
- `lib/sslcommerz-callback.ts`
- `lib/sslcommerz.ts`
- `lib/stored-assets.ts`
- `lib/thumbnail-image.ts`
- `lib/utils.ts`

**`prisma/`**
- `prisma/migrations/0001_init/migration.sql`
- `prisma/migrations/0002_complete_app_tables/migration.sql`
- `prisma/migrations/0003_assignment_ids_text/migration.sql`
- `prisma/migrations/0004_course_reviews/migration.sql`
- `prisma/migrations/0005_payment_sms_receipts/migration.sql`
- `prisma/migrations/0006_device_session_limits/migration.sql`
- `prisma/migrations/0007_preserve_payment_history/migration.sql`
- `prisma/migrations/0008_student_suspension_appeals/migration.sql`
- `prisma/migrations/0009_lesson_questions/migration.sql`
- `prisma/migrations/0010_payment_sender_number/migration.sql`
- `prisma/migrations/0011_live_announcements/migration.sql`
- `prisma/migrations/0012_live_announcement_translations/migration.sql`
- `prisma/migrations/0013_course_ownership/migration.sql`
- `prisma/migrations/0014_user_phone_number/migration.sql`
- `prisma/migrations/0015_book_orders/migration.sql`
- `prisma/schema.prisma`

**`public/`**
- `public/apple-icon.png`
- `public/course-thumbnails/hsc-board.jpg`
- `public/course-thumbnails/hsc-combined-preview-2.jpg`
- `public/course-thumbnails/hsc-combined.jpg`
- `public/course-thumbnails/hsc-creative-preview-2.jpg`
- `public/course-thumbnails/hsc-creative.jpg`
- `public/course-thumbnails/hsc-first-paper-preview-2.jpg`
- `public/course-thumbnails/hsc-first-paper.jpg`
- `public/course-thumbnails/hsc-mcq-preview-2.jpg`
- `public/course-thumbnails/hsc-mcq.jpg`
- `public/course-thumbnails/hsc-second-paper-preview-2.jpg`
- `public/course-thumbnails/hsc-second-paper.jpg`
- `public/favicon.ico`
- `public/icon-dark-32x32.png`
- `public/icon-light-32x32.png`
- `public/icon.svg`
- `public/placeholder-logo.png`
- `public/placeholder-logo.svg`
- `public/placeholder-user.jpg`
- `public/placeholder.jpg`
- `public/placeholder.svg`
- `public/showcase/classroom-learning.jpg`
- `public/showcase/credits.md`
- `public/showcase/library-study.jpg`
- `public/showcase/modern-classroom.jpg`
- `public/showcase/study-books.jpg`
- `public/sounds/police-radio-bleep-edit.mp3`

**`scripts/`**
- `scripts/check-database.mjs`
- `scripts/generate-project-manual.py`
- `scripts/import-json-to-postgres.ts`
- `scripts/sync-local-postgres-to-neon.mjs`
- `scripts/upload-local-assets-to-neon.mjs`

**`styles/`**
- `styles/globals.css`
<!-- SOURCE_FILE_INDEX_END -->

### 3.1 প্রধান domain modules

| File | কাজ |
|---|---|
| `lib/auth.ts` | Session, user/role, bootstrap admin, device/session guard। |
| `lib/course-store.ts` | Course serialization, database operations, publication/owner filtering। |
| `lib/course-schedule.ts`, `lib/instructor-schedule.ts` | Dhaka-time schedule calculation, duration and instructor overlap rules। |
| `lib/course-progress.ts` | Lesson completion and course completion computation। |
| `lib/quiz-store.ts`, `lib/grading.ts` | Quiz attempt lifecycle, score/late penalty calculations। |
| `lib/assignment-store.ts` | Assignment/submission data operations। |
| `lib/course-payment.ts`, `lib/payment-store.ts` | Payment request state, matching/review data। |
| `lib/sslcommerz.ts`, `lib/sslcommerz-callback.ts` | Gateway initiation/callback and server verification। |
| `lib/learning-notification-service.ts`, `lib/course-notifications.ts` | Scheduled notification/email processing। |
| `lib/landing-page.ts`, `lib/landing-page-store.ts` | Landing/About/settings schema defaults, validation and persistence। |
| `lib/object-storage.ts`, `lib/stored-assets.ts`, `lib/site-image-store.ts` | S3-compatible files and asset registry। |
| `lib/google-drive.ts` | Google Drive sharing URL parsing/image URL helpers। |
| `lib/i18n/types.ts` | Localized text resolution; Bengali falls back to alternate/base copy if missing। |

---

## 4. বাস্তব UI walkthrough ও screenshot

নিচের ছবিগুলো local development site-এ Chrome/Edge headless browser দিয়ে তোলা বাস্তব screenshot। Capture সময়: ৭–৮ ডিসেম্বর ২০২৬। Screenshot-এ কোনো account credential বা private admin data নেই।

### 4.1 Course catalog

![বাস্তব course catalog page screenshot](screenshots/course-catalog-full.png)

**যা দেখা যাচ্ছে:** header-এ Explore learning, AI assistant, About Us, language switch, theme এবং login; hero/search; SSC/HSC/Honours/Masters quick cards; filter/sort এবং data fetch চলাকালীন course-card loading placeholders।
**ব্যবহার:** (১) Search field-এ course/book/subject লিখুন। (২) class card-এর Courses অথবা Books বেছে নিন। (৩) Subject/level/sort filter দিন। (৪) course-এর **View course** খুলে বিস্তারিত ও enrollment পথ দেখুন।
**নোট:** এই screenshot initial loading state-এ নেওয়া, তাই skeleton card দেখা যায়। API response আসার পর published course list ও quick-card count live database থেকে render হয়; screenshot-এর placeholder-কে empty catalog বলে ব্যাখ্যা করবেন না।

### 4.2 About Us ও published updates

![বাস্তব About Us page screenshot](screenshots/about-us.png)

**যা দেখা যাচ্ছে:** hero photo, introduction, mission, vision, values ও published post cards।
**ব্যবহার:** header-এর **About Us** খুলুন। Language switch করলে page copy Bengali/English-এ বদলায়। নিচে scroll করে values ও updates পড়ুন। Admin `/admin` → **About Us** থেকে দুই ভাষার copy ও publish status নিয়ন্ত্রণ করে।

### 4.3 Course detail, schedule ও preview

![বাস্তব course detail screenshot](screenshots/course-detail.png)

**যা দেখা যাচ্ছে:** class/type/rating, course title/description, fee/discount, batch/schedule/seats, free demo preview, **Enroll with payment**, **View course outline**, Dhaka-time calendar এবং preview lessons।
**ব্যবহার:** (১) Course catalog card থেকে detail খুলুন। (২) schedule calendar-এ date বেছে class/video/assessment details দেখুন। (৩) **View course outline** দিয়ে curriculum দেখুন। (৪) **Enroll with payment** থেকে account/payment flow শুরু করুন। Free demo lesson login/enrollment ছাড়াই দেখা যেতে পারে; protected full materials enrollment চায়।

### 4.4 Book shelf

![বাস্তব Books page screenshot](screenshots/books.png)

**যা দেখা যাচ্ছে:** Books page title, published listing, price/discount/availability এবং View book link। এই capture-এ নির্দিষ্ট book cover image load হয়নি; তাই screenshot-এ broken cover দেখা যায়। এটি screenshot-এর সময়কার live-state, desired/fallback appearance নয়।
**ব্যবহার:** book খুলে details দেখুন; available হলে detail page-এর order/payment flow ব্যবহার করুন। Cover না এলে admin image share link পরীক্ষা করবে।

### 4.5 Login ও role selection

![বাস্তব login screen screenshot](screenshots/login.png)

**যা দেখা যাচ্ছে:** Student/Admin selector, email/password, password visibility, Forgot password, Sign in ও Create account।
**ব্যবহার:** Student বা Admin role নির্বাচন করুন; account email/password দিন; **Sign in**। নতুন student-এর জন্য **Create one**; password ভুলে গেলে **Forgot password?** ব্যবহার করুন। Admin bootstrap credential ব্যক্তিগতভাবে provision হয়; manual-এ কোনো live credential নেই।

### 4.6 AI study assistant

![বাস্তব AI assistant screenshot](screenshots/assistant.png)

**যা দেখা যাচ্ছে:** Study Chat, sample prompt, message field এবং privacy notice।
**ব্যবহার:** course recommendation, lesson explanation বা study plan প্রশ্ন লিখে পাঠান। Model/key unavailable হলে service response নাও দিতে পারে। User prompt এবং প্রাসঙ্গিক published course/lesson details Google Gemini-তে পাঠানো হতে পারে; password/payment তথ্য দেবেন না; chat app-এ সংরক্ষণ হয় না বলে code/setup notes জানায়।

### 4.7 Student signup

![বাস্তব signup screen screenshot](screenshots/signup.png)

**যা দেখা যাচ্ছে:** full name, email, mobile number, optional profile picture, password ও confirmation field।
**ব্যবহার:** valid contact information দিন, চাইলে supported image বাছুন, password দুবার একইভাবে লিখে **Create one** দিন। Public signup student account তৈরি করে; approval/account policy প্রযোজ্য।

### 4.8 Screenshot coverage-এর সীমা

Admin dashboard, student private dashboard, enrolled player, quiz result, payment review ও certificate authenticated data দেখায়। এই documentation capture-এ test account sign-in বা database record mutation করা হয়নি; তাই private screens-এর screenshot নেই। এগুলোর ধাপে ধাপে use guide code/route source ও `ADMIN_SETUP.md` থেকে যাচাই করে লেখা হয়েছে।

---

## 5. Visitor ও student user manual

### 5.1 Language ও theme

1. Header-এর EN/বাংলা selector-এ পছন্দের ভাষা দিন।
2. Sun/Moon control দিয়ে light/dark theme পাল্টান; preference browser theme store-এ রাখা হয়।
3. Header links-এ Explore learning, AI assistant ও About Us আছে। Logged-in role অনুযায়ী dashboard/admin link দেখায়।

### 5.2 Course খোঁজা ও দেখা

1. `/courses` খুলুন; catalog-এ published course দেখুন।
2. Search box-এ title, subject, level অথবা বই খুঁজুন।
3. SSC/HSC/Honours/Masters card থেকে class অনুযায়ী course বা book filter করুন।
4. Dropdown-এ class, subject, level ও sort (`Recommended`, `Popular`, `Highest rated`, `Price low`) বেছে নিন।
5. Course card-এ level/category, rating, start date, duration/type, student count ও fee দেখুন। **View course** খুলুন।
6. Detail page থেকে course schedule/content/review দেখুন; enrollment/payment-এর জন্য sign-in প্রয়োজন হতে পারে। Published status এবং enrollment availability পৃথক: visible course-এ admission বন্ধ থাকতে পারে।

### 5.3 Account তৈরি ও sign in

1. **Log in** → **Create one** অথবা `/signup` খুলুন।
2. Student registration details জমা দিন। Public registration Student account তৈরি করে; Admin role self-register করা যায় না।
3. নতুন account pending approval থাকতে পারে। Admin approval না হওয়া পর্যন্ত protected learning/payment access সীমিত হতে পারে।
4. `/login`-এ Student role, email, password দিয়ে **Sign in** করুন। Account policy অনুযায়ী সর্বোচ্চ দুই active device; অতিরিক্ত device sign-in configured suspension trigger করতে পারে।
5. Password reset: **Forgot password?** → registered email → email link → নতুন password; SMTP সেট করা প্রয়োজন।

### 5.4 Course payment ও enrollment

1. Course detail-এ enrollment path শুরু করে sign in করুন।
2. Site-এ চালু payment mode দেখুন: manual wallet, gateway, অথবা configured combination। সব payment mode-এ admin final approval থাকে।
3. Manual Send Money হলে page-এ দেখানো receiver number/reference ব্যবহার করে টাকা পাঠান; form-এ provider, transaction ID এবং প্রযোজ্য sender details দিন। ভুল/পূর্বে ব্যবহৃত transaction ID গ্রহণ হবে না।
4. SSLCOMMERZ enabled হলে secure provider checkout সম্পন্ন করুন। App provider callback server-side যাচাই করে; checkout সফল মানেই admin review বাদ নয়।
5. Request status দেখুন; approval হলে enrollment unlock হয়। SMS-assisted matching কেবল request খুঁজতে সাহায্য করে, স্বয়ংক্রিয় enrollment করে না।

### 5.5 My learning, lesson, progress ও live class

1. Sign in-এর পর **My learning** অথবা `/dashboard/my-courses` খুলুন।
2. Enrolled course বেছে **Learn**/player খুলুন। Non-enrolled learner-এর জন্য protected materials, live URL ও private course lesson সীমাবদ্ধ।
3. Course content week/module/lesson structure-এ সাজানো। Admin release schedule ভবিষ্যতে হলে lesson/video নির্দিষ্ট release time-এর আগে প্রকাশ পায় না।
4. Lesson সম্পন্ন করলে player-এর completion control ব্যবহার করুন; course progress completed lesson ID থেকে হিসাব হয়। সব lesson complete হলে completion/certificate flow available হয়।
5. Live class link Dhaka-local scheduled start-এর আগে locked থাকে; start হলে enrolled learner-এর জন্য validated URL দেওয়া হয়।
6. Notes/bookmarks-এর কিছু personal tools current browser local storage-এ থাকে; device বদলালে sync নাও হতে পারে।

### 5.6 Quiz ও assignment

**Quiz:** নির্ধারিত সপ্তাহ/দিনে quiz খুলুন, সময়সীমা শেষ হওয়ার আগে submit করুন। Attempt timer প্রথম শুরুতে গণনা হয়; server one-attempt/user/course/week rule enforce করে। Late policy থাকলে raw score ও adjusted score সংরক্ষণ হয়।
**Assignment:** `/dashboard/assignments` থেকে active task ও due date দেখুন। Text response অথবা allowed file জমা দিন। Due date পেরোলে late status ও configured penalty প্রযোজ্য হতে পারে। Admin grade/feedback দিলে একই workspace-এ ফল দেখুন।

### 5.7 Lesson Q&A, review, notification

- Enrolled lesson-এ private question পাঠানো যায়। Active প্রশ্নের সীমা আছে; unanswered প্রশ্ন ৪৮ ঘণ্টা পরে expire হতে পারে; answer-এর ২৪ ঘণ্টা পরে record delete হয়—`ADMIN_SETUP.md`-এ ঘোষিত operational rule।
- Review course complete হলে অথবা admin আগে review window খুললে দিন; একজন student/course-এ এক review।
- Notification bell-এ lesson/video release, live class, quiz, assignment/marks/answer/review event দেখা যায়; individual অথবা all-read action আছে। Email event/SMTP/worker availability-এর ওপর নির্ভরশীল।
- `/live-updates`-এ public/live notices দেখুন; update stream technology route configuration-এর উপর নির্ভর করে।

### 5.8 Books

1. `/books` অথবা catalog-এর Books filter খুলুন।
2. Published book-এর title, category/level, format, price, discount, stock status পড়ুন।
3. **View book** খুলে description ও order rule পড়ুন।
4. Order/payment request জমা দিলে status admin review পর্যন্ত pending থাকে।
5. Digital PDF থাকলে sign-in এবং approved order/admin access প্রয়োজন; `/api/books/[id]/pdf` protected route থেকে file stream হয়।

### 5.9 Profile, leaderboard, certificate, assistant

- `/profile`: personal profile details/picture update; picture removal supported।
- Course leaderboard: course-specific route; available standings দেখে নিন।
- Certificate: course completion হওয়ার পর `/certificates/[courseId]` খুলে certificate print/save করুন।
- AI assistant: course, lesson explanation, quiz preparation, study plan; chat request provider-এ যায়; sensitive data লিখবেন না।

---

## 6. Admin panel guide

`/admin` খুলুন এবং Admin role দিয়ে sign in করুন। Dashboard-এর tab bar থেকে module বাছুন। UI-তে link লুকানো access control নয়—API/server প্রতিটি protected action-এ role ও scope যাচাই করে। Instructor/অতিরিক্ত admin accounts-এর course ownership scope route implementation অনুযায়ী সীমিত হতে পারে।

### 6.1 Courses

1. **Create new course** দিয়ে draft বানান; title, class/level, category, course type, fee/discount, instructor, description, dates ও schedule দিন।
2. Course curriculum JSON-এ week/module/lesson/submodule, video, release time ও materials সংগঠিত করুন; admin editor upload path ব্যবহার করুন।
3. Batch start/end এবং live/support class-এর Dhaka-time day/time দিন। Duration start/end থেকে week-এ গণনা হয়; সরাসরি arbitrary duration input source notes অনুযায়ী নয়। Instructor-এর overlapping weekly বা dated live class save-block হতে পারে।
4. Publish ও enrollment-open আলাদা control। Advance admission দরকার হলে course published, batch start future হতে পারে; admission বন্ধ করতে enrollment toggle বন্ধ করেও course visible রাখা যায়।
5. Review open date, seat capacity, WhatsApp/course group link, course image, translations, featured order পরীক্ষা করুন।
6. **Save** করুন; duplicate course draft তৈরি করতে **Duplicate**; unwanted course delete/remove-এ confirmation/password policy প্রযোজ্য হতে পারে।
7. `/admin/preview/courses` student-facing preview, আর course detail preview দিয়ে প্রকাশের আগে দেখুন।

**Curriculum/quiz behavior:** সপ্তাহ kickoff থেকে সাত দিন অন্তর spaced হতে পারে; week বাড়ালে end date/duration extend হয়। Quiz selected Dhaka calendar date-এ open, student প্রথম attempt-এ timer শুরু, server auto-grade ও one-attempt rule enforce করে। Existing MCQ অন্য week-এ copy করলে independent copy হয়। AI suggestion-এ topic/source text Gemini-তে পাঠানো হয়; suggestion evidence review করে তারপর quiz-এ নিন।

### 6.2 Books

- Books editor-এ book add/edit/remove: title, author, category, level, edition, language, Printed/Digital/Both, price/discount, rating/stock, Google Drive cover/PDF link, description এবং published toggle দিন।
- Save করলে public catalog-এ শুধু published entry আসে। Google Drive file accessible/valid format কি না যাচাই করুন।
- **Book Orders** অংশে pending request approve/reject করুন। Approved order অনুযায়ী digital PDF access দেওয়া হতে পারে।

### 6.3 Landing page

- Catalog filter: class/level filter visible হবে কি না।
- Localized copy: hero eyebrow/headline/description এবং catalog label English/Bengali translation।
- Save landing page করলে settings singleton JSONB-তে persist হয়।

### 6.4 Showcase

- Hero showcase-এর content items, category/type, side, active/draft, schedule window ও rotation interval/settings manage করুন।
- Preview দেখে দুই panel content verify করুন; draft/disabled/time-window-এর বাইরে item visitor-কে দেখানো হয় না।

### 6.5 About Us

1. Introduction, mission ও vision-এর English এবং বাংলা copy edit করুন।
2. **Our values**-এ bilingual title/description add/remove করুন।
3. **Posts and updates**-এ title/category/date/summary/body দুই ভাষায় দিন।
4. **Published on public page** checkbox চালু করলে visitor `/about` page-এ post দেখতে পাবে; off করলে hidden draft থাকবে।
5. **Save About Us content** চাপুন। Validation error দেখালে field length/required input ঠিক করে আবার save করুন।

### 6.6 Assignments

Admin course-এ title, description, due date, max marks, late penalty ও max file size দিয়ে assignment তৈরি/edit/delete করে। Submission list-এ answer/file দেখুন; marks ও feedback লিখে grade করুন। Course ownership অনুযায়ী instructor/admin scope প্রযোজ্য।

### 6.7 Lesson Q&A

Unanswered/student questions queue দেখুন, question-এর course/lesson context পড়ে উত্তর দিন। Expiry/active-question limit source behavior মেনে চলে। Student side-এ lesson open থাকলে Q&A refresh হতে পারে।

### 6.8 Students

Student list দেখুন; pending account approve/reject করুন; account status/suspension পরিচালনা করুন; student enrollments/course access দেখুন। Student delete operation destructive, payment history archive/reference behavior আছে এবং route password re-auth চাইতে পারে—আগে প্রয়োজনীয় record/export policy নিশ্চিত করুন।

### 6.9 Instructors

Admin/instructor-labelled account provision করুন। Database enum-এ আলাদা `INSTRUCTOR` role নেই: `/api/admin/instructors`-এ create করা account `ADMIN` role এবং approved status পায়। New course creator-এর account-এর সঙ্গে owner ID যুক্ত হয়; course edit, assignment, enrollment, lesson Q&A ও preview owner scope-এ সীমিত। Legacy owner-null course admin edit/save করলে claim হতে পারে; content পরিবর্তনের অর্থ নয়।

### 6.10 Payments

1. Payment mode বেছে নিন: manual review, SMS-assisted matching, SSLCOMMERZ বা enabled combination।
2. Wallet provider receiver number ও payment QR configure করুন।
3. SSLCOMMERZ environment credentials/server configuration আগে complete করে sandbox test করুন; পরে gateway mode enable করুন।
4. Pending request-এ provider, transaction ID, amount, course/student দেখে **Approve/Reject** করুন। Gateway payment server verification pass না করলে approve workflow সফল হওয়া উচিত নয়।
5. **Archive · keep record** queue থেকে সরায়; database history মুছে ফেলার সমান নয়।
6. SMS receipt transaction search/matching hint; SMS notice নিজে enrollment approval নয়।

### 6.11 Login security

Device/session policy-তে third-device sign-in attempt-এর suspension hour (১–৭২০; default ২৪) configure করুন। Attempt existing session sign out করে suspension flow trigger করতে পারে। একই browser trusted device cookie দিয়ে slot পুনর্ব্যবহার করতে পারে।

### 6.12 Notices ও Profile

- Notices composer: course-scoped অথবা live notice তৈরি, Bengali/English title/message থাকলে দুই ভাষায় লিখুন; audience এবং category দেখে publish করুন।
- Profile editor: admin name/profile information/photo update করুন। Password/role control নিজস্ব API policy মেনে চলুন।

### 6.13 Admin tab দ্রুত reference

| Tab | প্রধান কাজ |
|---|---|
| Courses | Course CRUD, publication, curriculum, scheduling, assignments/enrollment controls। |
| Books | Book catalog ও book-order review। |
| Landing page | Catalog filters ও landing copy translations। |
| Showcase | Hero showcase item/configuration। |
| About Us | Bilingual intro/mission/vision/values/posts ও publish। |
| Assignments | Assignment CRUD, submissions, grading। |
| Lesson Q&A | Student lesson প্রশ্নের উত্তর। |
| Students | Student status, enrollment ও account management। |
| Instructors | Additional staff/admin account ও ownership। |
| Payments | Mode, wallet/QR settings, review, archive। |
| Login security | Device/session suspension policy। |
| Notices | Site/course announcement। |
| Profile | Admin profile settings। |

---

## 7. Business logic ও code map

| Rule | বাস্তবায়ন/সম্পর্ক |
|---|---|
| Public course visibility | Course record `published`/`publishAt` এবং course-store query; admin draft public catalog-এ যায় না। |
| Course owner scope | `Course.ownerId` → User; admin handlers ownership যাচাই করে; unassigned legacy course আলাদা behavior পায়। |
| Enrollment | Payment request, review decision ও enrollment আলাদা entity; payment method approval-এর আগে course access ধরে নেবেন না। |
| Progress/certificate | Enrollment-এর `completedLessonIds` থেকে progress; সব lesson complete হলে completion time/certificate condition। |
| Schedule | Schedule/date comparisons `Asia/Dhaka`; live URL start-এর আগে locked; instructor overlapping classes validation। |
| Quiz | Unique attempt `(userId, courseId, weekIndex)`; server date/timer/answer grading enforce; `quizSnapshot` পরে quiz edit হলেও audit context ধরে। |
| Assignment grading | Submission unique per student/assignment; `rawMarks`, `latePenaltyPercent`, `isLate`, final `marks` পৃথকভাবে রাখা হয়। |
| Reviews | One student/course; enrolled and eligible after course completion or admin opening date/window। |
| Q&A expiry | Student+course+lesson indexed; max active-question and expiry/cleanup behavior route/store operational rule অনুযায়ী। |
| Payment safety | Unique transaction IDs; manual request + optional SMS receipt + verified gateway state; admin approval final gate। |
| Bilingual fields | UI language provider; resolver selected-language value নেয়, না থাকলে alternate/base fallback; About Us-এর English/Bengali editor fields। |
| Landing and About persistence | `LandingPageConfiguration(id=1).settings` JSONB; Zod parse/default migration-compatible fields। |
| Notifications | Notification/Email delivery dedupe event keys; course schedule, assignment, quiz, mark, answer, review events; worker/cron চালানো প্রয়োজন। |
| Uploaded file privacy | Asset metadata and S3 key; course material authorization enrolled student/admin scope-এ; public static dir-এ private material রাখা যাবে না। |

---

## 8. Database documentation

Database PostgreSQL। Prisma table names lowercase snake_case। `Course.data` course curriculum/details JSONB; `LandingPageConfiguration.settings` site/editor settings JSONB। বাকিরা normalized rows, FK, unique/index constraint ব্যবহার করে। Exact SQL type, nullable/default ও index-এর source `prisma/schema.prisma`; migration DDL `prisma/migrations/`-এ।

### 8.1 Models/tables

| Prisma model → table | প্রধান field/constraint | Relation/ব্যবহার |
|---|---|---|
| `User` → `users` | `id`, name, unique email, phone, passwordHash, role, accountStatus, profileImage, suspendedUntil, timestamps। | Root account; sessions, courses, enrollments, submissions, quiz/payment/book/order, notices, questions, reviews, appeals। Password কেবল bcrypt hash। |
| `Session` → `sessions` | id, userId, unique tokenHash, createdAt, expiresAt, deviceId; unique `(userId,deviceId)`। | User session; cookie plaintext token DB-তে রাখা হয় না, hash lookup। |
| `PasswordResetToken` → `password_reset_tokens` | email, unique tokenHash, expiry/created time। | One-time reset link validity। |
| `PasswordResetRequest` → `password_reset_requests` | email unique, tokenHash unique, expiry, createdAt। | Reset request/throttling state। |
| `Course` → `courses` | id, title, category, published, publishAt, featuredOrder, `data` JSONB, nullable ownerId, timestamps। | Owner User; enrollments, assignments, quizzes, payments, notifications, reviews, questions। |
| `DeletedCourse` → `deleted_courses` | courseId PK, deletedAt। | Deleted course tombstone/identity record। |
| `Enrollment` → `enrollments` | id, userId, courseId, `completedLessonIds[]`, createdAt, completedAt; unique user/course। | User + Course; learner access and progress। |
| `CourseReview` → `course_reviews` | id, userId, courseId, rating, comment, createdAt; unique user/course। | User + Course; rating/comment। |
| `LessonQuestion` → `lesson_questions` | courseId, lessonId/title, studentId, question, answer, created/answered/expiry times। | Course + User; private learner Q&A। |
| `Assignment` → `assignments` | id, courseId, title/description, dueDate, maxMarks, latePenaltyPercent, maxFileSizeMb, timestamps। | Course; has submissions। |
| `AssignmentSubmission` → `assignment_submissions` | assignmentId, studentId, answer/file metadata, submittedAt, raw/final marks, late fields, feedback, evaluatedAt; unique assignment/student। | Assignment + User; submitted work/grade। |
| `QuizAttempt` → `quiz_attempts` | user/course/week, started/submitted times, answers[], score/rawScore, late fields, totalQuestions, quizSnapshot JSONB; unique user/course/week। | User + Course; one attempt record and result। |
| `PaymentRequest` → `payment_requests` | nullable studentId, courseId, provider, unique transactionId, sender/reference/amount/status, review fields, gateway verification fields, archive audit fields। | Optional User + Course; payment reconciliation, history and approval। |
| `BookOrder` → `book_orders` | studentId, bookId, provider, unique transactionId, sender/reference/amount/status, review fields। | User; book ID references settings catalog rather than FK Course。 |
| `PaymentSmsReceipt` → `payment_sms_receipts` | transactionId PK, provider, senderId, amount, receivedAt, matchedRequestId, createdAt। | Imported relay receipt used as matching aid। |
| `PaymentMethodSetting` → `payment_method_settings` | provider PK, number, QR key/MIME, updatedAt। | Provider receiver/QR configuration। |
| `StudentNotification` → `student_notifications` | id, userId, optional courseId, kind/title/message/href, availableAt, isRead। | User and optional Course; in-app notification। |
| `NotificationDelivery` → `notification_deliveries` | eventKey PK, recipient, eventType, optional course, activation/read/create time। | Notification event delivery/dedupe state। |
| `EmailDelivery` → `email_deliveries` | eventKey PK, sentAt। | Email dedupe/send tracking। |
| `SuspensionAppeal` → `suspension_appeals` | studentId, status enum, agreementText, submitted/reviewed time and reviewer ID। | Student appeal of account suspension। |
| `LandingPageConfiguration` → `landing_page_configuration` | singleton integer id (default 1), `settings` JSONB, updatedAt। | Site landing, About Us, books, colors, showcase and catalog settings। |
| `SiteSetting` → `site_settings` | key PK, JSONB value, updatedAt। | Small keyed settings store। |
| `StoredAsset` → `stored_assets` | id, unique storageKey, originalName, mimeType, sizeBytes, purpose, uploadedAt। | Uploaded object metadata; actual bytes stored in object storage/local storage adapter। |
| `LiveAnnouncement` → `live_announcements` | id, title/message, optional titleBn/messageBn, category, createdAt। | Public/live bilingual notice stream। |

<!-- DB_FIELD_CATALOG_START -->
### 8.1.1 পূর্ণ Prisma field reference

নিচের declaration সরাসরি `prisma/schema.prisma` থেকে নেওয়া। `?` nullable, `[]` array; `@map`, `@db`, `@default`, `@unique`, `@id` ও `@@index/@@unique` schema attribute-এর প্রকৃত অর্থ। Relation fields-ও তালিকায় আছে; এগুলো foreign-key column-এর সমার্থক নয়।

#### `User` → `users`

| Field | Prisma type and declaration |
|---|---|

| `id` | `String @id @db.Uuid` |

| `name` | `String @db.VarChar(120)` |

| `email` | `String @unique @db.VarChar(254)` |

| `phoneNumber` | `String? @map("phone_number") @db.VarChar(24)` |

| `passwordHash` | `String @map("password_hash") @db.VarChar(255)` |

| `role` | `UserRole @default(STUDENT)` |

| `accountStatus` | `AccountStatus @default(PENDING) @map("account_status")` |

| `profileImage` | `String? @map("profile_image") @db.VarChar(500)` |

| `suspendedUntil` | `DateTime? @map("suspended_until") @db.Timestamptz(3)` |

| `createdAt` | `DateTime @default(now()) @map("created_at") @db.Timestamptz(3)` |

| `updatedAt` | `DateTime @updatedAt @map("updated_at") @db.Timestamptz(3)` |

| `sessions` | `Session[]` |

| `enrollments` | `Enrollment[]` |

| `submissions` | `AssignmentSubmission[]` |

| `quizAttempts` | `QuizAttempt[]` |

| `paymentRequests` | `PaymentRequest[]` |

| `bookOrders` | `BookOrder[]` |

| `notifications` | `StudentNotification[]` |

| `notificationDeliveries` | `NotificationDelivery[]` |

| `courseReviews` | `CourseReview[]` |

| `suspensionAppeals` | `SuspensionAppeal[]` |

| `lessonQuestions` | `LessonQuestion[]` |

| `ownedCourses` | `Course[] @relation("CourseOwner")` |


**Model constraints:** `@@index([role, accountStatus])`; `@@map("users")`

#### `SuspensionAppeal` → `suspension_appeals`

| Field | Prisma type and declaration |
|---|---|

| `id` | `String @id @default(uuid()) @db.Uuid` |

| `studentId` | `String @map("student_id") @db.Uuid` |

| `status` | `SuspensionAppealStatus @default(PENDING)` |

| `agreementText` | `String @map("agreement_text") @db.VarChar(1000)` |

| `submittedAt` | `DateTime @default(now()) @map("submitted_at") @db.Timestamptz(3)` |

| `reviewedAt` | `DateTime? @map("reviewed_at") @db.Timestamptz(3)` |

| `reviewedBy` | `String? @map("reviewed_by") @db.Uuid` |

| `student` | `User @relation(fields: [studentId], references: [id], onDelete: Cascade)` |


**Model constraints:** `@@index([status, submittedAt])`; `@@index([studentId, status])`; `@@map("suspension_appeals")`

#### `Session` → `sessions`

| Field | Prisma type and declaration |
|---|---|

| `id` | `String @id @db.Uuid` |

| `userId` | `String @map("user_id") @db.Uuid` |

| `tokenHash` | `String @unique @map("token_hash") @db.VarChar(64)` |

| `createdAt` | `DateTime @default(now()) @map("created_at") @db.Timestamptz(3)` |

| `expiresAt` | `DateTime @map("expires_at") @db.Timestamptz(3)` |

| `deviceId` | `String? @map("device_id") @db.Uuid` |

| `user` | `User @relation(fields: [userId], references: [id], onDelete: Cascade)` |


**Model constraints:** `@@index([userId, expiresAt])`; `@@unique([userId, deviceId])`; `@@map("sessions")`

#### `PasswordResetToken` → `password_reset_tokens`

| Field | Prisma type and declaration |
|---|---|

| `id` | `String @id @default(uuid()) @db.Uuid` |

| `email` | `String @db.VarChar(254)` |

| `tokenHash` | `String @unique @map("token_hash") @db.VarChar(64)` |

| `createdAt` | `DateTime @default(now()) @map("created_at") @db.Timestamptz(3)` |

| `expiresAt` | `DateTime @map("expires_at") @db.Timestamptz(3)` |


**Model constraints:** `@@index([email, expiresAt])`; `@@map("password_reset_tokens")`

#### `Course` → `courses`

| Field | Prisma type and declaration |
|---|---|

| `id` | `String @id @db.VarChar(120)` |

| `title` | `String @db.VarChar(200)` |

| `category` | `String @db.VarChar(120)` |

| `published` | `Boolean @default(false)` |

| `publishAt` | `DateTime? @map("publish_at") @db.Timestamptz(3)` |

| `featuredOrder` | `Int @default(0) @map("featured_order")` |

| `data` | `Json @db.JsonB` |

| `ownerId` | `String? @map("owner_id") @db.Uuid` |

| `createdAt` | `DateTime @default(now()) @map("created_at") @db.Timestamptz(3)` |

| `updatedAt` | `DateTime @updatedAt @map("updated_at") @db.Timestamptz(3)` |

| `enrollments` | `Enrollment[]` |

| `assignments` | `Assignment[]` |

| `quizAttempts` | `QuizAttempt[]` |

| `paymentRequests` | `PaymentRequest[]` |

| `notifications` | `StudentNotification[]` |

| `notificationDeliveries` | `NotificationDelivery[]` |

| `reviews` | `CourseReview[]` |

| `lessonQuestions` | `LessonQuestion[]` |

| `owner` | `User? @relation("CourseOwner", fields: [ownerId], references: [id], onDelete: SetNull)` |


**Model constraints:** `@@index([published, publishAt])`; `@@index([category])`; `@@index([ownerId])`; `@@map("courses")`

#### `DeletedCourse` → `deleted_courses`

| Field | Prisma type and declaration |
|---|---|

| `courseId` | `String @id @map("course_id") @db.VarChar(120)` |

| `deletedAt` | `DateTime @default(now()) @map("deleted_at") @db.Timestamptz(3)` |


**Model constraints:** `@@map("deleted_courses")`

#### `Enrollment` → `enrollments`

| Field | Prisma type and declaration |
|---|---|

| `id` | `String @id @default(uuid()) @db.Uuid` |

| `userId` | `String @map("user_id") @db.Uuid` |

| `courseId` | `String @map("course_id") @db.VarChar(120)` |

| `completedLessonIds` | `String[] @default([]) @map("completed_lesson_ids")` |

| `createdAt` | `DateTime @default(now()) @map("created_at") @db.Timestamptz(3)` |

| `completedAt` | `DateTime? @map("completed_at") @db.Timestamptz(3)` |

| `user` | `User @relation(fields: [userId], references: [id], onDelete: Cascade)` |

| `course` | `Course @relation(fields: [courseId], references: [id], onDelete: Cascade)` |


**Model constraints:** `@@unique([userId, courseId])`; `@@index([courseId])`; `@@map("enrollments")`

#### `CourseReview` → `course_reviews`

| Field | Prisma type and declaration |
|---|---|

| `id` | `String @id @default(uuid()) @db.Uuid` |

| `userId` | `String @map("user_id") @db.Uuid` |

| `courseId` | `String @map("course_id") @db.VarChar(120)` |

| `rating` | `Int` |

| `comment` | `String @db.VarChar(1200)` |

| `createdAt` | `DateTime @default(now()) @map("created_at") @db.Timestamptz(3)` |

| `user` | `User @relation(fields: [userId], references: [id], onDelete: Cascade)` |

| `course` | `Course @relation(fields: [courseId], references: [id], onDelete: Cascade)` |


**Model constraints:** `@@unique([userId, courseId])`; `@@index([courseId, createdAt])`; `@@map("course_reviews")`

#### `LessonQuestion` → `lesson_questions`

| Field | Prisma type and declaration |
|---|---|

| `id` | `String @id @default(uuid()) @db.Uuid` |

| `courseId` | `String @map("course_id") @db.VarChar(120)` |

| `lessonId` | `String @map("lesson_id") @db.VarChar(120)` |

| `lessonTitle` | `String @map("lesson_title") @db.VarChar(200)` |

| `studentId` | `String @map("student_id") @db.Uuid` |

| `question` | `String @db.VarChar(2000)` |

| `answer` | `String? @db.VarChar(4000)` |

| `createdAt` | `DateTime @default(now()) @map("created_at") @db.Timestamptz(3)` |

| `answeredAt` | `DateTime? @map("answered_at") @db.Timestamptz(3)` |

| `expiresAt` | `DateTime @map("expires_at") @db.Timestamptz(3)` |

| `course` | `Course @relation(fields: [courseId], references: [id], onDelete: Cascade)` |

| `student` | `User @relation(fields: [studentId], references: [id], onDelete: Cascade)` |


**Model constraints:** `@@index([expiresAt])`; `@@index([studentId, courseId, expiresAt])`; `@@index([courseId, lessonId, studentId, expiresAt])`; `@@map("lesson_questions")`

#### `Assignment` → `assignments`

| Field | Prisma type and declaration |
|---|---|

| `id` | `String @id @default(uuid()) @db.VarChar(120)` |

| `courseId` | `String @map("course_id") @db.VarChar(120)` |

| `title` | `String @db.VarChar(160)` |

| `description` | `String @db.VarChar(5000)` |

| `dueDate` | `DateTime @map("due_date") @db.Timestamptz(3)` |

| `maxMarks` | `Int @map("max_marks")` |

| `latePenaltyPercent` | `Float @default(10) @map("late_penalty_percent")` |

| `maxFileSizeMb` | `Int @default(10) @map("max_file_size_mb")` |

| `createdAt` | `DateTime @default(now()) @map("created_at") @db.Timestamptz(3)` |

| `updatedAt` | `DateTime @updatedAt @map("updated_at") @db.Timestamptz(3)` |

| `course` | `Course @relation(fields: [courseId], references: [id], onDelete: Cascade)` |

| `submissions` | `AssignmentSubmission[]` |


**Model constraints:** `@@index([courseId, dueDate])`; `@@map("assignments")`

#### `AssignmentSubmission` → `assignment_submissions`

| Field | Prisma type and declaration |
|---|---|

| `id` | `String @id @default(uuid()) @db.Uuid` |

| `assignmentId` | `String @map("assignment_id") @db.VarChar(120)` |

| `studentId` | `String @map("student_id") @db.Uuid` |

| `answer` | `String? @db.Text` |

| `fileKey` | `String? @map("file_key") @db.VarChar(120)` |

| `fileName` | `String? @map("file_name") @db.VarChar(255)` |

| `fileSize` | `Int? @map("file_size")` |

| `submittedAt` | `DateTime @default(now()) @map("submitted_at") @db.Timestamptz(3)` |

| `marks` | `Float?` |

| `rawMarks` | `Float? @map("raw_marks")` |

| `isLate` | `Boolean @default(false) @map("is_late")` |

| `latePenaltyPercent` | `Float? @map("late_penalty_percent")` |

| `feedback` | `String @default("") @db.Text` |

| `evaluatedAt` | `DateTime? @map("evaluated_at") @db.Timestamptz(3)` |

| `assignment` | `Assignment @relation(fields: [assignmentId], references: [id], onDelete: Cascade)` |

| `student` | `User @relation(fields: [studentId], references: [id], onDelete: Cascade)` |


**Model constraints:** `@@unique([assignmentId, studentId])`; `@@index([studentId, submittedAt])`; `@@map("assignment_submissions")`

#### `QuizAttempt` → `quiz_attempts`

| Field | Prisma type and declaration |
|---|---|

| `id` | `String @id @default(uuid()) @db.Uuid` |

| `userId` | `String @map("user_id") @db.Uuid` |

| `courseId` | `String @map("course_id") @db.VarChar(120)` |

| `weekIndex` | `Int @map("week_index")` |

| `startedAt` | `DateTime @map("started_at") @db.Timestamptz(3)` |

| `submittedAt` | `DateTime? @map("submitted_at") @db.Timestamptz(3)` |

| `answers` | `Int[] @default([])` |

| `score` | `Float?` |

| `rawScore` | `Float? @map("raw_score")` |

| `isLate` | `Boolean @default(false) @map("is_late")` |

| `latePenaltyPercent` | `Float? @map("late_penalty_percent")` |

| `totalQuestions` | `Int @map("total_questions")` |

| `quizSnapshot` | `Json? @map("quiz_snapshot") @db.JsonB` |

| `user` | `User @relation(fields: [userId], references: [id], onDelete: Cascade)` |

| `course` | `Course @relation(fields: [courseId], references: [id], onDelete: Cascade)` |


**Model constraints:** `@@unique([userId, courseId, weekIndex])`; `@@index([courseId, submittedAt])`; `@@map("quiz_attempts")`

#### `PaymentRequest` → `payment_requests`

| Field | Prisma type and declaration |
|---|---|

| `id` | `String @id @default(uuid()) @db.Uuid` |

| `studentId` | `String? @map("student_id") @db.Uuid` |

| `courseId` | `String @map("course_id") @db.VarChar(120)` |

| `provider` | `String @db.VarChar(40)` |

| `transactionId` | `String @unique @map("transaction_id") @db.VarChar(100)` |

| `senderNumber` | `String? @map("sender_number") @db.VarChar(40)` |

| `reference` | `String @db.VarChar(40)` |

| `amount` | `Decimal @db.Decimal(12, 2)` |

| `submittedAt` | `DateTime @default(now()) @map("submitted_at") @db.Timestamptz(3)` |

| `status` | `String @default("pending") @db.VarChar(20)` |

| `reviewedAt` | `DateTime? @map("reviewed_at") @db.Timestamptz(3)` |

| `reviewedBy` | `String? @map("reviewed_by") @db.Uuid` |

| `gatewaySessionKey` | `String? @unique @map("gateway_session_key") @db.VarChar(100)` |

| `gatewayVerifiedAt` | `DateTime? @map("gateway_verified_at") @db.Timestamptz(3)` |

| `gatewayBankTransactionId` | `String? @map("gateway_bank_transaction_id") @db.VarChar(100)` |

| `gatewayPaymentChannel` | `String? @map("gateway_payment_channel") @db.VarChar(100)` |

| `archivedAt` | `DateTime? @map("archived_at") @db.Timestamptz(3)` |

| `archivedBy` | `String? @map("archived_by") @db.Uuid` |

| `student` | `User? @relation(fields: [studentId], references: [id], onDelete: SetNull)` |

| `course` | `Course @relation(fields: [courseId], references: [id], onDelete: Cascade)` |


**Model constraints:** `@@index([studentId, courseId, status])`; `@@index([status, submittedAt])`; `@@index([archivedAt, submittedAt])`; `@@map("payment_requests")`

#### `BookOrder` → `book_orders`

| Field | Prisma type and declaration |
|---|---|

| `id` | `String @id @default(uuid()) @db.Uuid` |

| `studentId` | `String @map("student_id") @db.Uuid` |

| `bookId` | `String @map("book_id") @db.VarChar(100)` |

| `provider` | `String @db.VarChar(40)` |

| `transactionId` | `String @unique @map("transaction_id") @db.VarChar(100)` |

| `senderNumber` | `String @map("sender_number") @db.VarChar(40)` |

| `reference` | `String @db.VarChar(40)` |

| `amount` | `Decimal @db.Decimal(12, 2)` |

| `status` | `String @default("pending") @db.VarChar(20)` |

| `submittedAt` | `DateTime @default(now()) @map("submitted_at") @db.Timestamptz(3)` |

| `reviewedAt` | `DateTime? @map("reviewed_at") @db.Timestamptz(3)` |

| `reviewedBy` | `String? @map("reviewed_by") @db.Uuid` |

| `student` | `User @relation(fields: [studentId], references: [id], onDelete: Cascade)` |


**Model constraints:** `@@index([studentId, bookId, status])`; `@@index([status, submittedAt])`; `@@map("book_orders")`

#### `PaymentSmsReceipt` → `payment_sms_receipts`

| Field | Prisma type and declaration |
|---|---|

| `transactionId` | `String @id @map("transaction_id") @db.VarChar(100)` |

| `provider` | `String @db.VarChar(40)` |

| `senderId` | `String @map("sender_id") @db.VarChar(40)` |

| `amount` | `Decimal @db.Decimal(12, 2)` |

| `receivedAt` | `DateTime @map("received_at") @db.Timestamptz(3)` |

| `matchedRequestId` | `String? @map("matched_request_id") @db.Uuid` |

| `createdAt` | `DateTime @default(now()) @map("created_at") @db.Timestamptz(3)` |


**Model constraints:** `@@index([matchedRequestId, receivedAt])`; `@@map("payment_sms_receipts")`

#### `PaymentMethodSetting` → `payment_method_settings`

| Field | Prisma type and declaration |
|---|---|

| `provider` | `String @id @db.VarChar(40)` |

| `number` | `String @default("") @db.VarChar(80)` |

| `qrKey` | `String? @map("qr_key") @db.VarChar(120)` |

| `qrMimeType` | `String? @map("qr_mime_type") @db.VarChar(80)` |

| `updatedAt` | `DateTime @updatedAt @map("updated_at") @db.Timestamptz(3)` |


**Model constraints:** `@@map("payment_method_settings")`

#### `StudentNotification` → `student_notifications`

| Field | Prisma type and declaration |
|---|---|

| `id` | `String @id @db.VarChar(160)` |

| `userId` | `String @map("user_id") @db.Uuid` |

| `courseId` | `String? @map("course_id") @db.VarChar(120)` |

| `kind` | `String @db.VarChar(30)` |

| `title` | `String @db.VarChar(200)` |

| `message` | `String @db.Text` |

| `href` | `String @db.VarChar(500)` |

| `availableAt` | `DateTime @map("available_at") @db.Timestamptz(3)` |

| `isRead` | `Boolean @default(false) @map("is_read")` |

| `user` | `User @relation(fields: [userId], references: [id], onDelete: Cascade)` |

| `course` | `Course? @relation(fields: [courseId], references: [id], onDelete: SetNull)` |


**Model constraints:** `@@index([userId, isRead, availableAt])`; `@@map("student_notifications")`

#### `NotificationDelivery` → `notification_deliveries`

| Field | Prisma type and declaration |
|---|---|

| `eventKey` | `String @id @map("event_key") @db.VarChar(200)` |

| `recipientId` | `String @map("recipient_id") @db.Uuid` |

| `eventType` | `String @map("event_type") @db.VarChar(30)` |

| `courseId` | `String? @map("course_id") @db.VarChar(120)` |

| `activatedAt` | `DateTime @map("activated_at") @db.Timestamptz(3)` |

| `readAt` | `DateTime? @map("read_at") @db.Timestamptz(3)` |

| `createdAt` | `DateTime @default(now()) @map("created_at") @db.Timestamptz(3)` |

| `recipient` | `User @relation(fields: [recipientId], references: [id], onDelete: Cascade)` |

| `course` | `Course? @relation(fields: [courseId], references: [id], onDelete: SetNull)` |


**Model constraints:** `@@index([recipientId, readAt, activatedAt])`; `@@index([courseId, eventType])`; `@@map("notification_deliveries")`

#### `EmailDelivery` → `email_deliveries`

| Field | Prisma type and declaration |
|---|---|

| `eventKey` | `String @id @map("event_key") @db.VarChar(200)` |

| `sentAt` | `DateTime @default(now()) @map("sent_at") @db.Timestamptz(3)` |


**Model constraints:** `@@map("email_deliveries")`

#### `PasswordResetRequest` → `password_reset_requests`

| Field | Prisma type and declaration |
|---|---|

| `email` | `String @unique @db.VarChar(254)` |

| `tokenHash` | `String @unique @map("token_hash") @db.VarChar(64)` |

| `expiresAt` | `DateTime @map("expires_at") @db.Timestamptz(3)` |

| `createdAt` | `DateTime @default(now()) @map("created_at") @db.Timestamptz(3)` |


**Model constraints:** `@@index([expiresAt])`; `@@map("password_reset_requests")`

#### `LandingPageConfiguration` → `landing_page_configuration`

| Field | Prisma type and declaration |
|---|---|

| `id` | `Int @id @default(1)` |

| `settings` | `Json @db.JsonB` |

| `updatedAt` | `DateTime @updatedAt @map("updated_at") @db.Timestamptz(3)` |


**Model constraints:** `@@map("landing_page_configuration")`

#### `SiteSetting` → `site_settings`

| Field | Prisma type and declaration |
|---|---|

| `key` | `String @id @db.VarChar(80)` |

| `value` | `Json @db.JsonB` |

| `updatedAt` | `DateTime @updatedAt @map("updated_at") @db.Timestamptz(3)` |


**Model constraints:** `@@map("site_settings")`

#### `StoredAsset` → `stored_assets`

| Field | Prisma type and declaration |
|---|---|

| `id` | `String @id @db.Uuid` |

| `storageKey` | `String @unique @map("storage_key") @db.VarChar(255)` |

| `originalName` | `String @map("original_name") @db.VarChar(255)` |

| `mimeType` | `String @map("mime_type") @db.VarChar(120)` |

| `sizeBytes` | `Int @map("size_bytes")` |

| `purpose` | `String @db.VarChar(40)` |

| `uploadedAt` | `DateTime @default(now()) @map("uploaded_at") @db.Timestamptz(3)` |


**Model constraints:** `@@index([purpose, uploadedAt])`; `@@map("stored_assets")`

#### `LiveAnnouncement` → `live_announcements`

| Field | Prisma type and declaration |
|---|---|

| `id` | `String @id @default(uuid()) @db.Uuid` |

| `title` | `String @db.VarChar(160)` |

| `message` | `String @db.VarChar(1000)` |

| `titleBn` | `String? @map("title_bn") @db.VarChar(160)` |

| `messageBn` | `String? @map("message_bn") @db.VarChar(1000)` |

| `category` | `String @default("notice") @db.VarChar(40)` |

| `createdAt` | `DateTime @default(now()) @map("created_at") @db.Timestamptz(3)` |


**Model constraints:** `@@index([createdAt])`; `@@map("live_announcements")`

#### Enum `UserRole`

`STUDENT`, `ADMIN`

#### Enum `AccountStatus`

`PENDING`, `APPROVED`, `REJECTED`

#### Enum `SuspensionAppealStatus`

`PENDING`, `APPROVED`, `REJECTED`

<!-- DB_FIELD_CATALOG_END -->

### 8.2 Enums and relation behavior

- `UserRole`: `STUDENT`, `ADMIN`; `AccountStatus`: `PENDING`, `APPROVED`, `REJECTED`; `SuspensionAppealStatus`: `PENDING`, `APPROVED`, `REJECTED`।
- User deletion cascades many personal records; Course deletion cascades course-scoped enrollment/content/payment rows as schema defines. `PaymentRequest.student` uses `SetNull` to preserve payment history if student row is removed; `Course.owner` SetNull preserves legacy course record.
- Unique/index rules are integrity and query aids, not admin UI guarantees. In particular transaction ID uniqueness and one quiz/review/enrollment rules are database-enforced.

### 8.3 Data lifecycle

Page → API route → validate/authenticate → domain/store → Prisma transaction/query → PostgreSQL. Files follow API authorization → validated upload → S3-compatible object/local adapter + `StoredAsset` metadata → protected download route. `scripts/check-database.mjs` checks required tables and performs temporary transactional read/write/delete smoke operation without persistent test record।

---

## 9. API reference

সব response shape প্রতিটি route-এর implementation নির্ধারণ করে। নিচের body/query field সারাংশ; optional field/bounds/default update করার আগে ঐ route-এর Zod schema পড়ুন। Error সাধারণত JSON `{ "error": "..." }` এবং status 400/401/403/404/409/429/5xx। Request-এ session cookie অথবা নির্দিষ্ট integration Bearer token লাগে। `Content-Type` multipart/form-data file endpoint-এ ব্যবহার হয়।

### 9.1 Public/catalog

| Method + endpoint | Access | প্রধান input / success result |
|---|---|---|
| `GET /api/courses` | Public | Published/visible course summaries। |
| `GET /api/courses/[courseId]/availability` | Public | Course ID path; remaining seat info অথবা null। |
| `GET /api/catalog-settings` | Public | Catalog filter visibility, localized copy, showcase, published books। |
| `GET /api/support` | Public | Support link/settings। |
| `GET /api/courses/[courseId]/reviews` | Public | Review list/summary; signed-in eligibility indicator থাকতে পারে। |
| `GET /api/site-images/[filename]`, `GET /api/payment-qr/[provider]` | Public asset | Image bytes + MIME/cache headers। |
| `GET /api/course-images/[filename]`, `GET /api/drive-images/[fileId]?courseId=...` | Asset access check | Referenced image; private course references-এর ক্ষেত্রে owner/enrollment rules। |
| `POST /api/live-announcements/live` | Public as configured | Neon Realtime sealed query config/token; এটি SSE stream নয়। |
| `GET /api/assistant` | Public | `{available}` assistant service configured কি না। |
| `POST /api/assistant` | Guest/student/admin; rate-limited | `{messages:[{role:'user'|'assistant',content}]}`; সর্বোচ্চ ১২টি message, শেষটি user message; context-grounded response। API key absent হলে 503, rate limit হলে 429। Request provider-এ যায় এবং configured call-এ `store:false` থাকে। |
| `GET /api/cron/notifications` | Bearer CRON_SECRET | Notification processing trigger; `{Authorization: Bearer ...}`। |

### 9.2 Authentication/profile

| Method + endpoint | Access | Input / result |
|---|---|---|
| `POST /api/auth/register` | Public | Name/email/password registration; Student account create, admin approval policy। |
| `POST /api/auth/login` | Public, rate-limited | `{email,password,role}`; success safe user/session cookie; pending/suspended/device checks। |
| `GET /api/auth/session` | Cookie | `{authenticated}` plus safe current user details। |
| `POST /api/auth/logout` | Cookie | Current session revoke, cookie clear। |
| `POST /api/auth/forgot-password` | Public | `{email}`; generic response avoids account enumeration; SMTP needed to send link। |
| `POST /api/auth/reset-password` | Reset token | One-time reset token + new password (see route schema for exact keys)। |
| `POST /api/auth/suspension-appeals` | Student credentials | Email/password + agreement acceptance; creates eligible appeal। |
| `POST /api/auth/profile`, `DELETE /api/auth/profile` | Cookie | Multipart profile image update or remove; safe updated profile response। |

### 9.3 Student learning/course

| Method + endpoint | Access | Input / result |
|---|---|---|
| `GET /api/enrollments` | Signed-in | Own enrollments। |
| `POST /api/enrollments` | Signed-in | Enrollment/self-entry route; payment/approval policy prevents unpaid access। |
| `POST /api/enrollments/[courseId]/progress` | Enrolled student | `{lessonId}`; update completed lesson/progress/course completion। |
| `GET, POST /api/courses/[courseId]/reviews` | Public GET; eligible student POST | POST `{rating,comment}`; unique review eligibility enforced। |
| `GET /api/courses/[courseId]/live/[weekIndex]/[liveIndex]` | Enrolled student | Scheduled live entry; HTTPS URL only after allowed start time। |
| `GET, POST /api/quizzes/[courseId]/[weekIndex]` | Enrolled student | GET quiz/current attempt; POST start or selected answer indices; server date/timer/attempt/grade rules। |
| `GET, POST /api/courses/[courseId]/lessons/[lessonId]/questions` | Enrolled student/admin scope | GET thread; POST `{question}`; caps and expiry apply। |
| `GET /api/assignments` | Signed-in; role/scope | Current student's assignments or staff-managed scoped list। |
| `POST, PUT /api/assignments` | Admin/instructor scoped | Create/update course assignment and due/grade/file parameters। |
| `DELETE /api/assignments/[id]` | Admin/instructor scoped | Delete assignment; related rows follow DB cascade。 |
| `POST /api/assignments/submissions` | Enrolled student | Text/file submission. File limit/type enforced by handler. |
| `PUT /api/assignments/submissions` | Admin/instructor scoped | Grade marks/raw marks and feedback। |
| `GET /api/assignments/submissions/[id]/file` | Submission owner/staff | Authorized file stream। |
| `GET, POST /api/student/notifications` | Current student | List notifications; POST mark notification(s) read according to body action/id। |
| `GET /api/materials/[filename]`, `GET /api/course-material-preview` | Enrolled student/admin | Protected course file/content preview। |

### 9.4 Payments and books

| Method + endpoint | Access | Input / result |
|---|---|---|
| `GET, POST /api/payment-requests` | Signed-in student | GET own request/payment options; POST courseId/provider/transactionId/sender/reference fields; pending request, not enrollment approval। |
| `POST /api/payments/sslcommerz/start` | Student | `{courseId}` → `{checkoutUrl}` when gateway configured and public HTTPS available। |
| `POST /api/payments/sslcommerz/return` | Gateway callback | Form callback verification then safe redirect। |
| `POST /api/payments/sslcommerz/ipn` | Gateway server | Server-to-server notification; verify gateway transaction before marking verified। |
| `POST /api/integrations/android-sms` | Bearer ANDROID_SMS_WEBHOOK_SECRET | `{provider,transactionId,senderId,amount,receivedAt?}` receipt; matching aid only। |
| `GET, POST /api/book-orders` | Signed-in student | GET own requests; POST bookId/provider/transaction/sender/reference to create pending order। |
| `GET /api/books/[id]/pdf` | Approved buyer/admin | Protected PDF bytes; access verified from book order/account। |

### 9.5 Admin endpoints

| Method + endpoint | কাজ |
|---|---|
| `GET,POST,PUT,DELETE /api/admin/courses` | Scoped list, create, update, delete course; course body/schema in route; duplicate can specify assignment copy source। |
| `GET,PUT /api/admin/landing` | Singleton settings GET/replace; includes About, hero, colors, showcase, books and catalog settings; server requires Admin। |
| `GET,PUT /api/admin/books` | Book list/settings read/update। |
| `POST,DELETE /api/admin/site-images` | Multipart site image upload/remove। |
| `GET,POST /api/admin/students`; `PATCH,DELETE /api/admin/students/[id]` | Student list/create/status/remove; destructive delete may require password confirmation। |
| `GET,POST /api/admin/instructors` | Staff/account listing and account creation। |
| `GET,POST,DELETE /api/admin/enrollments` | Enrollment list/create/remove, scoped by course/student। |
| `GET,PUT,DELETE /api/admin/payment-requests` | Review queue, approve/reject, archive/delete route action; verify archive semantics in source before operation। |
| `GET /api/admin/payment-requests/notifications` | Pending-payment notification helper。 |
| `GET,PUT /api/admin/payment-settings` | Provider numbers/settings。 |
| `POST /api/admin/payment-settings/qr` | Multipart payment QR upload। |
| `GET,PUT /api/admin/payment-review-mode` | Payment mode/review policy。 |
| `GET,PUT /api/admin/book-orders` | Review book orders। |
| `GET /api/admin/lesson-questions`; `PATCH /api/admin/lesson-questions/[id]` | Staff question queue; add answer。 |
| `GET,POST /api/admin/notices`; `POST /api/live-announcements` | Scoped course notice and live announcement management。 |
| `GET,PUT /api/admin/session-policy` | Session/device suspension hours policy। |
| `GET,PUT /api/admin/suspension-appeals` | Appeal queue and decision। |
| `POST /api/admin/quiz-question-suggestions` | Gemini-grounded MCQ suggestions from topic/source text; review output before use। |
| `POST,DELETE /api/admin/upload` | Protected lesson/course file upload/remove। |

### 9.6 Other endpoints

`GET /api/course-material-preview`; `GET /api/courses/[id]/availability`; `GET /api/admin/...` are route/page-specific. `GET /api/auth/session` is used by shared header. All endpoint files are discoverable with `rg --files app/api`; route auth/body contract is authoritative in matching `route.ts` and imported Zod schema. File/image routes return bytes or redirect/stream, not JSON; SSLCOMMERZ return route redirects.

---

## 10. Installation ও local setup

### 10.1 Prerequisites

- Node.js `22.12.0` বা পরের compatible release, npm, Git।
- PostgreSQL/Neon database। Neon হলে app-এর জন্য pooled hostname (`-pooler`), migration-এর জন্য direct unpooled hostname।
- Optional: SMTP, S3-compatible storage, Gemini, SSLCOMMERZ merchant configuration।

### 10.2 Local run

```powershell
git clone <repository-url>
cd "Economics Studies"
npm install
Copy-Item .env.example .env.local
# .env.local-এ নিজস্ব development values লিখুন; file commit/share করবেন না
npm run db:generate
npm run db:status
npm run db:deploy
npm run dev
```

তারপর `http://localhost:3000` খুলুন। `dev` script fixed port 3000 ব্যবহার করে। `.env.local` পাল্টালে server restart করুন। `.env.example`-এর placeholder values production configuration নয়।

### 10.3 Environment variable reference

| Variable | প্রয়োজন | কাজ |
|---|---|---|
| `DATABASE_URL` | Required | Runtime PostgreSQL URL; Neon হলে pooled `-pooler` URL। |
| `DATABASE_URL_UNPOOLED` | Neon migration required | Direct connection; Prisma migrations এই URL নেয়। |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | First admin bootstrap | প্রথম admin provisioning; password অন্তত ১৪ অক্ষর; existing admin থাকলে env change password reset করে না। |
| `SITE_URL` | Production strongly required | Public HTTPS root; email links/payment callbacks। |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | Email feature | Password reset/learning mail। |
| `CRON_SECRET` | External cron | `/api/cron/notifications` bearer authentication। |
| `ANDROID_SMS_WEBHOOK_SECRET` | Optional relay | Trusted relay endpoint bearer token; use strong random secret। |
| `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, `SSLCOMMERZ_SANDBOX` | Optional gateway | Merchant checkout/callback verification। |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Optional AI | Assistant/MCQ suggestions; server-only key। |
| `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION` | Production upload storage | Neon Object Storage/S3-compatible bucket access। |
| `NEXT_DIST_DIR` | Optional | Next build output folder override। |

### 10.4 First administrator

`ADMIN_SETUP.md` অনুযায়ী `.env.local`-এ bootstrap email/password দিন; local server চালিয়ে `/login?role=ADMIN` খুলুন, Admin role নিন ও sign in করুন। Bootstrap values শুধু তখনই ব্যবহৃত হয় যখন admin account নেই। Public signup Admin account তৈরি করে না। First login-এর পর unique password দিন/securely manage করুন; deploy-এ example value ব্যবহার করবেন না।

### 10.5 Useful commands

| Command | ফল |
|---|---|
| `npm run dev` | Local Next server port 3000। |
| `npm run build` | Prisma generate + production Next build/type validation। |
| `npm start` | Built production server port 3000। |
| `npm run lint` | ESLint repository-wide। |
| `npm test` | Node test runner: i18n, landing, Drive URLs, schedule, progress, course text logic tests। |
| `npm run db:generate` | Prisma client generate। |
| `npm run db:status` | Migration state inspect। |
| `npm run db:deploy` | Reviewed migration apply। |
| `npm run db:migrate:dev` | Development migration create/apply। |
| `npm run db:check` | Required DB table + temporary transaction health check। |
| `npm run db:studio` | Prisma Studio open। |
| `npm run db:import-json` | Existing JSON data → PostgreSQL import helper; inspect script/backup before use। |

---

## 11. Deployment, backup ও maintenance

### 11.1 Deployment checklist (Vercel/Node host)

1. Production PostgreSQL/Neon branch তৈরি; `DATABASE_URL` pooled, `DATABASE_URL_UNPOOLED` direct দিন।
2. `npm run db:status` দেখে intended branch ও pending migrations review করুন; তারপর `npm run db:deploy`।
3. Vercel environment variables-এ required DB/bootstrap/SITE_URL values দিন। Upload feature production-এ চলবে এমন S3-compatible persistent bucket configure করুন (`AWS_*`)।
4. SMTP, Gemini, SSLCOMMERZ, relay/cron keys কেবল দরকার হলে configure করুন; browser/public environment-এ secret expose করবেন না।
5. Build command `npm run build`; production HTTPS domain-এর `SITE_URL` update করুন।
6. Merchant panel-এ `https://<domain>/api/payments/sslcommerz/ipn` IPN route register করুন; sandbox checkout ও callback test করে তারপর merchant-approved live credentials দিন।
7. Smoke-check: public catalog, login, protected access, admin action, file upload/download, payment callback, scheduled notification।

### 11.2 Notification scheduling

`vercel.json` বর্তমানে `/api/cron/notifications`-এর জন্য দৈনিক `0 0 * * *` schedule দিয়েছে। কিন্তু `ADMIN_SETUP.md`-এর operational notes বলে production delivery-এর জন্য worker-কে প্রতি মিনিটে বা তার চেয়ে ঘন ঘন চালানো প্রয়োজন; in-process notification scheduler continuously running Node server চায়। তাই Vercel daily declaration-কে পূর্ণ notification cadence ধরে নেবেন না। Hosting plan সমর্থন করলে external scheduler দিয়ে `GET /api/cron/notifications`-এ `Authorization: Bearer <CRON_SECRET>` পাঠান, অথবা worker-enabled persistent Node host ব্যবহার করুন। Scheduler interval ও provider plan বাস্তব deploy-এ যাচাই করুন।

### 11.3 Backup ও restore

- PostgreSQL-এর regular automated snapshot/backup চালু করুন; restore test ও retention policy নথিভুক্ত করুন।
- S3/Neon Object Storage-এর uploads, QR, thumbnails, PDFs, assignment submissions backup/replication করুন। DB-র `StoredAsset.storageKey` একা file bytes backup করে না।
- Local JSON fallback/data/uploads থাকলে `data/` persistent volume-এ রাখুন এবং DB/file backups-এর সঙ্গে secure backup করুন। `.gitignore`-এ `/data/` বাদ।
- Backup restore rehearsal staging-এ করুন; production-এ migration run করার আগে latest backup point যাচাই করুন।
- `npm run db:check`, application logs, SMTP/payment callback, storage availability ও failed notification queue পর্যবেক্ষণ করুন।

### 11.4 Update routine

1. Change review/backup → dependency lockfile review → `npm ci`/install।
2. Migration status দেখে branch-safe migration apply।
3. `npm run lint`, `npm test`, `npm run build` চালান।
4. Staging-এ roles, course/payment/quiz/file/internationalization flows smoke test।
5. Deploy, production logs ও callback/notification verify।

---

## 12. Troubleshooting

| লক্ষণ | পরীক্ষা ও সম্ভাব্য সমাধান |
|---|---|
| Server `DATABASE_URL` error | `.env.local` আছে কি, pooled runtime URL ঠিক কি; Neon হলে hostname-এ `-pooler` আছে কি যাচাই। Value log/share করবেন না। |
| `db:status`/migration fail | `DATABASE_URL_UNPOOLED` direct URL কি; Neon-এ migration-এর direct endpoint required; intended branch ও SSL params যাচাই। |
| 3000 port occupied | Existing service বন্ধ/অন্য port strategy স্থির করুন; current dev script port 3000-এ error দেবে। |
| Admin login কাজ করছে না | `ADMIN_EMAIL/PASSWORD` first bootstrap-এর আগে configured কি; account already exists কি; bootstrap env change existing password reset করে না; role Admin select হয়েছে কি। |
| Student login pending/denied | Admin approval status, suspension expiry, role selection এবং active device/session limit পরীক্ষা। |
| Password reset email আসে না | SMTP host/port/secure/user/password/from এবং provider logs পরীক্ষা; account enumeration protection-এর কারণে email না থাকলেও generic response হতে পারে। |
| Upload Vercel-এ fail | Persistent S3-compatible storage variables/bucket/credentials/region configure; serverless local filesystem durable/writable নয়। File limit/type route-specific—form/server validation দেখুন। |
| Book/course image দেখা যায় না | Share URL permissions, supported file ID/format, asset existence, proxy route access ও browser network response পরীক্ষা। Live screenshot-এ একটি book cover unavailable ছিল। |
| Payment pending থাকছে | Receiver/reference/amount/transaction ID, gateway verification callback/IPN reachability, sandbox/live config, admin review queue পরীক্ষা; manual approval final gate। |
| SMS receipt match হয়নি | Relay bearer secret, provider/sender/amount/transaction spelling এবং `receivedAt`; SMS matching aid, auto-approval expected নয়। |
| Live link/lesson এখনো locked | Correct Dhaka-time release date/time, course enrollment/access, publication state এবং server clock config পরীক্ষা। |
| Quiz unavailable/already submitted | Dhaka calendar date, attempt timer/one-attempt key `(user,course,week)`, enrollment ও quiz configuration পরীক্ষা। |
| Notification/email দেরি | Persistent Node worker বা external scheduler schedule, CRON bearer secret, SMTP, event eligibility এবং delivery dedupe/log পরীক্ষা। Vercel config daily schedule হতে পারে, যথেষ্ট নাও। |
| AI assistant unavailable | Server-side Gemini key/model config ও provider quota/network check করুন। User prompt provider-এ পাঠানোর privacy notice পড়ুন। |
| Bengali text English হয়ে যায় | Language selector, locale cookie, saved Bengali field, content fallback/resolver check। Empty Bengali copy থাকলে fallback English/base হতে পারে। |

---

## 13. নিরাপত্তা ও operational notes

- `.env.local`, database URL, email/password, merchant credentials, Gemini key, S3 secret ও bearer tokens কখনো Git/chat/manual/screenshot-এ রাখবেন না।
- Admin access UI hide/show নয়; API server-side role + ownership check authoritative।
- Password bcrypt hash; session token hash DB-তে; account/session policy device limit apply করে।
- Course materials/submission files route-level authorization ছাড়া public link হিসেবে প্রকাশ করবেন না।
- Payment SMS message spoof/delay হতে পারে; automated enrollment approval হিসেবে ব্যবহার করা নিষিদ্ধ operational interpretation।
- Gemini-তে learner prompt এবং relevant course data পাঠানো হতে পারে; sensitive data input দেবেন না। Admin MCQ source text-ও external provider-এ যায়।
- Account/student/payment deletion/archive irreversible impact দিতে পারে; before action, backup/audit retention policy অনুসরণ করুন।
- Student profile image, book cover/PDF, lesson materials upload/remote URL validations route-specific; content rights ও access rights যাচাই করুন।
- Support/payment/onboarding provider terms পরিবর্তিত হতে পারে; production operation-এর আগে provider-এর বর্তমান requirement পুনরায় দেখুন।

---

## 14. Source verification index

| যাচাইয়ের ক্ষেত্র | মূল source |
|---|---|
| Project scripts/dependencies | `package.json`, `package-lock.json` |
| App route/page list | `app/**/page.tsx`, `app/api/**/route.ts` |
| Layout/language/theme/header/footer | `app/layout.tsx`, `components/site-header.tsx`, `components/site-footer.tsx`, `components/language-provider.tsx` |
| Admin tabs and workflows | `components/admin-dashboard.tsx`, module-specific editor components |
| Auth/session | `lib/auth.ts`, `app/api/auth/**` |
| Course/learning | `lib/course-store.ts`, `lib/course-progress.ts`, `lib/course-schedule.ts`, quiz/assignment routes |
| Payments/storage/notification | `lib/course-payment.ts`, `lib/sslcommerz*.ts`, `lib/object-storage.ts`, notification service files |
| Database fields/relations | `prisma/schema.prisma`, `prisma/migrations/` |
| Setup/security/operational behavior | `ADMIN_SETUP.md`, `.env.example`, `prisma7.config.ts`, `next.config.mjs`, `vercel.json` |
| About Us content schema/UI | `lib/landing-page.ts`, `components/about-page-view.tsx`, `components/admin-about-editor.tsx`, `/api/admin/landing` |

### পরিচিত documentation সীমা

Project code ও route contract বিস্তৃত; এই API reference endpoint ও প্রধান contract-কে সংক্ষেপে ধরে। কোনো integration update বা optional field নিয়ে কাজের আগে route handler/Zod schema দেখে field-by-field contract নিশ্চিত করুন। Admin/student private screenshot নেই; authenticated screen state/real account workflow-এর নির্দিষ্ট ছবির বদলে code/source path দেওয়া হয়েছে। Public live screenshot-এ Books cover error দেখা গেছে—এটি capture সময়ের অবস্থা, functional guarantee নয়।

---

**শেষ।** এই Markdown-ই editable source of truth; একই content থেকে DOCX এবং PDF deliverable তৈরি করা হয়েছে।
