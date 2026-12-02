ALTER TABLE "payment_requests"
DROP CONSTRAINT "payment_requests_student_id_fkey";

ALTER TABLE "payment_requests"
ALTER COLUMN "student_id" DROP NOT NULL,
ADD COLUMN "archived_at" TIMESTAMPTZ(3),
ADD COLUMN "archived_by" UUID;

ALTER TABLE "payment_requests"
ADD CONSTRAINT "payment_requests_student_id_fkey"
FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "payment_requests_archived_at_submitted_at_idx"
ON "payment_requests"("archived_at", "submitted_at");
