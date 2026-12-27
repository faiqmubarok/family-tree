import { createServerClient } from "@supabase/ssr"
import { createClient } from "@supabase/supabase-js"
import { cookies } from "next/headers"
import { projectUrl } from "./project"

export { projectUrl }
export const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY ?? ""
export const siteUrl = process.env.AKAR_SITE_URL?.replace(/\/$/, "") ?? "http://127.0.0.1:3000"
export const authReady = Boolean(publishableKey && process.env.SUPABASE_SECRET_KEY &&
  (process.env.NODE_ENV !== "production" || (siteUrl.startsWith("https://") && process.env.SUPABASE_DATABASE_URL)))
export const cookieOptions = { httpOnly: true, secure: siteUrl.startsWith("https:"), sameSite: "lax" as const }

export async function sessionClient(readOnly = false) {
  const jar = await cookies()
  return createServerClient(projectUrl, publishableKey, {
    cookieOptions,
    cookies: {
      getAll: () => jar.getAll(),
      setAll: values => {
        if (!readOnly) for (const { name, value, options } of values) jar.set(name, value, options)
      },
    },
  })
}

export function adminClient() {
  const key = process.env.SUPABASE_SECRET_KEY
  if (!key) throw new Error("Konfigurasi Supabase belum lengkap.")
  return createClient(projectUrl, key, { auth: { persistSession: false, autoRefreshToken: false } })
}
