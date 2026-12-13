CREATE TYPE "GeneralNoticeStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');
CREATE TYPE "GeneralNoticeAttachmentKind" AS ENUM ('IMAGE', 'PDF');

CREATE TABLE "general_notice_categories" (
  "slug" VARCHAR(80) NOT NULL,
  "name_en" VARCHAR(80) NOT NULL,
  "name_bn" VARCHAR(80) NOT NULL,
  "is_system" BOOLEAN NOT NULL DEFAULT false,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "general_notice_categories_pkey" PRIMARY KEY ("slug")
);

CREATE TABLE "general_notices" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "slug" VARCHAR(180) NOT NULL,
  "category_slug" VARCHAR(80) NOT NULL,
  "title_en" VARCHAR(200) NOT NULL,
  "title_bn" VARCHAR(200),
  "summary_en" VARCHAR(320) NOT NULL,
  "summary_bn" VARCHAR(320),
  "body_en" TEXT NOT NULL,
  "body_bn" TEXT,
  "external_links" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "is_pinned" BOOLEAN NOT NULL DEFAULT false,
  "status" "GeneralNoticeStatus" NOT NULL DEFAULT 'DRAFT',
  "scheduled_at" TIMESTAMPTZ(3),
  "published_at" TIMESTAMPTZ(3),
  "expires_at" TIMESTAMPTZ(3),
  "created_by_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "general_notices_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "general_notice_attachments" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "notice_id" UUID NOT NULL,
  "kind" "GeneralNoticeAttachmentKind" NOT NULL,
  "url" VARCHAR(500) NOT NULL,
  "name_en" VARCHAR(160) NOT NULL,
  "name_bn" VARCHAR(160),
  "storage_key" VARCHAR(255),
  "mime_type" VARCHAR(120),
  "size_bytes" INTEGER,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "general_notice_attachments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "general_notice_board_settings" (
  "id" INTEGER NOT NULL DEFAULT 1,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "initial_count" INTEGER NOT NULL DEFAULT 4,
  "new_indicator_days" INTEGER NOT NULL DEFAULT 7,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "general_notice_board_settings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "general_notice_board_settings_initial_count_check" CHECK ("initial_count" BETWEEN 1 AND 20),
  CONSTRAINT "general_notice_board_settings_new_days_check" CHECK ("new_indicator_days" BETWEEN 1 AND 30)
);

CREATE UNIQUE INDEX "general_notices_slug_key" ON "general_notices"("slug");
CREATE INDEX "general_notice_categories_is_active_sort_order_idx" ON "general_notice_categories"("is_active", "sort_order");
CREATE INDEX "general_notices_status_scheduled_at_expires_at_is_pinned_published_at_idx" ON "general_notices"("status", "scheduled_at", "expires_at", "is_pinned", "published_at");
CREATE INDEX "general_notices_category_slug_status_published_at_idx" ON "general_notices"("category_slug", "status", "published_at");
CREATE INDEX "general_notices_created_at_idx" ON "general_notices"("created_at");
CREATE INDEX "general_notice_attachments_notice_id_sort_order_idx" ON "general_notice_attachments"("notice_id", "sort_order");
CREATE INDEX "general_notice_attachments_storage_key_idx" ON "general_notice_attachments"("storage_key");

ALTER TABLE "general_notices" ADD CONSTRAINT "general_notices_category_slug_fkey"
  FOREIGN KEY ("category_slug") REFERENCES "general_notice_categories"("slug") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "general_notices" ADD CONSTRAINT "general_notices_created_by_id_fkey"
  FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "general_notice_attachments" ADD CONSTRAINT "general_notice_attachments_notice_id_fkey"
  FOREIGN KEY ("notice_id") REFERENCES "general_notices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "general_notice_categories" ("slug", "name_en", "name_bn", "is_system", "sort_order", "updated_at") VALUES
  ('general', 'General Notice', 'সাধারণ নোটিশ', true, 10, CURRENT_TIMESTAMP),
  ('academic', 'Academic Notice', 'একাডেমিক নোটিশ', true, 20, CURRENT_TIMESTAMP),
  ('admission', 'Admission Notice', 'ভর্তি বিজ্ঞপ্তি', true, 30, CURRENT_TIMESTAMP),
  ('examination', 'Examination', 'পরীক্ষা', true, 40, CURRENT_TIMESTAMP),
  ('class-schedule', 'Class Schedule', 'ক্লাসের সময়সূচি', true, 50, CURRENT_TIMESTAMP),
  ('special-offer', 'Special Offer', 'বিশেষ অফার', true, 60, CURRENT_TIMESTAMP),
  ('important-update', 'Important Update', 'গুরুত্বপূর্ণ আপডেট', true, 70, CURRENT_TIMESTAMP),
  ('maintenance', 'Maintenance', 'রক্ষণাবেক্ষণ', true, 80, CURRENT_TIMESTAMP),
  ('events', 'Events', 'অনুষ্ঠান', true, 90, CURRENT_TIMESTAMP);
