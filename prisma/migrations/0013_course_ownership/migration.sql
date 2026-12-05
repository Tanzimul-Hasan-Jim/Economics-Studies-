ALTER TABLE "courses"
  ADD COLUMN "owner_id" UUID;

CREATE INDEX "courses_owner_id_idx" ON "courses"("owner_id");

ALTER TABLE "courses"
  ADD CONSTRAINT "courses_owner_id_fkey"
  FOREIGN KEY ("owner_id") REFERENCES "users"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
