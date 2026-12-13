export type RuntimeMode = "development" | "test" | "preview" | "staging" | "production" | "unknown"

export function getRuntimeMode(env: NodeJS.ProcessEnv = process.env): RuntimeMode {
  if (env.NODE_ENV === "test") return "test"
  if (env.VERCEL_ENV === "production") return "production"
  if (env.VERCEL_ENV === "preview") return "preview"
  if (env.VERCEL_ENV === "development") return "development"
  if (env.NODE_ENV === "development") return "development"
  const appEnv = env.APP_ENV?.trim().toLowerCase()
  if (["development", "test", "preview", "staging", "production"].includes(appEnv ?? "")) return appEnv as RuntimeMode
  return "unknown"
}

export function externalSideEffectsAllowed(env: NodeJS.ProcessEnv = process.env) {
  return getRuntimeMode(env) === "production"
}

export function remoteObjectStorageAllowed(env: NodeJS.ProcessEnv = process.env, configured = true) {
  return configured && externalSideEffectsAllowed(env)
}

export function allowDemoContentFallback(env: NodeJS.ProcessEnv = process.env) {
  const mode = getRuntimeMode(env)
  return mode === "development" || mode === "test"
}

export async function runExternalSideEffect<T>(action: () => Promise<T>, env: NodeJS.ProcessEnv = process.env) {
  if (!externalSideEffectsAllowed(env)) return { allowed: false as const }
  return { allowed: true as const, value: await action() }
}

export function assertSafeLocalDatabaseTarget(databaseUrl: string | undefined, env: NodeJS.ProcessEnv = process.env) {
  const mode = getRuntimeMode(env)
  if (mode === "production") return
  if (!databaseUrl) throw new Error("DATABASE_URL is required for local development and tests.")
  let hostname: string
  try { hostname = new URL(databaseUrl).hostname.toLowerCase() } catch { throw new Error("DATABASE_URL must be a valid PostgreSQL URL.") }
  const parsedUrl = new URL(databaseUrl)
  const localHost = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(hostname)
  if (mode === "preview" || mode === "staging") {
    if (!localHost && env.DATABASE_TARGET !== mode) {
      throw new Error(`Set DATABASE_TARGET=${mode} after verifying the isolated ${mode} database.`)
    }
    return
  }
  if (!localHost) {
    throw new Error(`Refusing ${mode} database access to non-local host '${hostname}'. Use a dedicated local database.`)
  }
  if (mode === "test" && !/(^|[-_])test($|[-_])/i.test(decodeURIComponent(parsedUrl.pathname.replace(/^\//, "")))) {
    throw new Error("Automated tests require a dedicated local PostgreSQL database with 'test' in its name, such as economics_studies_test.")
  }
}
