import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

// SECURITY: Only log queries in non-production to avoid leaking PII
// (user content, session tokens in WHERE clauses) to production logs.
const logLevel = process.env.NODE_ENV === 'production'
  ? ['warn', 'error']
  : ['query', 'warn', 'error']

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: logLevel as any,
  })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db