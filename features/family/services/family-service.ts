import sharp from "sharp"
import { randomUUID } from "node:crypto"
import { adminClient } from "@/lib/supabase"
import { photoBucket } from "@/lib/project"
import type { Account } from "@/features/access/data/access-validation"
import { canWriteTree } from "@/features/access/services/permissions"
import { checkActor } from "@/features/access/services/access-service"
import { withFamilyLock, accessStore } from "@/features/access/services/repository"
import { RequestError } from "@/lib/api"
import { type FamilyId, type ProfileUpdate, type Update, treeSchema } from "../data/family-validation"
import { parseMobile } from "../data/member-validation"
import { photoError, photoPixels, photoSide } from "../data/photo-validation"
import * as repo from "./repository"

export async function readFamily(id: FamilyId) {
  const snapshot = await repo.getTree(id)
  if (!snapshot) throw new RequestError("Pohon belum tersedia. Jalankan npm run db:setup.", 404)
  return { revision: snapshot.revision, tree: treeSchema.parse(snapshot.tree) }
}

export async function updateFamily(actor: Account, update: Update, restore = false) {
  const invalid = update.tree.people.filter(p => p.phone && parseMobile(p.phone)?.number !== p.phone)
  if (invalid.length) {
    const current = await readFamily(update.id)
    const phones = new Map(current.tree.people.map(p => [p.id, p.phone]))
    const changed = invalid.find(p => p.phone !== phones.get(p.id))
    if (changed) throw new RequestError(`Periksa nomor HP ${changed.name}. Gunakan format internasional, misalnya +6281234567890.`, 422)
  }
  const photos = new Set(update.tree.people.map(p => p.photo).filter(Boolean))
  if (photos.size && await repo.countPhotos(update.id, [...photos]) !== photos.size)
    throw new RequestError("Foto tidak ditemukan pada keluarga ini.", 422)
  return withFamilyLock(async tx => {
    const store = accessStore(tx)
    await checkActor(store, actor)
    const family = await store.family()
    if (family.revision !== update.revision) throw new RequestError("Data sudah diubah. Muat ulang halaman.", 409)
    const before = treeSchema.parse(family.tree)
    if ((restore && actor.role !== "OWNER") || !canWriteTree(actor.role, before, update.tree))
      throw new RequestError("Hanya pemilik yang dapat mengganti pohon atau namanya.", 403)
    const people = new Map(update.tree.people.map(p => [p.id, p]))
    const memberships = await store.all()
    for (const member of memberships) {
      const person = people.get(member.personId)
      if (person && !person.deceased) continue
      if (member.role !== "VIEWER") throw new RequestError("Alihkan peran pemilik atau admin terlebih dahulu.", 409)
      await store.remove(member.personId)
      await store.log(actor.email, `Mencabut akses profil ${person?.name ?? member.personId}`)
    }
    // Hanya saat inisialisasi baru di laptop. Email kontak tidak memberikan akses.
    if (actor.local && !memberships.length && !before.people.length) {
      const first = update.tree.people[0]
      if (!first?.email || first.deceased || update.tree.people.length !== 1)
        throw new RequestError("Buat profil pemilik dengan email masuk terlebih dahulu.", 422)
      await store.create({ personId: first.id, email: first.email.toLowerCase(), role: "OWNER" })
      await store.log(actor.email, `Menetapkan pemilik: ${first.name}`)
    }
    return repo.saveRevision(tx, actor.email, update)
  })
}

export async function updateOwnProfile(actor: Account, update: ProfileUpdate, file?: File) {
  if (update.personId !== actor.personId)
    throw new RequestError("Anda hanya bisa mengedit profil sendiri.", 403)

  const save = (photo?: NewPhoto) => withFamilyLock(async tx => {
    const store = accessStore(tx)
    await checkActor(store, actor)
    const family = await store.family()
    if (family.revision !== update.revision) throw new RequestError("Data sudah diubah. Muat ulang halaman.", 409)
    const tree = treeSchema.parse(family.tree)
    const person = tree.people.find(p => p.id === actor.personId)
    if (!person || person.deceased) throw new RequestError("Profil Anda tidak tersedia.", 403)
    const { phone } = update.fields
    if (phone && phone !== person.phone && parseMobile(phone)?.number !== phone)
      throw new RequestError("Periksa nomor HP dan kode negara yang dipilih.", 422)

    if (photo) await repo.storePhoto("family", photo.key, photo.content, tx)
    Object.assign(person, update.fields)
    person.photo = photo?.key ?? (update.removePhoto ? "" : person.photo)
    return repo.saveRevision(tx, actor.email, {
      id: "family", tree, revision: family.revision, summary: `Edit profil sendiri: ${person.name}`.slice(0, 120),
    })
  })
  return file ? withPhoto("family", file, save) : save()
}

type NewPhoto = { key: string; content: Buffer<ArrayBuffer> | null }

export function uploadPhoto(id: FamilyId, file: File) {
  return withPhoto(id, file, ({ key, content }) => repo.storePhoto(id, key, content))
}

async function withPhoto<T>(id: FamilyId, file: File, save: (photo: NewPhoto) => Promise<T>) {
  const message = photoError(file)
  if (message) throw new RequestError(message, 422)
  const photo = await sharp(await file.arrayBuffer(), { limitInputPixels: photoPixels })
    .rotate().resize(photoSide, photoSide, { fit: "cover" }).webp({ quality: 85 }).toBuffer()
    .catch(() => { throw new RequestError("Foto tidak bisa dibaca.", 422) })
  const key = randomUUID()
  if (!process.env.SUPABASE_DATABASE_URL) return save({ key, content: Buffer.from(photo) })
  const bucket = adminClient().storage.from(photoBucket)
  const path = `${id}/${key}.webp`
  const { error } = await bucket.upload(path, photo, { contentType: "image/webp" })
  if (error) throw new RequestError("Foto gagal diunggah ke penyimpanan privat.", 502)
  try { return await save({ key, content: null }) }
  catch (error) {
    await bucket.remove([path])
    throw error
  }
}

export async function photoContent(id: string) {
  const photo = await repo.readPhoto(id)
  if (!photo) throw new RequestError("Foto tidak tersedia.", 404)
  if (photo.content) return photo.content
  const { data, error } = await adminClient().storage.from(photoBucket).download(`family/${id}.webp`)
  if (error || !data) throw new RequestError("Foto tidak tersedia.", 404)
  return data
}
