import type { InvitationPreview } from "../data/access-validation"
import { storedTreeSchema } from "@/features/family/data/family-validation"

type InvitationStore = {
  byToken: (hash: string) => Promise<{ personId: string; expiresAt: Date | null; email: string | null; authId: string | null } | null>
  family: () => Promise<{ tree: unknown }>
}

// Tautan baru diklaim saat mengirim email, bukan saat pratinjau dibuka.
export async function previewInvitation(store: InvitationStore, hash: string): Promise<InvitationPreview> {
  const member = await store.byToken(hash)
  if (!member?.expiresAt || member.email || member.authId) return { status: "invalid" }
  if (member.expiresAt.getTime() <= Date.now()) return { status: "expired" }
  const tree = storedTreeSchema.parse((await store.family()).tree)
  const person = tree.people.find(p => p.id === member.personId && !p.deceased)
  if (!person) return { status: "invalid" }
  return { status: "valid", name: person.nickname || person.name }
}
