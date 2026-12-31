import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import type { Candidate, likelyDuplicates } from "../services/duplicates"
import { displayDate } from "../services/dates"
import { Portrait } from "./portrait"
import { ProfilePhoto } from "./photo-viewer"
import { ProfileDetails } from "./profile"

function CandidateProfile({ candidate }: { candidate: Candidate }) {
  const [preview, setPreview] = useState(false)
  const { person, parents } = candidate
  const info = [displayDate(person.birth), person.city, person.deceased && "Sudah wafat"].filter(Boolean).join(" · ")
  return <>
    <div className="candidate">
      <Portrait person={person} />
      <div><strong>{person.name}</strong>
        {info && <small>{info}</small>}
        {!!parents.length && <small>Anak dari {parents.map(p => p.name).join(" & ")}</small>}
        <Button type="button" variant="link" onClick={() => setPreview(true)}>Lihat profil</Button>
      </div>
    </div>
    <Dialog open={preview} onOpenChange={setPreview}>
      {preview && <DialogContent className="popup profile">
        <DialogTitle>Profil anggota</DialogTitle>
        <div className="profile-identity"><ProfilePhoto person={person} /><h2>{person.name}</h2></div>
        <ProfileDetails person={person} />
        <Button type="button" variant="outline" onClick={() => setPreview(false)}>Kembali</Button>
      </DialogContent>}
    </Dialog>
  </>
}

export function Suggestions({ candidates }: { candidates: Candidate[] }) {
  const [more, setMore] = useState(false)
  if (!candidates.length) return null
  return <div className="suggestions">
    <p role="status">{candidates.length} anggota dengan nama {candidates[0].exact ? "sama atau mirip" : "mirip"}</p>
    {(more ? candidates : candidates.slice(0, 2)).map(item => <CandidateProfile key={item.person.id} candidate={item} />)}
    {candidates.length > 2 && <Button type="button" variant="ghost" onClick={() => setMore(!more)}>
      {more ? "Tampilkan lebih sedikit" : `Lihat ${candidates.length - 2} lainnya`}
    </Button>}
  </div>
}

export function DuplicateCheck({ matches, cancel, create, reuse, blocked, open }: {
  matches: ReturnType<typeof likelyDuplicates>; cancel: () => void; create: () => void
  reuse: (id: string) => void; blocked: (candidate: Candidate) => string
  open?: (id: string) => void
}) {
  return <Dialog open onOpenChange={v => { if (!v) cancel() }}>
    <DialogContent className="popup duplicate-check">
      <DialogTitle>Anggota sudah terdaftar?</DialogTitle>
      <p>Periksa profil berikut. Jika orangnya berbeda, Anda bisa tetap membuat profil baru.</p>
      {matches.map(item => {
        const reason = blocked(item)
        return <section key={item.person.id}>
          <CandidateProfile candidate={item} />
          <p>{item.reasons.join(", ")}.</p>
          {reason ? <>
            <small>{reason}</small>
            <Button type="button" onClick={() => open?.(item.person.id)}>Buka profil tersimpan</Button>
          </> : <Button type="button" onClick={() => reuse(item.person.id)}>
            Gunakan anggota yang sudah ada
          </Button>}
        </section>
      })}
      <Button type="button" variant="outline" onClick={create}>Tetap tambah sebagai anggota baru</Button>
    </DialogContent>
  </Dialog>
}
