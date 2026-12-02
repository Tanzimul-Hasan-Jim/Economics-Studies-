CREATE TABLE "payment_sms_receipts" (
    "transaction_id" VARCHAR(100) NOT NULL,
    "provider" VARCHAR(40) NOT NULL,
    "sender_id" VARCHAR(40) NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "received_at" TIMESTAMPTZ(3) NOT NULL,
    "matched_request_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "payment_sms_receipts_pkey" PRIMARY KEY ("transaction_id")
);

CREATE INDEX "payment_sms_receipts_matched_request_id_received_at_idx"
ON "payment_sms_receipts"("matched_request_id", "received_at");

ALTER TABLE "payment_requests"
ADD COLUMN "gateway_session_key" VARCHAR(100),
ADD COLUMN "gateway_verified_at" TIMESTAMPTZ(3),
ADD COLUMN "gateway_bank_transaction_id" VARCHAR(100),
ADD COLUMN "gateway_payment_channel" VARCHAR(100);

CREATE UNIQUE INDEX "payment_requests_gateway_session_key_key"
ON "payment_requests"("gateway_session_key");
