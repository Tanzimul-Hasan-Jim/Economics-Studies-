import nodemailer, { type Transporter } from "nodemailer"
import { externalSideEffectsAllowed, runExternalSideEffect } from "@/lib/runtime-safety"

let transporter: Transporter | null = null

export function smtpConfigured() {
  return externalSideEffectsAllowed() && Boolean(process.env.SMTP_HOST && process.env.SMTP_FROM)
}

function getTransporter() {
  if (transporter) return transporter
  const host = process.env.SMTP_HOST
  const from = process.env.SMTP_FROM
  if (!host || !from) return null
  const port = Number(process.env.SMTP_PORT || 587)
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("SMTP_PORT must be a valid port number.")
  transporter = nodemailer.createTransport({
    host,
    port,
    secure: process.env.SMTP_SECURE === "true",
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
    auth: process.env.SMTP_USER && process.env.SMTP_PASSWORD
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
      : undefined,
  })
  return transporter
}

export async function sendLearningEmail(to: string, subject: string, text: string, actionUrl: string) {
  const client = getTransporter()
  if (!client) return false
  const from = process.env.SMTP_FROM
  if (!from) throw new Error("SMTP_FROM is required to send learning notifications.")
  const escapedSubject = escapeHtml(subject)
  const escapedText = escapeHtml(text)
  const escapedUrl = escapeHtml(actionUrl)
  const result = await runExternalSideEffect(() => client.sendMail({
    from,
    to,
    subject,
    text: `${text}\n\nOpen: ${actionUrl}`,
    html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#0f172a"><div style="background:#071226;color:#fff;padding:24px;border-radius:16px"><p style="color:#67e8f9;font-weight:bold">ECONOMICS STUDIES</p><h1 style="font-size:22px">${escapedSubject}</h1></div><p style="line-height:1.7">${escapedText}</p><p><a href="${escapedUrl}" style="display:inline-block;background:#0e7490;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none;font-weight:bold">Open learning space</a></p></div>`,
  }))
  if (!result.allowed) return false
  const info = result.value
  const smtpCode = Number(info.response?.match(/^\d{3}/)?.[0]) || null
  console.info("Learning notification SMTP result.", {
    acceptedRecipients: info.accepted?.length ?? 0,
    rejectedRecipients: info.rejected?.length ?? 0,
    smtpCode,
  })
  if (!info.accepted?.length) throw new Error("SMTP did not accept the learning notification recipient.")
  return true
}

export async function sendPasswordResetEmail(to: string, resetUrl: string) {
  const client = getTransporter()
  if (!client) return false
  const escapedUrl = escapeHtml(resetUrl)
  const result = await runExternalSideEffect(() => client.sendMail({
    from: process.env.SMTP_FROM!,
    to,
    subject: "Reset your Economics Studies password",
    text: `We received a request to reset your password. This link expires in 30 minutes and can only be used once:\n\n${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#0f172a"><h1>Reset your password</h1><p>This link expires in 30 minutes and can only be used once.</p><p><a href="${escapedUrl}" style="display:inline-block;background:#0e7490;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none;font-weight:bold">Reset password</a></p><p>If you did not request this, you can ignore this email.</p></div>`,
  }))
  if (!result.allowed) return false
  const info = result.value
  const smtpCode = Number(info.response?.match(/^\d{3}/)?.[0]) || null
  console.info("Password reset SMTP result.", {
    acceptedRecipients: info.accepted?.length ?? 0,
    rejectedRecipients: info.rejected?.length ?? 0,
    smtpCode,
  })
  if (!info.accepted?.length) throw new Error("SMTP did not accept the password reset recipient.")
  return true
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character] ?? character)
}
