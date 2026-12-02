ALTER TABLE "users"
ADD COLUMN "suspended_until" TIMESTAMPTZ(3);

ALTER TABLE "sessions"
ADD COLUMN "device_id" UUID;

CREATE UNIQUE INDEX "sessions_user_id_device_id_key"
ON "sessions"("user_id", "device_id");
