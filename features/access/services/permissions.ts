import type { Role } from "@/generated/prisma/enums"
import type { AccessAction, Account } from "../data/access-validation"
import type { Tree } from "@/features/family/data/family-validation"

export function permits(actor: Account, action: AccessAction, target?: { role: Role; authId: string | null }) {
  if (actor.role === "VIEWER" || action.personId === actor.personId || target?.role === "OWNER") return false
  if (action.action === "transfer") return !actor.local && actor.role === "OWNER" && target?.role === "ADMIN" && !!target.authId
  if (action.action === "role") return actor.role === "OWNER" && !!target?.authId
  if (target?.role === "ADMIN") return false
  if (action.action === "remove") return !!target
  return !target?.authId || action.identityVerified === true
}

// Admin boleh mengelola satu profil per perubahan dan merapikan banyak posisi.
export function canWriteTree(role: Role, before: Tree, next: Tree) {
  if (role === "OWNER") return true
  if (role !== "ADMIN" || before.title !== next.title) return false
  const previous = new Map(before.people.map(p => [p.id, p]))
  const affected = new Set<string>()
  for (const p of next.people) {
    const old = previous.get(p.id)
    if (!old || JSON.stringify({ ...old, position: undefined }) !== JSON.stringify({ ...p, position: undefined }))
      affected.add(p.id)
    previous.delete(p.id)
  }
  for (const id of previous.keys()) affected.add(id)
  if (affected.size > 1) return false
  const prior = new Map(before.relations.map(r => [JSON.stringify(r), r]))
  const added = next.relations.filter(r => !prior.delete(JSON.stringify(r)))
  const changes = [...added, ...prior.values()]
  if (!changes.length) return true
  const candidates = affected.size ? [...affected] : [changes[0].from, changes[0].to]
  return candidates.some(id => changes.every(r => r.from === id || r.to === id))
}
