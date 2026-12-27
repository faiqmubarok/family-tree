import { useState } from "react"
import { Link, Network, Pencil, Plus, Shield, Trash2, Unlink } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Portrait } from "./portrait"
import type { Person, Tree } from "../data/family-validation"
import { label, other, years } from "../services/graph"
import { displayDate } from "../services/dates"

export default function Profile({ tree, person: p, admin, edit, add, go, commit, locate, access }: {
  tree: Tree; person: Person; admin: boolean; edit?: () => void; add: () => void; access?: () => void
  locate?: () => void
  go: (id: string) => void; commit: (tree: Tree, summary: string) => Promise<void>
}) {
  const [confirm, setConfirm] = useState("")
  const relatives = tree.relations.filter(r => r.from === p.id || r.to === p.id)
  const details = [
    ["Nama panggilan", p.nickname], ["Jenis kelamin", p.gender === "M" ? "Laki-laki" : p.gender ? "Perempuan" : ""],
    ["Lahir", [p.birthplace, displayDate(p.birth)].filter(Boolean).join(", ")], ["Wafat", p.deceased && (displayDate(p.death) || "Ya")],
    ["Lokasi makam", p.burial], ["Domisili", p.city], ["Pekerjaan", p.work], ["Pendidikan", p.education],
    ["Nomor HP", p.phone], ["Email", p.email], ["Cerita singkat", p.bio],
  ]
  const remove = confirm === p.id
  return <div className="profile">
    <Portrait person={p} badge /><h2>{p.name}</h2><p>{years(p)}</p>
    <div className="row">
      {admin && <Button onClick={add}><Plus data-icon="inline-start" />Tambah kerabat</Button>}
      {edit && <Button variant={admin ? "outline" : "default"} onClick={edit}>
        <Pencil data-icon="inline-start" />{admin ? "Edit" : "Edit profil saya"}
      </Button>}
      <Button variant="outline" title="Salin tautan profil" aria-label="Salin tautan profil" onClick={async () => {
        try { await navigator.clipboard.writeText(`${location.origin}/?anggota=${p.id}`); toast.success("Tautan profil disalin") }
        catch { toast.error("Izinkan akses papan klip untuk menyalin tautan.") }
      }}><Link /></Button>
    </div>
    {access && <Button variant="ghost" onClick={access}><Shield />Undangan & akses</Button>}
    {locate && <Button variant="ghost" onClick={locate}><Network data-icon="inline-start" />Lihat di pohon</Button>}
    <Separator />
    <dl>{details.map(([title, value]) => value ? <div key={String(title)}><dt>{title}</dt><dd>{value}</dd></div> : null)}</dl>
    {relatives.length > 0 && <><Separator /><h3>Keluarga terdekat</h3>
      {relatives.map(r => {
        const relative = tree.people.find(item => item.id === other(r, p.id))!
        return <div className="relative-row" key={relative.id}>
          <button onClick={() => go(relative.id)}><Portrait person={relative} />
            <span>{relative.name}<small>{label(r, relative)}</small></span></button>
          {admin && <Button variant="ghost" size="icon" aria-label={`Lepas hubungan dengan ${relative.name}`} title="Lepas hubungan" onClick={() => setConfirm(relative.id)}><Unlink /></Button>}
        </div>
      })}</>}
    {admin && !confirm && <Button variant="ghost" onClick={() => setConfirm(p.id)}><Trash2 data-icon="inline-start" />Hapus anggota</Button>}
    {confirm && <div role="alert" className="confirm">
      <p>{remove ? `Hapus ${p.name} beserta semua hubungannya?` : `Lepas hubungan dengan ${tree.people.find(a => a.id === confirm)?.name}?`}</p>
      <div className="row"><Button variant="outline" onClick={() => setConfirm("")}>Batal</Button>
        <Button variant="destructive" onClick={() => commit({
          ...tree, people: tree.people.filter(a => !remove || a.id !== p.id),
          relations: tree.relations.filter(r => !relatives.includes(r) || !remove && other(r,p.id) !== confirm),
        }, remove ? "Hapus anggota" : "Lepas hubungan")}>{remove ? "Hapus" : "Lepas"}</Button></div>
    </div>}
  </div>
}
