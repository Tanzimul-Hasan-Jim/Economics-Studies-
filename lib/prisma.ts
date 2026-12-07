import { PrismaNeon } from "@prisma/adapter-neon"
import { PrismaPg } from "@prisma/adapter-pg"
import { PrismaClient } from "@prisma/client"
import { assertSafeLocalDatabaseTarget } from "@/lib/runtime-safety"

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient }

function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) throw new Error("DATABASE_URL is required to connect to PostgreSQL.")
  assertSafeLocalDatabaseTarget(connectionString)

  const hostname = new URL(connectionString).hostname.toLowerCase()
  if (hostname.endsWith(".neon.tech")) {
    if (!hostname.includes("-pooler.")) {
      throw new Error("DATABASE_URL must use Neon's pooled (-pooler) endpoint for the application.")
    }
    return new PrismaClient({ adapter: new PrismaNeon({ connectionString }) })
  }

  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) })
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient()
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma
