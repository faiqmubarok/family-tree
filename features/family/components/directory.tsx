import { memo } from "react"
import { ChevronRight } from "lucide-react"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { Person } from "../data/family-validation"
import { years } from "../services/graph"
import { Portrait } from "./portrait"

const collator = new Intl.Collator("id", { sensitivity: "base", numeric: true })

export default memo(function Directory({ people, open }: {
  people: Person[]; open: (id: string) => void
}) {
  const sorted = [...people].sort((a, b) => collator.compare(a.name, b.name))
  return <section className="directory" aria-labelledby="member-count">
    <h1 id="member-count">{people.length} anggota keluarga</h1>
    <Table aria-label="Daftar anggota keluarga">
      <TableHeader>
        <TableRow>
          <TableHead scope="col">Nama</TableHead>
          <TableHead scope="col">Tahun lahir</TableHead>
          <TableHead scope="col">Domisili</TableHead>
          <TableHead scope="col">Pekerjaan</TableHead>
          <TableHead scope="col"><span className="sr-only">Profil</span></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>{sorted.map(p =>
        <TableRow key={p.id}>
          <TableCell>
            <button type="button" onClick={() => open(p.id)}>
              <Portrait person={p} />
              <span>{p.name}<small>{[years(p), p.city].filter(Boolean).join(" · ")}</small></span>
            </button>
          </TableCell>
          <TableCell>{p.birth.slice(0, 4) || "-"}</TableCell>
          <TableCell>{p.city || "-"}</TableCell>
          <TableCell>{p.work || "-"}</TableCell>
          <TableCell><ChevronRight aria-hidden /></TableCell>
        </TableRow>)}
      </TableBody>
    </Table>
  </section>
})
