import { useMemo, useState } from "react"
import { Controller, useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Choice, PersonSelect } from "./choice"
import { blank, isPair, treeSchema, type FamilyId, type Person, type Tree } from "../data/family-validation"
import { educationLevels, memberSchema, phoneFields, type MemberFields } from "../data/member-validation"
import { linkPerson, other, years, type LinkChoice } from "../services/graph"
import { likelyDuplicates, nameCandidates } from "../services/duplicates"
import { DuplicateCheck, Suggestions } from "./duplicate-check"
import { upload } from "../api/use-family"
import { croppedFile, type PhotoDraft } from "../services/photo-crop"
import PhotoField from "./photo-field"
import DateField from "./date-field"
import PhoneField from "./phone-field"
import { Checkbox } from "@/components/ui/checkbox"

type Props = {
  tree: Tree; id: FamilyId; editing?: Person; anchor?: string
  commit: (tree: Tree, summary: string, target: string) => Promise<void>
  saveOwn?: (person: Person, file?: File) => Promise<void>
  open?: (id: string) => void
}
export default function MemberForm({ tree, id, editing, anchor: initialAnchor, commit, saveOwn, open }: Props) {
  const [anchor, setAnchor] = useState(initialAnchor ?? "")
  const [second, setSecond] = useState("")
  const [choice, setChoice] = useState<LinkChoice>("child")
  const [kind, setKind] = useState<"birth" | "step" | "adopt">("birth")
  // undefined mempertahankan foto tersimpan, null melepasnya.
  const [draft, setDraft] = useState<PhotoDraft | null>()
  const [reading, setReading] = useState(false)
  const [existing, setExisting] = useState("")
  const [newId] = useState(() => crypto.randomUUID())
  const defaults = useMemo(() => ({
    ...(editing ?? { ...blank, id: newId }), ...phoneFields(editing?.phone ?? ""),
  }), [editing, newId])
  const schema = useMemo(() => memberSchema(editing?.phone), [editing?.phone])
  const { control, register, setError, setValue, handleSubmit, formState: { errors, isSubmitting } } =
    useForm<MemberFields, unknown, Person>({ defaultValues: defaults, resolver: zodResolver(schema), mode: "onTouched" })
  const [deceased, name, birth] = useWatch({ control, name: ["deceased", "name", "birth"] })
  const [review, setReview] = useState<ReturnType<typeof likelyDuplicates>>([])
  const duplicate = editing && name && tree.people.find(p => p.id !== editing.id && p.name.toLowerCase() === name.trim().toLowerCase())
  const candidates = useMemo(() => editing || existing ? [] : nameCandidates(tree, name), [tree, name, editing, existing])
  const pairs = tree.relations.filter(r => isPair(r) && (r.from === anchor || r.to === anchor)).map(r => other(r, anchor))
  const relatives = useMemo(() => tree.people.filter(p => p.id !== anchor), [tree.people, anchor])
  const linked = relatives.find(p => p.id === existing)
  function check(person: Person) {
    if (candidates.length) {
      const duplicates = likelyDuplicates(candidates, person, linkPerson(tree, person, anchor, choice, kind, second))
      if (duplicates.length) {
        setReview(duplicates)
        return
      }
    }
    return submit(person)
  }
  async function submit(person: Person) {
    if (reading) return
    try {
      const file = !linked && draft ? await croppedFile(draft) : undefined
      const profile = draft === null ? { ...person, photo: "" } : person
      if (saveOwn) {
        await saveOwn(profile, file)
        return
      }
      const member = linked ?? { ...profile, photo: file ? await upload(id, file) : profile.photo }
      const updated = linkPerson(tree, member, anchor, choice, kind, second)
      if (linked && updated.relations.length === tree.relations.length) {
        setError("root", { message: "Tidak ada hubungan baru yang bisa ditambahkan." })
        return
      }
      await commit(updated, `${editing ? "Edit" : linked ? "Hubungkan" : "Tambah"} ${member.name}`.slice(0, 120), member.id)
    } catch (error) {
      setError("root", { message: error instanceof Error ? error.message : "Gagal menyimpan anggota." })
    }
  }
  function input(key: Exclude<keyof Person, "position" | "deceased" | "gender" | "id">, title: string, placeholder = "") {
    return <Field data-invalid={!!errors[key]}>
      <FieldLabel htmlFor={key}>{title}</FieldLabel>
      <Input id={key} aria-invalid={!!errors[key]} {...register(key)} placeholder={placeholder} />
      <FieldError>{errors[key]?.message}</FieldError>
    </Field>
  }
  return <form className="edit" noValidate onSubmit={linked ? async e => { e.preventDefault(); await submit(linked) } : handleSubmit(check)}>
    <FieldGroup>
      {!editing && tree.people.length > 0 && <>
        <PersonSelect title="Hubungkan dengan" value={anchor} people={tree.people} empty="Tanpa hubungan dulu"
          onChange={v => { setAnchor(v); setSecond(""); setExisting("") }} />
        {anchor && <>
          <div className="cols">
            <Field><FieldLabel htmlFor="relation">Sebagai</FieldLabel>
              <Choice<LinkChoice> id="relation" title="Sebagai" value={choice}
                onChange={v => { setChoice(v); setSecond("") }} items={[
                  { value: "child", label: "Anak" }, { value: "parent", label: "Orang tua" },
                  { value: "partner", label: "Pasangan" }, { value: "former", label: "Mantan pasangan" },
                  { value: "sibling", label: "Saudara kandung" },
                ]} />
            </Field>
            {(choice === "child" || choice === "parent") && <Field>
              <FieldLabel htmlFor="kind">Hubungan</FieldLabel>
              <Choice<typeof kind> id="kind" title="Hubungan" value={kind} onChange={setKind} items={[
                { value: "birth", label: "Kandung" }, { value: "adopt", label: "Angkat" }, { value: "step", label: "Tiri" },
              ]} />
            </Field>}
          </div>
          {choice === "child" && pairs.length > 0 &&
            <PersonSelect title="Orang tua kedua" empty="Hanya satu orang tua" value={second}
              people={relatives.filter(p => pairs.includes(p.id))} onChange={setSecond} />}
          {!!relatives.length && <PersonSelect title="Anggota" value={existing} onChange={setExisting}
            empty="Buat profil baru" people={relatives} />}
        </>}
      </>}
      {!linked && <>
        {input("name", "Nama lengkap *", "Masukkan nama")}
        {duplicate && <p role="status">Nama sama dengan {duplicate.name} ({years(duplicate) || "tanpa tahun"}). Periksa sebelum menyimpan.</p>}
        {!editing && <Suggestions candidates={candidates} />}
        <div className="cols">
          {input("nickname", "Nama panggilan")}
          <Field><FieldLabel htmlFor="gender">Jenis kelamin</FieldLabel>
            <Controller control={control} name="gender" render={({ field }) =>
              <Choice id="gender" title="Jenis kelamin" {...field} items={[
                { value: "", label: "Belum diisi" }, { value: "M", label: "Laki-laki" }, { value: "F", label: "Perempuan" },
              ]} />} />
          </Field>
        </div>
        <PhotoField saved={defaults.photo} draft={draft} change={setDraft} disabled={reading || isSubmitting} setReading={setReading} />
        <div className="cols date-row">{input("birthplace", "Tempat lahir")}<DateField control={control} name="birth" /></div>
        {!saveOwn && <Field orientation="horizontal">
          <Controller control={control} name="deceased" render={({ field }) =>
            <Checkbox id="deceased" ref={field.ref} checked={field.value} onBlur={field.onBlur}
              onCheckedChange={checked => {
                field.onChange(checked)
                if (!checked) {
                  setValue("death", "", { shouldValidate: true })
                  setValue("burial", "")
                }
              }} />} />
          <FieldLabel htmlFor="deceased">Sudah wafat</FieldLabel>
        </Field>}
        {!saveOwn && deceased && <div className="cols date-row"><DateField control={control} name="death" earliest={birth} />{input("burial", "Lokasi makam")}</div>}
        {input("city", "Domisili")}
        <div className="cols">{input("work", "Pekerjaan")}
          <Field><FieldLabel htmlFor="education">Pendidikan</FieldLabel>
            <Controller control={control} name="education" render={({ field }) =>
              <Choice id="education" title="Pendidikan" {...field} items={[
                { value: "", label: "Belum diisi" },
                ...Array.from(new Set([...educationLevels, editing?.education])).flatMap(level =>
                  level ? [{ value: level, label: level }] : []),
              ]} />} />
          </Field>
        </div>
        <PhoneField control={control} />
        {input("email", tree.people.length ? "Email kontak" : "Email pemilik *")}
        <small>{saveOwn ? "Email ini terlihat oleh keluarga. Mengubahnya tidak mengubah email masuk Anda."
          : tree.people.length ? "Email ini terlihat oleh keluarga. Untuk memberi akses masuk, buka Opsi profil → Undangan & akses."
          : "Gunakan email pribadi Anda untuk masuk sebagai pemilik."}</small>
        {input("bio", "Cerita singkat")}
      </>}
      <FieldError>{errors.root?.message}</FieldError>
      <Button disabled={reading || isSubmitting} type="submit">{reading ? "Membaca foto…" : isSubmitting ? "Menyimpan..." : saveOwn ? "Simpan profil" : linked ? "Hubungkan anggota" : "Simpan anggota"}</Button>
    </FieldGroup>
    {!!review.length && <DuplicateCheck matches={review} cancel={() => setReview([])} open={open}
      blocked={({ person }) => {
        if (!anchor) return ""
        const next = linkPerson(tree, person, anchor, choice, kind, second)
        if (next.relations.length === tree.relations.length) return "Hubungan ini sudah tercatat."
        const parsed = treeSchema.safeParse(next)
        return parsed.success ? "" : parsed.error.issues[0].message
      }}
      reuse={key => {
        setReview([])
        if (anchor) setExisting(key)
        else open?.(key)
      }}
      create={() => { setReview([]); void handleSubmit(submit)() }} />}
  </form>
}
