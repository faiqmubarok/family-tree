import { createHash } from "node:crypto"
import { createClient } from "@supabase/supabase-js"
import { z } from "zod"
import { RequestError } from "@/lib/api"
import { identity } from "@/lib/auth"
import { adminClient, authReady, projectUrl, publishableKey, sessionClient, siteUrl } from "@/lib/supabase"
import { accessStore, withFamilyLock } from "./repository"

export const digest = (token: string) => createHash("sha256").update(token).digest("hex")

export async function sendLogin(email: string, token?: string) {
  if (!authReady) throw new RequestError("Layanan email belum terhubung.", 503)
  const reservation = await withFamilyLock(async tx => {
    const store = accessStore(tx)
    const member = token ? await store.byToken(digest(token)) : await store.byEmail(email)
    if (!member || (member.expiresAt && member.expiresAt.getTime() <= Date.now())) {
      if (token) throw new RequestError("Undangan sudah dipakai atau kedaluwarsa. Minta tautan baru.", 410)
      return null
    }
    if (member.lastSent && Date.now() - member.lastSent.getTime() < 60_000) {
      if (token) throw new RequestError("Tunggu satu menit sebelum mencoba lagi.", 429)
      return null
    }
    const sent = new Date()
    await store.update(member.personId, { email, tokenHash: null, lastSent: sent })
    if (token) await store.log("Satu Keluarga", `Menunggu verifikasi undangan profil ${member.personId}`)
    return { member, sent }
  })
  if (!reservation) return false
  try {
    if (!reservation.member.authId) {
      // Pendaftaran publik dimatikan. Undangan pertama juga memverifikasi email.
      const { error } = await adminClient().auth.admin.inviteUserByEmail(email, { redirectTo: `${siteUrl}/auth/confirm` })
      if (!error) return true
      if (error.code !== "email_exists" && error.code !== "user_already_exists") throw error
    }
    const mailer = createClient(projectUrl, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } })
    const { error } = await mailer.auth.signInWithOtp({
      email, options: { shouldCreateUser: false, emailRedirectTo: `${siteUrl}/auth/confirm` },
    })
    if (error) throw error
    return true
  } catch {
    const { member, sent } = reservation
    await withFamilyLock(async tx => {
      const store = accessStore(tx)
      const current = await store.byPerson(member.personId)
      if (token && current?.lastSent?.getTime() === sent.getTime() && current.authId === member.authId && current.email === email) {
        await store.update(member.personId, {
          email: member.email, tokenHash: member.tokenHash, expiresAt: member.expiresAt,
        })
        await store.log("Satu Keluarga", `Email gagal dikirim, undangan profil ${member.personId} dapat dicoba lagi`)
      }
    })
    throw new RequestError("Email belum terkirim. Coba lagi dalam satu menit atau hubungi admin.", 503)
  }
}

type Confirmation = { hash: string; type: "email" | "email_change" } | { refresh_token: string }

export async function confirmLogin(input: Confirmation) {
  const client = await sessionClient()
  const type = "hash" in input ? input.type : "email"
  // Tautan bawaan sudah diverifikasi Supabase. Tukar token sekali lagi di server
  // agar identitas dan cookie berasal dari Supabase, bukan data kiriman browser.
  const { data, error } = "hash" in input
    ? await client.auth.verifyOtp({ token_hash: input.hash, type })
    : await client.auth.refreshSession(input)
  if (error) return "invalid"
  if (!data.session && type === "email_change") return "pending"
  const user = data.user
  if (!data.session) return "invalid"
  const { data: claims } = await client.auth.getClaims(data.session.access_token)
  const sessionId = z.uuid().safeParse(claims?.claims.session_id)
  const recentOtp = claims?.claims.amr?.some(entry =>
    typeof entry !== "string" && entry.method === "otp" && entry.timestamp * 1000 >= Date.now() - 600_000)
  const allowed = user?.email_confirmed_at && user.email && sessionId.success &&
    claims?.claims.sub === user.id && ("hash" in input || recentOtp) &&
    await activateSession(user.id, sessionId.data, user.email.toLowerCase(), type)
  if (!allowed) await client.auth.signOut({ scope: "local" })
  return allowed ? "ok" : "invalid"
}

async function activateSession(authId: string, sessionId: string, email: string, type: "email" | "email_change") {
  return withFamilyLock(async tx => {
    const store = accessStore(tx)
    const member = await store.byAuth(authId) ?? (type === "email" ? await store.byEmail(email) : null)
    if (!member || (member.authId && member.authId !== authId)) return false
    if (member.expiresAt && member.expiresAt.getTime() <= Date.now()) return false
    if (member.email !== email && type !== "email_change") return false
    if (member.email !== email) await store.revokeSessions(member.personId)
    await store.update(member.personId, { email, authId, expiresAt: null })
    await store.login(sessionId, member.personId)
    if (!member.authId) await store.log(email, "Mengaktifkan akses keluarga")
    if (member.email !== email) await store.log(email, "Mengganti email masuk")
    return true
  })
}

export async function changeEmail(email: string) {
  if (!authReady) throw new RequestError("Layanan email belum terhubung.", 503)
  if (await accessStore().byEmail(email)) throw new RequestError("Email sudah digunakan.", 409)
  const client = await sessionClient()
  const { error } = await client.auth.updateUser({ email }, { emailRedirectTo: `${siteUrl}/auth/confirm` })
  if (error) throw new RequestError("Perubahan email gagal. Periksa email baru dan coba lagi.", 422)
}

export async function logout() {
  const user = await identity()
  if (user) {
    await accessStore().logout(user.sessionId)
    await (await sessionClient()).auth.signOut({ scope: "local" })
  }
}
