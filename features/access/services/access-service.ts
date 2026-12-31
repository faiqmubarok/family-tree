import { randomBytes } from "node:crypto"
import { RequestError } from "@/lib/api"
import { accountSession } from "@/lib/auth"
import { siteUrl, authReady } from "@/lib/supabase"
import { storedTreeSchema } from "@/features/family/data/family-validation"
import type { AccessAction, AccessEntry, AccessResult, Account } from "../data/access-validation"
import { accessStore, withFamilyLock, type AccessStore } from "./repository"
import { permits } from "./permissions"
import { digest, sendLogin } from "./login-service"

export const inviteDuration = 48 * 60 * 60 * 1000

export async function checkActor(store: AccessStore, actor: Account) {
  if (actor.local) return
  const user = accountSession(actor)
  const member = user ? (await store.session(user.sessionId))?.member : await store.byPerson(actor.personId)
  if (member?.role !== actor.role || member.email !== actor.email || !member.authId ||
    (user && (member.authId !== user.authId || member.personId !== actor.personId)))
    throw new RequestError("Akses Anda telah berubah. Muat ulang halaman.", 403)
}

export async function entries(): Promise<AccessEntry[]> {
  return (await accessStore().all()).map(({ personId, email, role, authId, expiresAt }) => ({
    personId, email, role, active: !!authId || role === "OWNER", expiresAt: expiresAt?.toISOString() ?? null,
  }))
}

export async function changeAccess(actor: Account, action: AccessAction): Promise<AccessResult> {
  const { personId } = action
  const token = randomBytes(32).toString("base64url")
  await withFamilyLock(async tx => {
    const store = accessStore(tx)
    await checkActor(store, actor)
    const target = await store.byPerson(personId)
    if (!permits(actor, action, target ?? undefined)) throw new RequestError("Perubahan akses ini tidak diizinkan.", 403)
    const family = storedTreeSchema.parse((await store.family()).tree)
    const person = family.people.find(p => p.id === personId)
    if (!person) throw new RequestError("Anggota tidak ditemukan.", 404)
    const log = (verb: string) => store.log(actor.email, `${verb}: ${person.name}`)
    switch (action.action) {
      case "role":
        await store.update(personId, { role: action.role })
        await log(action.role === "ADMIN" ? "Mengangkat admin" : "Menurunkan admin menjadi anggota")
        break
      case "transfer":
        await store.update(actor.personId, { role: "ADMIN" })
        await store.update(personId, { role: "OWNER" })
        await log("Mengalihkan kepemilikan")
        break
      case "remove":
        await store.remove(personId)
        await log("Mencabut akses")
        break
      case "link":
      case "invite": {
        if (person.deceased) throw new RequestError("Profil yang sudah wafat tidak dapat diundang.", 422)
        if (action.action === "invite" && target?.authId && action.email === target.email)
          throw new RequestError("Masukkan email pengganti yang berbeda.", 422)
        if (target) await store.remove(personId)
        if (target?.authId) await log("Memverifikasi identitas dan mencabut semua sesi lama")
        if (action.action === "link") {
          await store.create({ personId, tokenHash: digest(token), expiresAt: new Date(Date.now() + inviteDuration) })
          await log("Membuat tautan undangan pribadi")
        } else {
          await store.create({ personId, email: action.email })
          await log(target?.authId ? "Memulihkan akses anggota" : "Mengundang lewat email")
        }
      }
    }
  })
  if (action.action === "link") return { url: `${siteUrl}/undangan#${token}` }
  if (action.action === "invite") {
    const delivered = authReady && await sendLogin(action.email).catch(() => false)
    return { delivered }
  }
  return {}
}
