CREATE TABLE "live_announcements" (
    "id" UUID NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "message" VARCHAR(1000) NOT NULL,
    "category" VARCHAR(40) NOT NULL DEFAULT 'notice',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "live_announcements_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "live_announcements_created_at_idx" ON "live_announcements"("created_at");
