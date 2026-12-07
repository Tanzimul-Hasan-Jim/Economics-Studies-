CREATE TABLE "book_orders" (
  "id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "book_id" VARCHAR(100) NOT NULL,
  "provider" VARCHAR(40) NOT NULL,
  "transaction_id" VARCHAR(100) NOT NULL,
  "sender_number" VARCHAR(40) NOT NULL,
  "reference" VARCHAR(40) NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "status" VARCHAR(20) NOT NULL DEFAULT 'pending',
  "submitted_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reviewed_at" TIMESTAMPTZ(3),
  "reviewed_by" UUID,
  CONSTRAINT "book_orders_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "book_orders_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "book_orders_transaction_id_key" ON "book_orders"("transaction_id");
CREATE INDEX "book_orders_student_id_book_id_status_idx" ON "book_orders"("student_id", "book_id", "status");
CREATE INDEX "book_orders_status_submitted_at_idx" ON "book_orders"("status", "submitted_at");
