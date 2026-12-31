import { useMemo, useState } from "react"
import { ArrowUpDown, Route } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import type { FamilyId, Tree } from "../data/family-validation"
import { useHistory } from "../api/use-family"
import { explainConnection } from "../services/graph"
import { restoreTree } from "../services/export"
import { PersonSelect } from "./choice"
import { Salutations } from "./salutations"

export function Connection({ tree, start, show }: { tree: Tree; start?: string; show: (ids: string[], title: string) => void }) {
  const [a, setA] = useState(start ?? "")
  const [b, setB] = useState("")
  const result = useMemo(() => a && b ? explainConnection(tree, a, b) : null, [tree, a, b])
  const others = useMemo(() => tree.people.filter(p => p.id !== a), [tree, a])
  return <FieldGroup className="connection">
    <PersonSelect portrait title="Anggota pertama" people={tree.people} value={a} onChange={v => { setA(v); if (v === b) setB("") }} />
    <PersonSelect portrait title="Anggota kedua" people={others} value={b} onChange={setB}
      action={<Button variant="ghost" disabled={!a || !b} onClick={() => { setA(b); setB(a) }}>
        <ArrowUpDown data-icon="inline-start" />Tukar posisi
      </Button>} />
    <Separator />
    <div className="relationship" role="status" aria-atomic="true">
      {result ? <>
        <strong>{result.title}</strong>
        <p>{result.description} {result.detail}</p>
        <Salutations options={result.options} from={tree.people.find(p => p.id === a)?.name} />
      </> : <p>{a && b ? "Kedua anggota belum terhubung." : "Pilih dua anggota untuk melihat hubungan mereka."}</p>}
    </div>
    {result && <Button onClick={() => show(result.ids, result.title)}><Route data-icon="inline-start" />Lihat jalur di pohon</Button>}
  </FieldGroup>
}

export function History({ id }: { id: FamilyId }) {
  const { data, error } = useHistory(id)
  if (!data) return <p>{error?.message ?? "Memuat riwayat..."}</p>
  if (!data.length) return <p>Belum ada perubahan.</p>
  return data.map(item => <div key={item.id}>{item.summary}
    <small>{item.actor} · {new Date(item.createdAt).toLocaleString("id-ID")}</small>
  </div>)
}

export function Restore({ id, commit }: { id: FamilyId; commit: (tree: Tree, summary: string) => Promise<void> }) {
  const [pending, setPending] = useState(false)
  return <form onSubmit={async e => {
    e.preventDefault()
    const file = new FormData(e.currentTarget).get("backup")
    if (!(file instanceof File)) return
    setPending(true)
    try { await commit(await restoreTree(id, file), "Pulihkan cadangan") }
    catch { toast.error("Cadangan tidak dapat dibaca. Pilih berkas JSON yang diekspor dari Satu Keluarga.") }
    finally { setPending(false) }
  }}><FieldGroup>
    <Field><FieldLabel htmlFor="backup">Berkas cadangan JSON</FieldLabel>
      <Input required name="backup" type="file" id="backup" accept=".json" /></Field>
    <p>Tindakan ini akan mengganti semua anggota dan hubungan di pohon ini.</p>
    <Button variant="destructive" disabled={pending} type="submit">{pending ? "Memulihkan..." : "Ganti pohon dari cadangan"}</Button>
  </FieldGroup></form>
}
