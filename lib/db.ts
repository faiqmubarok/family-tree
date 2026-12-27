import { PrismaPg } from "@prisma/adapter-pg"
import { PrismaClient } from "@/generated/prisma/client"
import { targetDatabase } from "./project"

const cache = globalThis as typeof globalThis & { akarDb?: PrismaClient }
const connectionString = process.env.SUPABASE_DATABASE_URL
  ? targetDatabase(process.env.SUPABASE_DATABASE_URL) : process.env.DATABASE_URL
export const db = cache.akarDb?.membership ? cache.akarDb : new PrismaClient({
  adapter: new PrismaPg({ connectionString, max: 5 }),
})
if (process.env.NODE_ENV !== "production") cache.akarDb = db
