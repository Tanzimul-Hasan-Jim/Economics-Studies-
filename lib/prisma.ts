import { PrismaNeon } from "@prisma/adapter-neon"
import { PrismaPg } from "@prisma/adapter-pg"
import { PrismaClient } from "@prisma/client"
import { assertSafeLocalDatabaseTarget } from "@/lib/runtime-safety"
import { createLazyClient } from "@/lib/lazy-client"

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient }
let processPrismaClient = globalForPrisma.prisma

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

function getPrismaClient() {
  if (processPrismaClient) return processPrismaClient
  const client = createPrismaClient()
  processPrismaClient = client
  if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = client
  return client
}

// Importing modules that reference `prisma` during Next.js build analysis must
// not initialize a database connection. The first actual DB operation still
// requires and validates DATABASE_URL through createPrismaClient().
export const prisma = createLazyClient<PrismaClient>(getPrismaClient)
