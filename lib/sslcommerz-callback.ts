import { prisma } from "@/lib/prisma"
import { validateSslCommerzTransaction } from "@/lib/sslcommerz"

export async function verifyAndRecordGatewayPayment(validationId: string, merchantTransactionId: string) {
  const request = await prisma.paymentRequest.findUnique({ where: { transactionId: merchantTransactionId } })
  if (!request || request.provider !== "sslcommerz") return { ok: false as const, reason: "order_not_found" as const }

  const payment = await validateSslCommerzTransaction(validationId)
  const amount = Number(payment.amount)
  const statusValid = payment.status === "VALID" || payment.status === "VALIDATED"
  if (!statusValid || payment.tran_id !== request.transactionId || payment.currency !== "BDT" || !Number.isFinite(amount) || Math.abs(amount - Number(request.amount)) >= 0.01 || String(payment.risk_level ?? "") !== "0") {
    return { ok: false as const, reason: "payment_mismatch" as const }
  }

  await prisma.paymentRequest.update({
    where: { id: request.id },
    data: {
      gatewayVerifiedAt: request.gatewayVerifiedAt ?? new Date(),
      gatewayBankTransactionId: payment.bank_tran_id?.slice(0, 100) ?? null,
      gatewayPaymentChannel: payment.card_type?.slice(0, 100) ?? null,
    },
  })
  return { ok: true as const, requestId: request.id, courseId: request.courseId }
}
