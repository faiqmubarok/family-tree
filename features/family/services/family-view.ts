import type { Account } from "@/features/access/data/access-validation"
import { todayISO, type Snapshot } from "../data/family-validation"
import { estimatedAge } from "./dates"

// Semua respons pohon ke browser melewati aturan yang sama, termasuk
// respons simpan tanpa perubahan. Cadangan lengkap khusus pemilik terpisah.
export function familyView(actor: Account, snapshot: Snapshot, today = todayISO()): Snapshot {
  const { tree, revision } = snapshot
  const asOfYear = Number(today.slice(0, 4))
  // Urutan relatif dibutuhkan untuk sapaan dan susunan anak, termasuk
  // kerabat yang sudah wafat dan tanggal wafatnya tidak diketahui.
  const cohorts = new Map([...new Set(tree.people.map(p => p.birth).filter(Boolean))]
    .sort().map((year, index) => [year, index + 1]))
  const people = tree.people.map(p => {
    const age = estimatedAge(p, asOfYear)
    if (actor.admin) return { ...p, age }
    const own = p.id === actor.personId
    return { ...p, birth: own ? p.birth : "", email: own ? p.email : "", age, cohort: cohorts.get(p.birth) }
  })
  return { tree: { ...tree, people }, revision, asOfYear }
}
