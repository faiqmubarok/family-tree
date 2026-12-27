export const projectRef = "vfyrenxvupgdeceauzly"
export const projectUrl = `https://${projectRef}.supabase.co`
export const photoBucket = "akar-photos"

export function targetDatabase(connection: string) {
  const url = new URL(connection)
  const direct = url.hostname === `db.${projectRef}.supabase.co` && url.username === "postgres"
  const pooled = url.hostname.endsWith(".pooler.supabase.com") && url.username === `postgres.${projectRef}`
  const unexpected = [...url.searchParams.keys()].some(key =>
    !["sslmode", "pgbouncer", "connection_limit", "pool_timeout", "schema"].includes(key))
  if (!["postgresql:", "postgres:"].includes(url.protocol) || !url.password || (!direct && !pooled)
    || url.pathname !== "/postgres" || unexpected || (url.searchParams.get("schema") ?? "public") !== "public")
    throw new Error("Periksa URL PostgreSQL: gunakan koneksi proyek Supabase Akar.")
  url.searchParams.set("sslmode", "verify-full")
  url.searchParams.set("sslrootcert", "prisma/supabase-ca.crt")
  return url.toString()
}
