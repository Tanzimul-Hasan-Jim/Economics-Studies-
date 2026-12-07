import { loadEnvConfig } from "@next/env"
import { defineConfig, env } from "prisma/config"

loadEnvConfig(process.cwd())

const isGenerateCommand = process.argv.includes("generate")
const isSchemaOnlyCommand = process.argv.includes("validate") || process.argv.includes("format")
const appDatabaseUrl = process.env.DATABASE_URL?.trim()
const unpooledDatabaseUrl = process.env.DATABASE_URL_UNPOOLED?.trim()

function assertSafeLocalDatabaseTarget(databaseUrl: string | undefined, label: string) {
  const appMode = process.env.APP_ENV?.trim().toLowerCase()
  const vercelMode = process.env.VERCEL_ENV?.trim().toLowerCase()
  const mode = process.env.NODE_ENV === "test" || appMode === "test"
    ? "test"
    : vercelMode === "preview" || appMode === "preview"
      ? "preview"
      : appMode === "staging"
        ? "staging"
        : "local"
  if (!databaseUrl) throw new Error(`${label} is required for local development and tests.`)
  const hostname = new URL(databaseUrl).hostname.toLowerCase()
  const parsedUrl = new URL(databaseUrl)
  const localHost = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(hostname)
  if (mode === "local" && !localHost && appMode !== "production" && vercelMode !== "production") {
    throw new Error(`Refusing an unclassified/local Prisma command against non-local database host '${hostname}'. Set APP_ENV=production only for an explicitly intended production command.`)
  }
  if (mode === "test" && (!localHost || !/(^|[-_])test($|[-_])/i.test(decodeURIComponent(parsedUrl.pathname.replace(/^\//, ""))))) {
    throw new Error("Automated tests and Prisma commands require a dedicated local PostgreSQL database with 'test' in its name.")
  }
  if ((mode === "preview" || mode === "staging") && !localHost && process.env.DATABASE_TARGET !== mode) {
    throw new Error(`Set DATABASE_TARGET=${mode} after verifying the isolated ${mode} database before running Prisma commands.`)
  }
}

if (!isGenerateCommand) {
  const requiredUrl = appDatabaseUrl || env("DATABASE_URL")
  const appDatabaseHost = new URL(requiredUrl).hostname.toLowerCase()
  if (!isSchemaOnlyCommand) {
    assertSafeLocalDatabaseTarget(appDatabaseUrl, "DATABASE_URL")
    assertSafeLocalDatabaseTarget(unpooledDatabaseUrl || appDatabaseUrl, "DATABASE_URL_UNPOOLED")
  }
  const isNeonDatabase = appDatabaseHost.endsWith(".neon.tech")

  if (isNeonDatabase && !appDatabaseHost.includes("-pooler.")) {
    throw new Error("DATABASE_URL must use Neon's pooled (-pooler) endpoint for the application.")
  }
  if (isNeonDatabase && !unpooledDatabaseUrl) {
    throw new Error("DATABASE_URL_UNPOOLED is required for Prisma migrations against Neon.")
  }
  if (isNeonDatabase && unpooledDatabaseUrl) {
    const unpooledHost = new URL(unpooledDatabaseUrl).hostname.toLowerCase()
    if (!unpooledHost.endsWith(".neon.tech") || unpooledHost.includes("-pooler.")) {
      throw new Error("DATABASE_URL_UNPOOLED must use Neon's direct, non-pooled endpoint.")
    }
  }
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: unpooledDatabaseUrl || appDatabaseUrl || "postgresql://localhost:5432/postgres" },
})
