import { memo, useMemo, useState } from "react"
import { ChevronRight, ListFilter, Pencil, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { Tree } from "../data/family-validation"
import type { Plan } from "../services/layout"
import type { BranchIndex } from "../services/branches"
import { directoryIndex, emptyFilters, sortOptions, type Filters } from "../services/directory"
import { years } from "../services/graph"
import { Choice, Lookup } from "./choice"
import { Portrait } from "./portrait"

const fields: { key: keyof Filters; title: string }[] = [
  { key: "gender", title: "Jenis kelamin" }, { key: "status", title: "Status" },
  { key: "generation", title: "Generasi" }, { key: "age", title: "Usia" },
  { key: "city", title: "Domisili" }, { key: "branch", title: "Cabang keluarga" },
  { key: "missing", title: "Data belum lengkap" },
]

export default memo(function Directory({ tree, plan, branches, today, open, edit, missing }: {
  tree: Tree; plan: Plan; branches: BranchIndex; today: string; missing: string
  open: (id: string) => void; edit?: (id: string) => void
}) {
  const [filters, setFilters] = useState({ ...emptyFilters, missing })
  const [draft, setDraft] = useState<Filters>()
  const [sort, setSort] = useState("az")
  const [term, setTerm] = useState("")
  const admin = !!edit
  const index = useMemo(() => directoryIndex(tree, plan, branches, today, admin), [tree, plan, branches, today, admin])
  const selected = fields.filter(({ key }) => filters[key])
  const rows = useMemo(() => index.select(filters, term, sort), [index, filters, term, sort])
  const showAge = !!filters.age || sort === "young" || sort === "old"
  const total = tree.people.length
  function clear() { setTerm(""); setFilters(emptyFilters) }
  return <section className="directory" aria-labelledby="member-count">
    <div className="directory-tools">
      <h1 id="member-count" aria-live="polite">{rows.length === total ? `${total} anggota keluarga` : `${rows.length} dari ${total} anggota`}</h1>
      <Input type="search" aria-label="Cari dalam daftar" placeholder="Cari dalam daftar..." value={term} onChange={e => setTerm(e.target.value)} />
      <Button variant="outline" onClick={() => setDraft(filters)}>
        <ListFilter data-icon="inline-start" />Filter{selected.length ? ` (${selected.length})` : ""}
      </Button>
      <Choice title="Urutkan daftar" value={sort} items={sortOptions} onChange={setSort} />
    </div>
    {!!selected.length && <div className="directory-filters">
      {selected.map(({ key }) => {
        const label = index.options[key].find(item => item.value === filters[key])?.label ?? filters[key]
        return <Button key={key} className="active-filter" variant="secondary" aria-label={`Hapus filter ${label}`}
          onClick={() => setFilters({ ...filters, [key]: "" })}><span className="truncate">{label}</span><X data-icon="inline-end" /></Button>
      })}
      {selected.length > 1 && <Button variant="link" onClick={() => setFilters(emptyFilters)}>Hapus filter</Button>}
    </div>}
    <Dialog open={!!draft} onOpenChange={v => { if (!v) setDraft(undefined) }}>
      {draft && <DialogContent className="drawer directory-panel">
        <DialogTitle>Filter daftar</DialogTitle>
        <FieldGroup className="directory-fields">
          {fields.map(({ key, title }) => {
            if (!index.options[key].length) return null
            const props = {
              title, id: `filter-${key}`, value: draft[key],
              items: [{ value: "", label: "Semua" }, ...index.options[key]],
              onChange: (value: string) => setDraft({ ...draft, [key]: value }),
            }
            return <Field key={key} className={["city", "branch", "missing"].includes(key) ? "wide-field" : undefined}>
              <FieldLabel htmlFor={props.id}>{title}</FieldLabel>
              {key === "branch" || key === "city"
                ? <Lookup {...props} placeholder={`Cari ${title.toLowerCase()}`} /> : <Choice {...props} />}
            </Field>
          })}
          {draft.age && <small>Usia dihitung hingga hari ini atau saat wafat. Jika hanya ada tahun, usia berupa perkiraan.</small>}
        </FieldGroup>
        <div className="row">
          <Button variant="outline" onClick={() => setDraft(emptyFilters)}>Atur ulang</Button>
          <Button onClick={() => { setFilters(draft); setDraft(undefined) }}>Terapkan filter</Button>
        </div>
      </DialogContent>}
    </Dialog>
    {!rows.length ? <div className="directory-empty">
      <p>Tidak ada anggota yang cocok. Coba nama lain atau kurangi filter.</p>
      <Button variant="outline" onClick={clear}>Tampilkan semua anggota</Button>
    </div> : <Table aria-label="Daftar anggota keluarga">
      <TableHeader>
        <TableRow>
          <TableHead scope="col">Nama</TableHead>
          <TableHead scope="col">{showAge ? "Usia" : "Tahun lahir"}</TableHead>
          <TableHead scope="col">Domisili</TableHead>
          <TableHead scope="col">Pekerjaan</TableHead>
          <TableHead scope="col"><span className="sr-only">Profil</span></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>{rows.map(({ person: p, age }) => {
        const ageText = age === null ? "" : `${p.birth.length === 4 || p.death.length === 4 ? "±" : ""}${age} tahun${p.deceased ? " saat wafat" : ""}`
        return <TableRow key={p.id}>
          <TableCell>
            <button type="button" className="directory-person" onClick={() => open(p.id)}>
              <Portrait person={p} />
              <span>{p.name}<small>{[showAge ? ageText : years(p), p.city].filter(Boolean).join(" · ")}</small></span>
            </button>
          </TableCell>
          <TableCell>{(showAge ? ageText : p.birth.slice(0, 4)) || "-"}</TableCell>
          <TableCell>{p.city || "-"}</TableCell>
          <TableCell>{p.work || "-"}</TableCell>
          <TableCell>{edit ? <Button variant="ghost" size="icon" aria-label={`Edit ${p.name}`} onClick={() => edit(p.id)}>
            <Pencil /></Button> : <ChevronRight aria-hidden />}</TableCell>
        </TableRow>
      })}
      </TableBody>
    </Table>}
  </section>
})
