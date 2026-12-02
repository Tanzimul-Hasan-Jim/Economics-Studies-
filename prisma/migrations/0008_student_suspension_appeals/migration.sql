CREATE TYPE "SuspensionAppealStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

CREATE TABLE "suspension_appeals" (
    "id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "status" "SuspensionAppealStatus" NOT NULL DEFAULT 'PENDING',
    "agreement_text" VARCHAR(1000) NOT NULL,
    "submitted_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewed_at" TIMESTAMPTZ(3),
    "reviewed_by" UUID,
    CONSTRAINT "suspension_appeals_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "suspension_appeals_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "suspension_appeals_status_submitted_at_idx" ON "suspension_appeals"("status", "submitted_at");
CREATE INDEX "suspension_appeals_student_id_status_idx" ON "suspension_appeals"("student_id", "status");
