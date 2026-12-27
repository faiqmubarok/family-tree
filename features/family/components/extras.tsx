import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import type { FamilyId, Tree } from "../data/family-validation"
import { useHistory } from "../api/use-family"
import { connection } from "../services/graph"
import { displayDate } from "../services/dates"
import { restoreTree } from "../services/export"
import { PersonSelect } from "./choice"

export function Connection({ tree, start, show }: { tree: Tree; start?: string; show: (ids: string[], title: string) => void }) {
  const [a, setA] = useState(start ?? "")
  const [b, setB] = useState("")
  const result = a && b ? connection(tree, a, b) : null
  return <FieldGroup>
    <PersonSelect title="Anggota pertama" people={tree.people} value={a} onChange={v => { setA(v); if (v === b) setB("") }} />
    <PersonSelect title="Anggota kedua" people={tree.people.filter(p => p.id !== a)} value={b} onChange={setB} />
    {result ? <><strong>{result.title}</strong>
      <p>{result.ids.map(id => tree.people.find(p => p.id === id)?.name).join(" → ")}</p>
      <Button onClick={() => show(result.ids, result.title)}>Lihat jalur di pohon</Button>
    </> : a && b ? <p>Kedua anggota belum terhubung.</p> : <p>Pilih dua anggota untuk menelusuri hubungan mereka.</p>}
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

export function Stats({ tree, levels }: { tree: Tree; levels: number }) {
  const birthdays = tree.people.filter(p => !p.deceased && p.birth.length === 10)
    .sort((a,b) => a.birth.slice(5).localeCompare(b.birth.slice(5)))
  return <>
    <p>{tree.people.length} anggota, {levels} generasi, {tree.people.filter(p => p.deceased).length} sudah wafat.</p>
    <h3>Kalender ulang tahun</h3>
    {!birthdays.length && <p>Isi tanggal lahir lengkap untuk menampilkan ulang tahun.</p>}
    {birthdays.map(p => <div key={p.id} className="row">
      <strong>{displayDate(p.birth, false)}</strong>{p.name}
    </div>)}
  </>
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
