import { useContext, useMemo, useState } from "react"
import { LanguageContext } from "./salutations"
import { CalendarDays, ChevronDown, ChevronRight, Copy, MessageCircle } from "lucide-react"
import { toast } from "sonner"
import { Button, buttonVariants } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import type { Person, Tree } from "../data/family-validation"
import { birthdays, greeting, whatsappLink } from "../services/contact"
import { displayDate } from "../services/dates"
import { completeness } from "../services/directory"
import { explainConnection } from "../services/graph"
import { Portrait } from "./portrait"

function Greeting({ person, salutation }: { person: Person; salutation?: string }) {
  const message = greeting(salutation)
  const href = whatsappLink(person, message)
  const [manual, setManual] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(message)
      toast.success("Ucapan disalin")
    } catch { setManual(true) }
  }
  if (manual) return <p className="manual-greeting">Salin teks ini secara manual:<br />{message}</p>
  return href ? <a data-slot="button" className={buttonVariants({ variant: "outline" })}
    href={href} target="_blank" rel="noopener noreferrer" aria-label={`Kirim ucapan untuk ${person.name} via WhatsApp`}>
    <MessageCircle data-icon="inline-start" />Kirim ucapan
  </a> : <Button variant="outline" onClick={copy} aria-label={`Salin ucapan untuk ${person.name}`}>
    <Copy data-icon="inline-start" />Salin ucapan
  </Button>
}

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

export default function Stats({ tree, levels, mine, events, open, filter }: {
  tree: Tree; levels: number; mine?: Person; events: ReturnType<typeof birthdays>
  open: (id: string) => void; filter?: (key: string) => void
}) {
  const { calendar, upcoming, count } = events
  const language = useContext(LanguageContext)
  const [expanded, setExpanded] = useState(false)
  const entries = useMemo(() => upcoming.map(item => {
    const self = mine?.id === item.person.id
    const kin = mine && !self ? explainConnection(tree, mine.id, item.person.id) : null
    return { ...item, self, salutation: kin?.options?.[language][0], relation: self ? "Anda" : kin ? `${kin.title} Anda` : "" }
  }), [upcoming, mine, tree, language])
  return <Tabs defaultValue="birthdays">
    <TabsList aria-label="Informasi keluarga">
      <TabsTrigger value="birthdays">Ulang tahun</TabsTrigger>
      <TabsTrigger value="stats">Statistik</TabsTrigger>
    </TabsList>
    <TabsContent value="birthdays" className="birthdays">
      {!!entries.length && <h3>{count ? "Hari ini" : "7 hari ke depan"}</h3>}
      {!calendar.length ? <p>Isi tanggal lahir lengkap untuk menampilkan ulang tahun.</p>
        : !entries.length && <p>Tidak ada ulang tahun hari ini atau dalam 7 hari ke depan.</p>}
      {entries.map(({ person, age, days, self, relation, salutation }, i) => <div key={person.id}>
        {count > 0 && i === count && <h3>7 hari ke depan</h3>}
        <div className="birthday-row">
          <button onClick={() => open(person.id)}>
            <Portrait person={person} />
            <span><strong>{person.name}</strong>
              <small>{[relation, `${days ? "Akan berusia " : ""}${age} tahun`].filter(Boolean).join(" · ")}</small>
            </span>
          </button>
          {days ? <span>{days === 1 ? "Besok" : `${days} hari lagi`}<small>{displayDate(person.birth, false)}</small></span>
            : !self && <Greeting person={person} salutation={salutation} />}
        </div>
      </div>)}
      {!!calendar.length && <>
        <Button variant="ghost" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          <CalendarDays data-icon="inline-start" />Kalender ulang tahun
          {expanded ? <ChevronDown data-icon="inline-end" /> : <ChevronRight data-icon="inline-end" />}
        </Button>
        {expanded && <div className="birthday-calendar">
          {calendar.map(p => <button key={p.id} onClick={() => open(p.id)}>
            <strong>{displayDate(p.birth, false)}</strong>{p.name}
          </button>)}
        </div>}
      </>}
    </TabsContent>
    <TabsContent value="stats">
      <dl className="family-totals">
        <div><dt>Anggota keluarga</dt><dd>{tree.people.length}</dd></div>
        <div><dt>Generasi</dt><dd>{levels}</dd></div>
        <div><dt>Sudah wafat</dt><dd>{tree.people.filter(p => p.deceased).length}</dd></div>
      </dl>
      {filter && !!tree.people.length && <Completeness tree={tree} filter={filter} />}
    </TabsContent>
  </Tabs>
}
