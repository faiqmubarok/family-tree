import { useMemo } from "react"
import { ChevronRight } from "lucide-react"
import type { Tree } from "../data/family-validation"
import { completeness } from "../services/directory"

function Completeness({ tree, filter }: { tree: Tree; filter: (key: string) => void }) {
  const categories = useMemo(() => completeness(tree), [tree])
  return <section className="completeness">
    <h3>Kelengkapan data</h3>
    {categories.map(({ value, title, total, filled, missing }) => {
      if (!total) return null
      const percent = missing.size ? Math.min(99, Math.round(filled * 100 / total)) : 100
      return <button key={value} disabled={!missing.size} onClick={() => filter(value)}>
        <span><strong>{title}</strong>{percent}%</span>
        <progress aria-label={title} value={filled} max={total} />
        <span><small>{filled} dari {total} anggota</small>
          {!!missing.size && <span>{missing.size} {value === "relations" ? "belum terhubung" : "belum lengkap"}<ChevronRight /></span>}
        </span>
      </button>
    })}
  </section>
}

export default function Stats({ tree, levels, filter }: {
  tree: Tree; levels: number; filter?: (key: string) => void
}) {
  return <div>
    <dl className="family-totals">
      <div><dt>Anggota keluarga</dt><dd>{tree.people.length}</dd></div>
      <div><dt>Generasi</dt><dd>{levels}</dd></div>
      <div><dt>Sudah wafat</dt><dd>{tree.people.filter(p => p.deceased).length}</dd></div>
    </dl>
    {filter && !!tree.people.length && <Completeness tree={tree} filter={filter} />}
  </div>
}
