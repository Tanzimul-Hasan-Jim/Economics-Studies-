-- CreateTable
CREATE TABLE "notification_deliveries" (
    "event_key" VARCHAR(200) NOT NULL,
    "recipient_id" UUID NOT NULL,
    "event_type" VARCHAR(30) NOT NULL,
    "course_id" VARCHAR(120),
    "activated_at" TIMESTAMPTZ(3) NOT NULL,
    "read_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_deliveries_pkey" PRIMARY KEY ("event_key")
);

-- CreateTable
CREATE TABLE "password_reset_requests" (
    "email" VARCHAR(254) NOT NULL,
    "token_hash" VARCHAR(64) NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "landing_page_configuration" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "settings" JSONB NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "landing_page_configuration_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "notification_deliveries_recipient_id_read_at_activated_at_idx" ON "notification_deliveries"("recipient_id", "read_at", "activated_at");

-- CreateIndex
CREATE INDEX "notification_deliveries_course_id_event_type_idx" ON "notification_deliveries"("course_id", "event_type");

-- CreateIndex
CREATE UNIQUE INDEX "password_reset_requests_email_key" ON "password_reset_requests"("email");

-- CreateIndex
CREATE UNIQUE INDEX "password_reset_requests_token_hash_key" ON "password_reset_requests"("token_hash");

-- CreateIndex
CREATE INDEX "password_reset_requests_expires_at_idx" ON "password_reset_requests"("expires_at");

-- AddForeignKey
ALTER TABLE "notification_deliveries" ADD CONSTRAINT "notification_deliveries_recipient_id_fkey" FOREIGN KEY ("recipient_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_deliveries" ADD CONSTRAINT "notification_deliveries_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE SET NULL ON UPDATE CASCADE;
