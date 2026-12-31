import { useMemo, useRef, useState } from "react"
import { Controller, useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Choice, PersonSelect } from "./choice"
import { blank, isPair, treeSchema, type FamilyId, type Person, type Tree } from "../data/family-validation"
import { educationLevels, memberSchema, phoneFields, type MemberFields } from "../data/member-validation"
import { linkPerson, other, type LinkChoice } from "../services/graph"
import { ageLabel } from "../services/dates"
import { birthRanks, memorialName } from "../services/lineage"
import { likelyDuplicates, nameCandidates } from "../services/duplicates"
import { DuplicateCheck, Suggestions } from "./duplicate-check"
import { upload } from "../api/use-family"
import { ApiError, request } from "../api/request"
import { diffPerson, type Changes, type Conflict, type FamilyOperation } from "../data/operation-validation"
import { ConflictDialog } from "./conflict-dialog"
import { croppedFile, type PhotoDraft } from "../services/photo-crop"
import PhotoField from "./photo-field"
import DateField from "./date-field"
import PhoneField from "./phone-field"
import { Checkbox } from "@/components/ui/checkbox"

type Props = {
  tree: Tree; id: FamilyId; editing?: Person; anchor?: string
  commit: (operation: FamilyOperation, target: string, receipt?: string) => Promise<void>
  saveOwn?: boolean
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
  const [deceased, name, birth, gender, birthOrder = "", lineage = "auto", fatherName = ""] =
    useWatch({ control, name: ["deceased", "name", "birth", "gender", "birthOrder", "lineage", "fatherName"] })
  const proposed = useMemo(() => linkPerson(tree, { ...defaults, birth, birthOrder }, anchor, choice, kind, second),
    [defaults, tree, anchor, choice, kind, second, birth, birthOrder])
  const rank = useMemo(() => birthRanks(proposed).get(defaults.id), [proposed, defaults.id])
  const preview = memorialName(proposed, { ...defaults, name, gender, deceased, lineage, fatherName })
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
  const uploaded = useRef<{ draft: PhotoDraft; id: string; receipt?: string } | null>(null)
  const submitting = useRef(false)
  const [conflict, setConflict] = useState<{ conflicts: Conflict[]; changes: Changes }>()
  async function submit(person: Person, reviewed?: string[], resolved?: Changes) {
    if (reading || submitting.current) return
    submitting.current = true
    let changes: Changes = {}
    try {
      const link = { anchorId: anchor, choice, kind, secondParentId: second }
      if (existing) {
        if (!linked) throw new Error("Anggota sudah dihapus. Pilih kerabat lain.")
        await commit({ type: "link-person", personId: existing, ...link }, existing)
        return
      }
      if (draft && uploaded.current?.draft !== draft) {
        const avatar = await croppedFile(draft)
        if (saveOwn) {
          const body = new FormData()
          body.set("file", draft.original)
          if (avatar) body.set("avatar", avatar)
          uploaded.current = { draft, ...await request<{ id: string; receipt: string }>("profile", body) }
        } else uploaded.current = { draft, id: await upload(id, draft.original, avatar) }
      }
      const member = { ...person, photo: draft ? uploaded.current?.id ?? person.photo : draft === null ? "" : person.photo }
      if (editing) {
        changes = resolved ?? diffPerson(editing, member)
        if (!resolved && changes.phone && schema.parse(defaults).phone === member.phone) delete changes.phone
        await commit({ type: "update-person", personId: editing.id, changes }, editing.id,
          draft ? uploaded.current?.receipt : undefined)
      } else await commit({ type: "add-person", person: member, ...link, reviewed }, member.id)
    } catch (error) {
      if (error instanceof ApiError) {
        const { conflicts, candidates, code } = error.details
        if (code === "PERSON_DELETED") return setError("root", {
          message: editing ? "Anggota sudah dihapus. Salin isi draf sebelum menutup formulir."
            : "Kerabat yang dipilih sudah dihapus. Pilih kembali kerabat untuk melanjutkan.",
        })
        if (conflicts?.length) return setConflict({ conflicts, changes })
        if (candidates?.length) return setReview(candidates)
      }
      setError("root", { message: error instanceof Error ? error.message : "Gagal menyimpan anggota." })
    } finally { submitting.current = false }
  }
  function input(key: Exclude<keyof MemberFields, "position" | "deceased" | "gender" | "id">, title: string, placeholder = "") {
    return <Field data-invalid={!!errors[key]}>
      <FieldLabel htmlFor={key}>{title}</FieldLabel>
      <Input id={key} aria-invalid={!!errors[key]} {...register(key)} placeholder={placeholder} />
      <FieldError>{errors[key]?.message}</FieldError>
    </Field>
  }
  return <form className="edit" noValidate onSubmit={linked ? async e => { e.preventDefault(); await submit(linked) } : e => handleSubmit(check)(e)}>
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
        {duplicate && <p role="status">Nama sama dengan {duplicate.name} ({ageLabel(duplicate) || "usia belum diketahui"}). Periksa sebelum menyimpan.</p>}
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
        <Field data-invalid={!!errors.birth}>
          <FieldLabel htmlFor="birth">Tahun lahir</FieldLabel>
          <Input id="birth" inputMode="numeric" maxLength={4} placeholder="Contoh: 1998"
            {...register("birth")} aria-invalid={!!errors.birth} aria-describedby="birth-tip birth-error" />
          <small id="birth-tip">Keluarga melihat perkiraan usia. Kosongkan jika tahunnya belum diketahui.</small>
          <FieldError id="birth-error">{errors.birth?.message}</FieldError>
        </Field>
        {!saveOwn && <Field data-invalid={!!errors.birthOrder}>
          <FieldLabel htmlFor="birthOrder">Urutan lahir</FieldLabel>
          <Input id="birthOrder" inputMode="numeric" maxLength={3} {...register("birthOrder")}
            aria-invalid={!!errors.birthOrder} aria-describedby="rank-tip"
            placeholder={rank?.order ? `Otomatis · Anak ke-${rank.order}` : "Otomatis bila data cukup"} />
          <small id="rank-tip">Kosongkan untuk menghitung dari anak kandung yang tercatat dari pasangan yang sama, atau isi nomor urutan.</small>
          {rank?.warning && <p role="status">{rank.warning}</p>}
          <FieldError>{errors.birthOrder?.message}</FieldError>
        </Field>}
        {!saveOwn && <Field orientation="horizontal">
          <Controller control={control} name="deceased" render={({ field }) =>
            <Checkbox id="deceased" ref={field.ref} checked={field.value} onBlur={field.onBlur}
              onCheckedChange={checked => {
                field.onChange(checked)
                if (!checked) {
                  setValue("death", "", { shouldValidate: true })
                  setValue("burial", "")
                  setValue("lineage", "auto")
                  setValue("fatherName", "", { shouldValidate: true })
                }
              }} />} />
          <FieldLabel htmlFor="deceased">Sudah wafat</FieldLabel>
        </Field>}
        {!saveOwn && deceased && <>
          <div className="cols date-row"><DateField control={control} earliest={birth} />{input("burial", "Lokasi makam")}</div>
          <Field>
            <FieldLabel htmlFor="lineage">Bin/binti</FieldLabel>
            <Choice<Person["lineage"]> id="lineage" title="Bin/binti" value={lineage} onChange={v => {
              setValue("lineage", v, { shouldDirty: true })
              if (v !== "manual") setValue("fatherName", "", { shouldValidate: true })
            }} items={[
              { value: "auto", label: "Otomatis dari ayah kandung" },
              { value: "manual", label: "Isi nama ayah" },
              { value: "none", label: "Tanpa bin/binti" },
            ]} />
          </Field>
          {lineage === "manual" && input("fatherName", "Nama ayah untuk bin/binti", "Nama ayah tanpa bin/binti")}
          <small role="status">{name && `Pratinjau: ${preview}`}
            {lineage !== "none" && !gender && " Pilih jenis kelamin untuk menampilkan bin/binti."}
            {lineage === "auto" && gender && !/\b(?:bin|binti)\b/i.test(preview) && " Ayah kandung belum teridentifikasi. Pilih “Isi nama ayah” bila diketahui."}
          </small>
        </>}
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
        <small>{tree.people.length ? "Hanya pemilik profil, admin, dan pemilik silsilah yang dapat melihat email kontak. Mengubahnya tidak mengubah email masuk."
          : "Gunakan email pribadi Anda untuk masuk sebagai pemilik."}</small>
        {input("bio", "Cerita singkat")}
      </>}
      <FieldError>{errors.root?.message}</FieldError>
      <Button disabled={reading || isSubmitting} type="submit">{reading ? "Membaca foto…" : isSubmitting ? "Menyimpan..." : saveOwn ? "Simpan profil" : linked ? "Hubungkan anggota" : "Simpan anggota"}</Button>
    </FieldGroup>
    {conflict && <ConflictDialog {...conflict} cancel={() => setConflict(undefined)} save={changes => {
      setConflict(undefined)
      void handleSubmit(person => submit(person, undefined, changes))()
    }} />}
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
      create={() => { setReview([]); void handleSubmit(person => submit(person, review.map(c => c.person.id)))() }} />}
  </form>
}
