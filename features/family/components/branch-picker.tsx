import { useMemo, useState } from "react"
import { Check, Network } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import type { BranchIndex } from "../services/branches"
import type { Tree } from "../data/family-validation"
import { Portrait } from "./portrait"

export default function BranchPicker({ tree, index, current, parent, choose }: {
  tree: Tree; index: BranchIndex; current: string; parent?: string; choose: (id: string) => void
}) {
  const [query, setQuery] = useState("")
  const [limit, setLimit] = useState(30)
  const people = useMemo(() => new Map(tree.people.map(p => [p.id, p])), [tree])
  const term = query.trim().toLowerCase()
  const choices = [...index.choices.values()].filter(c =>
    (!parent || c.roots.includes(parent)) &&
    [c.label, ...c.roots.map(id => people.get(id)?.nickname)].join(" ").toLowerCase().includes(term))
  return <div className="branch-picker">
    {!parent && <Input type="search" aria-label="Cari cabang keluarga" placeholder="Cari nama orang tua…"
      value={query} onChange={e => { setQuery(e.target.value); setLimit(30) }} />}
    {!parent && !term && <button className="access-row" onClick={() => choose("")}>
      <Network /><span>Seluruh keluarga<small>{tree.people.length} anggota</small></span>
      {!current && <Check aria-label="Dipilih" />}
    </button>}
    {!choices.length && <p role="status">Tidak ada cabang yang cocok.</p>}
    {choices.slice(0, limit).map(c => <button key={c.id} className="access-row" onClick={() => choose(c.id)}>
      <Portrait person={people.get(c.roots[0])!} />
      <span>{c.label}<small>{index.members(c).size} anggota</small></span>
      {current === c.id && <Check aria-label="Dipilih" />}
    </button>)}
    {choices.length > limit && <Button variant="outline" onClick={() => setLimit(limit + 30)}>Lihat cabang lainnya</Button>}
  </div>
}
