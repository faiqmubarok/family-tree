import { headers } from "next/headers"
import { z } from "zod"
import type { Account } from "@/features/access/data/access-validation"
import { accessStore } from "@/features/access/services/repository"
import { authReady, sessionClient } from "./supabase"

// Ikat identitas ke objek permintaan tanpa menyertakannya dalam props React.
const sessions = new WeakMap<Account, { sessionId: string; authId: string }>()
export const accountSession = (account: Account) => sessions.get(account)

export async function identity(readOnly = false) {
  if (!authReady) return null
  const client = await sessionClient(readOnly)
  const { data } = await client.auth.getClaims()
  const session = z.uuid().safeParse(data?.claims.session_id)
  if (!session.success || !data?.claims.sub) return null
  return { sessionId: session.data, authId: data.claims.sub }
}

export async function getAccount(readOnly = false): Promise<Account | null> {
  const host = (await headers()).get("host") ?? ""
  const local = process.env.NODE_ENV === "development" && !authReady && !process.env.SUPABASE_DATABASE_URL &&
    process.env.AKAR_LOCAL_ADMIN === "true" && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) &&
    ["localhost", "127.0.0.1", "[::1]"].includes(new URL(process.env.DATABASE_URL!).hostname)
  const store = accessStore()
  if (local) {
    const owner = await store.owner()
    return { personId: owner?.personId ?? "", email: owner?.email ?? "admin@localhost", role: "OWNER", admin: true, local: true }
  }
  const user = await identity(readOnly)
  if (!user) return null
  const login = await store.session(user.sessionId)
  if (!login || login.member.authId !== user.authId || !login.member.email) return null
  const { personId, role, email } = login.member
  const account = { personId, email, role, admin: role !== "VIEWER", local: false }
  sessions.set(account, user)
  return account
}
