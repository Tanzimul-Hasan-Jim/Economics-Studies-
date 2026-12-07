const externalCredentialKeys = [
  "SMTP_HOST", "SMTP_PORT", "SMTP_SECURE", "SMTP_USER", "SMTP_PASSWORD", "SMTP_FROM",
  "SSLCOMMERZ_STORE_ID", "SSLCOMMERZ_STORE_PASSWORD", "SSLCOMMERZ_SANDBOX",
  "GEMINI_API_KEY", "GEMINI_MODEL",
  "AWS_ENDPOINT_URL_S3", "AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY", "AWS_REGION",
  "CRON_SECRET", "SMS_WEBHOOK_SECRET",
]

export function sanitizeDevelopmentEnvironment(env) {
  for (const key of externalCredentialKeys) delete env[key]
  for (const key of ["VERCEL_ENV", "VERCEL", "DATABASE_TARGET", "AWS_LAMBDA_FUNCTION_NAME", "LAMBDA_TASK_ROOT", "NETLIFY"]) delete env[key]
  env.APP_ENV = "development"
  env.SITE_URL = "http://127.0.0.1:3000"
  env.NEXT_TELEMETRY_DISABLED = "1"
  env.PLAYWRIGHT_TEST = "1"
  return env
}

export function assertLoopbackDatabaseUrls(env) {
  for (const key of ["DATABASE_URL", "DATABASE_URL_UNPOOLED"]) {
    const value = env[key]
    if (!value && key === "DATABASE_URL_UNPOOLED") continue
    if (!value) throw new Error(`${key} is required. Put a local PostgreSQL URL in .env.development.local.`)
    let hostname
    try { hostname = new URL(value).hostname.toLowerCase() } catch { throw new Error(`${key} must be a valid PostgreSQL URL.`) }
    if (!(["localhost", "127.0.0.1", "::1", "[::1]"].includes(hostname))) {
      throw new Error(`Refusing to start the safe development server with non-local ${key} host '${hostname}'. Use an isolated local database.`)
    }
  }
}
