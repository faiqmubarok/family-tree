import Image from "next/image"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { FieldSet, FieldLegend } from "@/components/ui/field"
import type { Changes, Conflict } from "../data/operation-validation"

const labels: Record<keyof Changes, string> = {
  name: "Nama lengkap", nickname: "Nama panggilan", gender: "Jenis kelamin", birth: "Tanggal lahir",
  birthplace: "Tempat lahir", city: "Domisili", work: "Pekerjaan", education: "Pendidikan",
  phone: "Nomor HP", email: "Email", bio: "Cerita singkat", photo: "Foto profil",
  deceased: "Sudah wafat", death: "Tanggal wafat", burial: "Lokasi makam",
  birthOrder: "Urutan lahir", lineage: "Bin/binti", fatherName: "Nama ayah",
}
function value(field: keyof Changes, data: string | boolean) {
  if (typeof data === "boolean") return data ? "Ya" : "Tidak"
  if (field === "lineage") return data === "auto" ? "Otomatis" : data === "none" ? "Tanpa bin/binti" : "Manual"
  if (!data) return field === "birthOrder" ? "Otomatis" : "Kosong"
  if (field === "gender") return data === "M" ? "Laki-laki" : "Perempuan"
  if (field === "photo") return <Image unoptimized alt="Foto profil" width={72} height={72}
    className="rounded-lg" src={`/api/photo?id=${data}`} />
  return data
}

export function ConflictDialog({ conflicts, changes, cancel, save }: {
  conflicts: Conflict[]; changes: Changes; cancel: () => void; save: (next: Changes) => void
}) {
  const [choices, setChoices] = useState<Record<string, string>>({})
  function submit() {
    const next = { ...changes }
    for (const { field, current, after } of conflicts) {
      if (choices[field] === "after") next[field] = { before: current, after }
      else delete next[field]
    }
    save(next)
  }
  return <Dialog open onOpenChange={open => { if (!open) cancel() }}>
    <DialogContent className="popup">
      <DialogTitle>Data anggota telah diperbarui</DialogTitle>
      <p>Pilih data yang ingin disimpan untuk setiap kolom yang berubah.</p>
      {conflicts.map(item => <FieldSet key={item.field} className="min-w-0 gap-2 wrap-anywhere">
        <FieldLegend>{labels[item.field]}</FieldLegend>
        <small>Sebelumnya: {value(item.field, item.before)}</small>
        {(["current", "after"] as const).map(key =>
          <label key={key} className="flex cursor-pointer items-center gap-3 rounded-lg border p-3 has-checked:border-primary has-checked:bg-accent">
            <input type="radio" name={`conflict-${item.field}`} className="accent-primary"
              checked={choices[item.field] === key} onChange={() => setChoices({ ...choices, [item.field]: key })} />
            <span><strong className="block">{key === "current" ? "Data terbaru" : "Perubahan Anda"}</strong>
              {value(item.field, item[key])}</span>
          </label>)}
      </FieldSet>)}
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" onClick={cancel}>Batal</Button>
        <Button type="button" disabled={conflicts.some(c => !choices[c.field])} onClick={submit}>Simpan pilihan</Button>
      </div>
    </DialogContent>
  </Dialog>
}
