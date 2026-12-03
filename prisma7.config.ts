import { loadEnvConfig } from "@next/env"
import { defineConfig, env } from "prisma/config"

loadEnvConfig(process.cwd())

const isGenerateCommand = process.argv.includes("generate")
const appDatabaseUrl = process.env.DATABASE_URL?.trim()
const unpooledDatabaseUrl = process.env.DATABASE_URL_UNPOOLED?.trim()

if (!isGenerateCommand) {
  const requiredUrl = appDatabaseUrl || env("DATABASE_URL")
  const appDatabaseHost = new URL(requiredUrl).hostname.toLowerCase()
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
