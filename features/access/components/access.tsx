import { useState } from "react"
import { Copy, Link, MessageCircle, Mail, ChevronRight } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Choice, PersonSelect } from "@/features/family/components/choice"
import { Portrait } from "@/features/family/components/portrait"
import type { Person } from "@/features/family/data/family-validation"
import { useAccess } from "@/features/family/api/use-family"
import { emailSchema, roleLabels, type AccessAction, type AccessEntry, type Account } from "../data/access-validation"

const tabs = ["Undangan", "Anggota", "Admin"]

export default function Access({ account, people, initial }: { account: Account; people: Person[]; initial?: string }) {
  const { query, mutation } = useAccess()
  const [id, setId] = useState(initial ?? "")
  const [link, setLink] = useState<{ personId: string; url: string }>()
  const [confirm, setConfirm] = useState<AccessAction>()
  const [verified, setVerified] = useState(false)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")
  const person = people.find(p => p.id === id)
  const entries = new Map(query.data?.map(m => [m.personId, m]))
  const member = entries.get(id)
  const url = link?.personId === id && member && !member.email ? link.url : ""
  const recovery = member?.active && (confirm?.action === "invite" || confirm?.action === "link")
  const owner = account.role === "OWNER"
  const editable = id !== account.personId && (!member || member.role === "VIEWER")

  function select(next: string) {
    setId(next); setConfirm(undefined); setLink(undefined); setError("")
  }
  function apply(action: AccessAction) {
    setError("")
    setConfirm(undefined)
    mutation.mutate(action, { onSuccess: result => {
      if (action.action === "transfer") { window.location.reload(); return }
      setLink(result.url ? { personId: action.personId, url: result.url } : undefined)
      if (result.delivered === false) toast.info("Akses tersimpan. Email belum terkirim, coba lagi nanti.")
      else toast.success(result.url ? "Tautan pribadi siap dibagikan" : result.delivered ? "Undangan terkirim" : "Akses diperbarui")
    } })
  }
  function request(action: AccessAction) {
    setVerified(false)
    if (member && (member.active || action.action !== "invite" || action.email !== member.email)) setConfirm(action)
    else apply(action)
  }
  function status(entry?: AccessEntry) {
    if (!entry) return "Belum diundang"
    if (entry.active) return roleLabels[entry.role]
    if (entry.expiresAt && Date.parse(entry.expiresAt) < query.dataUpdatedAt) return "Undangan kedaluwarsa"
    return entry.email ? "Menunggu verifikasi" : "Tautan aktif"
  }
  if (query.isLoading) return <p>Memuat akses...</p>
  if (query.isError) return <p role="alert">{query.error.message}</p>
  const eligible = people.filter(p => !p.deceased)
  if (!eligible.length) return <p>Tambahkan anggota keluarga sebelum membuat undangan.</p>
  return <div className="access">
    {account.local && <small>Mode lokal. Pengiriman email dan tautan untuk perangkat lain memerlukan Supabase dan alamat web aktif.</small>}
    {!person ? <>
      <Input type="search" aria-label="Cari akses" value={search} onChange={e => setSearch(e.target.value)} placeholder="Cari nama atau email" />
      <Tabs defaultValue={tabs[0]}>
        <TabsList>{tabs.map(tab => <TabsTrigger key={tab} value={tab}>{tab}</TabsTrigger>)}</TabsList>
        {tabs.map((tab, i) => {
          const rows = eligible.filter(p => {
            const entry = entries.get(p.id)
            const group = !entry?.active ? 0 : entry.role === "VIEWER" ? 1 : 2
            return group === i && `${p.name} ${entry?.email ?? ""}`.toLowerCase().includes(search.trim().toLowerCase())
          })
          return <TabsContent key={tab} value={tab}>
            {!rows.length && <p>Belum ada hasil di bagian ini.</p>}
            {rows.map(p => <button className="access-row" key={p.id} onClick={() => select(p.id)}>
              <Portrait person={p} /><span>{p.name}<small>{status(entries.get(p.id))}</small></span><ChevronRight />
            </button>)}
          </TabsContent>
        })}
      </Tabs>
    </> : <>
      <fieldset disabled={mutation.isPending} className="access">
        <PersonSelect title="Akses untuk" empty="Semua anggota" people={eligible} value={id} onChange={select} />
        <div className="row"><Portrait person={person} /><div><strong>{status(member)}</strong><small>{member?.email}</small></div></div>
        {mutation.isPending && <p role="status">Memperbarui akses...</p>}
        {confirm ? <div className="confirm">
          <p>{confirm.action === "transfer" ? `Alihkan kepemilikan ke ${person.name}? Anda akan menjadi admin.`
            : confirm.action === "role" ? `Jadikan ${person.name} ${roleLabels[confirm.role]}?`
            : `${member?.active ? `Akses dan sesi lama ${person.name} akan dicabut.` : "Undangan sebelumnya tidak akan berlaku lagi."} ${confirm.action === "invite" ? `Kirim undangan ke ${confirm.email}?` : confirm.action === "link" ? "Buat tautan baru?" : "Lanjutkan?"}`}</p>
          {recovery && <Field orientation="horizontal" className="mt-3">
            <Checkbox id="identity" checked={verified} onCheckedChange={setVerified} />
            <FieldLabel htmlFor="identity">Saya sudah memastikan identitas {person.name} secara langsung atau lewat telepon.</FieldLabel>
          </Field>}
          <div className="row"><Button variant="outline" onClick={() => setConfirm(undefined)}>Batal</Button>
            <Button disabled={recovery && !verified} onClick={() => apply(
              recovery && (confirm.action === "invite" || confirm.action === "link")
                ? { ...confirm, identityVerified: true } : confirm
            )}>Konfirmasi</Button></div>
        </div> : <>
          {owner && member?.active && member.role !== "OWNER" ? <Field>
            <FieldLabel htmlFor="role">Peran</FieldLabel>
            <Choice<"ADMIN" | "VIEWER"> id="role" title="Peran" value={member?.role === "ADMIN" ? "ADMIN" : "VIEWER"}
              items={[{ value: "VIEWER", label: "Anggota" }, { value: "ADMIN", label: "Admin" }]}
              onChange={role => request({ action: "role", personId: id, role })} />
          </Field> : null}
          {owner && member?.role === "ADMIN" && !account.local &&
            <Button variant="outline" onClick={() => request({ action: "transfer", personId: id })}>Alihkan kepemilikan</Button>}
          {editable && <>
            <div className="access">
              <strong>Undang lewat WhatsApp</strong>
              <small>Penerima memilih email sendiri, lalu membuka tautan aktivasi di emailnya.</small>
              {!url ? <Button variant="outline" onClick={() => request({ action: "link", personId: id })}><Link data-icon="inline-start" />Buat tautan pribadi</Button>
                : <>
                  <small>Tautan sekali pakai untuk {person.name}. Berlaku 48 jam.</small>
                  <Input aria-label="Tautan pribadi" value={url} readOnly onFocus={e => e.target.select()} />
                  <Button variant="outline" onClick={async () => {
                    try { await navigator.clipboard.writeText(url); toast.success("Tautan disalin") }
                    catch { toast.error("Pilih dan salin tautan secara manual.") }
                  }}><Copy data-icon="inline-start" />Salin tautan</Button>
                  <Button nativeButton={false} render={<a target="_blank" rel="noopener noreferrer"
                    href={`https://wa.me/${person.phone.startsWith("+") ? person.phone.slice(1) : ""}?text=${encodeURIComponent(`Halo ${person.name}, ini undangan pribadi untuk bergabung dengan silsilah keluarga. Buka tautan ini dalam 48 jam, isi email pribadi, lalu cek email untuk mengaktifkan akun:\n${url}`)}`} />}>
                    <MessageCircle data-icon="inline-start" />Bagikan via WhatsApp
                  </Button>
                </>}
            </div>
            <form key={id} className="access" noValidate onSubmit={e => {
              e.preventDefault()
              const parsed = emailSchema.safeParse(new FormData(e.currentTarget).get("email"))
              if (!parsed.success) { setError(parsed.error.issues[0].message); return }
              request({ action: "invite", personId: id, email: parsed.data })
            }}>
              <strong>Atau undang lewat email</strong>
              <Field data-invalid={!!error}><FieldLabel htmlFor="invite-email">{member?.active ? "Email pengganti" : "Email undangan"}</FieldLabel>
                <Input id="invite-email" type="email" name="email" aria-invalid={!!error}
                  defaultValue={member?.active ? "" : member?.email ?? person.email} placeholder="nama@email.com" />
                <FieldError>{error}</FieldError>
              </Field>
              <Button type="submit"><Mail data-icon="inline-start" />{member?.active ? "Pulihkan akses" : "Kirim undangan"}</Button>
            </form>
            {member && <Button variant="ghost" onClick={() => request({ action: "remove", personId: id })}>Cabut akses</Button>}
          </>}
          <Button variant="ghost" onClick={() => select("")}>Kembali ke daftar akses</Button>
        </>}
      </fieldset>
    </>}
  </div>
}
