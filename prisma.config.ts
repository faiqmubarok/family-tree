import "dotenv/config"
import { resolve } from "node:path"
import { defineConfig } from "prisma/config"
import { targetDatabase } from "./lib/project"

const remote = process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_DATABASE_URL

function migrationUrl() {
  if (process.env.AKAR_MIGRATE_TARGET !== "supabase") return process.env.DATABASE_URL
  if (!remote) throw new Error("Isi SUPABASE_DIRECT_URL untuk migrasi Supabase.")
  const url = new URL(targetDatabase(remote))
  if (url.port === "6543") throw new Error("Migrasi memerlukan koneksi langsung atau session pooler.")
  // Prisma CLI memakai sslcert untuk CA, sedangkan node-postgres memakai sslrootcert.
  const ca = url.searchParams.get("sslrootcert")
  if (ca) {
    url.searchParams.delete("sslrootcert")
    url.searchParams.set("sslcert", resolve(ca))
  }
  url.searchParams.set("sslmode", "require")
  url.searchParams.set("sslaccept", "strict")
  return url.toString()
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: migrationUrl() },
})
