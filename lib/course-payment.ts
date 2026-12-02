export const paymentProviders = ["bkash", "nagad", "rocket"] as const
export type ManualPaymentProvider = (typeof paymentProviders)[number]
export type PaymentProvider = ManualPaymentProvider | "sslcommerz"

export const paymentProviderLabels: Record<PaymentProvider, string> = {
  bkash: "bKash",
  nagad: "Nagad",
  rocket: "Rocket",
  sslcommerz: "Online gateway",
}

export function getCoursePaymentCode(courseId: string) {
  let hash = 2166136261
  for (let index = 0; index < courseId.length; index += 1) {
    hash = Math.imul(hash ^ courseId.charCodeAt(index), 16777619)
  }
  return `ES-${(hash >>> 0).toString(36).toUpperCase().padStart(7, "0")}`
}
