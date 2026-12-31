import { packPhoto, photoFiles, unpackPhoto } from "./photo-files"
import { isDeepStrictEqual } from "node:util"
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto"
import { adminClient } from "@/lib/supabase"
import { photoBucket } from "@/lib/project"
import type { Account } from "@/features/access/data/access-validation"
import { canWriteTree } from "@/features/access/services/permissions"
import { checkActor } from "@/features/access/services/access-service"
import { withFamilyLock, accessStore } from "@/features/access/services/repository"
import { RequestError } from "@/lib/api"
import { applyOperation, revisionConflict } from "./operations"
import type { Patch } from "../data/operation-validation"
import type { AccessStore } from "@/features/access/services/repository"
import { profileFields, type Tree, type FamilyId, type ProfileUpdate, type Update, treeSchema, storedTreeSchema } from "../data/family-validation"
import { familyView } from "./family-view"
import { parseMobile } from "../data/member-validation"
import { photoError } from "../data/photo-validation"
import * as repo from "./repository"

export async function readFamily(id: FamilyId) {
  const snapshot = await repo.getTree(id)
  if (!snapshot) throw new RequestError("Pohon belum tersedia. Jalankan npm run db:setup.", 404)
  return { revision: snapshot.revision, tree: storedTreeSchema.parse(snapshot.tree) }
}

export async function readFamilyFor(actor: Account, id: FamilyId) {
  return familyView(actor, await readFamily(id))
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
    if (family.revision !== update.revision) throw revisionConflict(family.revision)
    const before = storedTreeSchema.parse(family.tree)
    if ((restore && actor.role !== "OWNER") || !canWriteTree(actor.role, before, update.tree))
      throw new RequestError("Hanya pemilik yang dapat mengganti pohon atau namanya.", 403)
    if (isDeepStrictEqual(before, update.tree)) return familyView(actor, { tree: before, revision: family.revision })
    await reconcileAccess(store, actor, before, update.tree)
    const saved = await repo.saveRevision(tx, actor.email, { ...update, summary: restore ? "Pulihkan cadangan" : "Perubahan pohon (versi lama)" })
    return familyView(actor, saved)
  })
}

async function reconcileAccess(store: AccessStore, actor: Account, before: Tree, next: Tree, replay = false) {
  const people = new Map(next.people.map(p => [p.id, p]))
  const memberships = await store.all()
  for (const member of memberships) {
    const person = people.get(member.personId)
    if (person && !person.deceased) continue
    if (replay) throw new RequestError("Perubahan ini akan mencabut akses baru. Periksa profil terlebih dahulu.", 409,
      { code: "ACCESS_CHANGED" })
    if (member.role !== "VIEWER") throw new RequestError("Alihkan peran pemilik atau admin terlebih dahulu.", 409)
    await store.remove(member.personId)
    await store.log(actor.email, `Mencabut akses profil ${person?.name ?? member.personId}`)
  }
  // Hanya saat inisialisasi baru di laptop. Email kontak tidak memberikan akses.
  if (actor.local && !memberships.length && !before.people.length) {
    const first = next.people[0]
    if (!first?.email || first.deceased || next.people.length !== 1)
      throw new RequestError("Buat profil pemilik dengan email masuk terlebih dahulu.", 422)
    await store.create({ personId: first.id, email: first.email.toLowerCase(), role: "OWNER" })
    await store.log(actor.email, `Menetapkan pemilik: ${first.name}`)
  }
}

// Bukti unggahan profil terikat pada akun dan ID foto, bukan sekadar UUID dari klien.
function photoReceipt(actor: Account, id: string) {
  return createHmac("sha256", process.env.SUPABASE_SECRET_KEY!)
    .update(`profile-photo:${actor.personId}:${id}`).digest("hex")
}

export async function uploadOwnPhoto(actor: Account, file: File, avatar?: File) {
  if (actor.local || !actor.personId) throw new RequestError("Profil tidak tersedia.", 403)
  const { id } = await uploadPhoto("family", file, avatar)
  return { id, receipt: photoReceipt(actor, id) }
}

export function patchFamily(actor: Account, patch: Patch, own = false, receipt = "") {
  const { operation } = patch
  return withFamilyLock(async tx => {
    const store = accessStore(tx)
    await checkActor(store, actor)
    const family = await store.family()
    if (patch.revision > family.revision) throw revisionConflict(family.revision)
    const before = storedTreeSchema.parse(family.tree)
    if (own) {
      if (operation.type !== "update-person" || operation.personId !== actor.personId ||
        !before.people.some(p => p.id === actor.personId && !p.deceased) ||
        Object.keys(operation.changes).some(k => k !== "photo" && !Object.hasOwn(profileFields.shape, k)))
        throw new RequestError("Anda hanya bisa mengedit biodata sendiri.", 403)
      const photo = operation.changes.photo?.after
      if (photo && (typeof photo !== "string" || !/^[a-f0-9]{64}$/.test(receipt) ||
        !timingSafeEqual(Buffer.from(photoReceipt(actor, photo)), Buffer.from(receipt))))
        throw new RequestError("Unggah ulang foto profil Anda.", 403)
    } else if (!actor.admin) throw new RequestError("Akses admin diperlukan.", 403)
    const result = applyOperation(before, operation, family.revision)
    const { tree, summary, inverse } = result
    if (!inverse) return familyView(actor, { tree, revision: family.revision })
    if (!own && !canWriteTree(actor.role, before, tree)) throw new RequestError("Perubahan ini tidak diizinkan.", 403)
    const previous = new Map(before.people.map(p => [p.id, p]))
    for (const p of tree.people) {
      const old = previous.get(p.id)
      if (p.phone && old?.phone !== p.phone && parseMobile(p.phone)?.number !== p.phone)
        throw new RequestError("Periksa nomor HP dan kode negara yang dipilih.", 422)
      if (p.photo && old?.photo !== p.photo && !await repo.countPhotos(patch.id, [p.photo], tx))
        throw new RequestError("Foto tidak ditemukan pada keluarga ini.", 422)
    }
    if (operation.type === "delete-person" || (actor.local && !before.people.length) ||
      (operation.type === "update-person" && operation.changes.deceased))
      await reconcileAccess(store, actor, before, tree, patch.replay)
    const saved = await repo.saveRevision(tx, actor.email, { id: patch.id, revision: family.revision, tree, summary })
    const view = familyView(actor, saved)
    return own ? view : { ...view, inverse, summary }
  })
}

export async function updateOwnProfile(actor: Account, update: ProfileUpdate, file?: File) {
  if (update.personId !== actor.personId)
    throw new RequestError("Anda hanya bisa mengedit profil sendiri.", 403)

  const save = (photo?: NewPhoto) => withFamilyLock(async tx => {
    const store = accessStore(tx)
    await checkActor(store, actor)
    const family = await store.family()
    if (family.revision !== update.revision) throw revisionConflict(family.revision)
    const tree = storedTreeSchema.parse(family.tree)
    const person = tree.people.find(p => p.id === actor.personId)
    if (!person || person.deceased) throw new RequestError("Profil Anda tidak tersedia.", 403)
    const { phone } = update.fields
    if (phone && phone !== person.phone && parseMobile(phone)?.number !== phone)
      throw new RequestError("Periksa nomor HP dan kode negara yang dipilih.", 422)

    if (photo) await repo.storePhoto("family", photo.key, photo.content, tx)
    const original = { ...person }
    Object.assign(person, update.fields)
    person.photo = photo?.key ?? (update.removePhoto ? "" : person.photo)
    if (isDeepStrictEqual(original, person)) return familyView(actor, { tree, revision: family.revision })
    treeSchema.parse(tree)
    const saved = await repo.saveRevision(tx, actor.email, {
      id: "family", tree, revision: family.revision, summary: `Edit profil sendiri: ${person.name}`.slice(0, 120),
    })
    return familyView(actor, saved)
  })
  return file ? withPhoto("family", file, save) : save()
}

type NewPhoto = { key: string; content: Buffer<ArrayBuffer> | null }

export function uploadPhoto(id: FamilyId, file: File, avatar?: File) {
  return withPhoto(id, file, ({ key, content }) => repo.storePhoto(id, key, content), avatar)
}

async function withPhoto<T>(id: FamilyId, file: File, save: (photo: NewPhoto) => Promise<T>, avatar?: File) {
  const message = photoError(file) ?? (avatar && photoError(avatar))
  if (message) throw new RequestError(message, 422)
  const photo = await photoFiles(file, avatar)
    .catch(() => { throw new RequestError("Foto tidak bisa diproses. Coba foto lain atau resolusi lebih kecil.", 422) })
  const key = randomUUID()
  if (!process.env.SUPABASE_DATABASE_URL) return save({ key, content: packPhoto(photo) })
  const bucket = adminClient().storage.from(photoBucket)
  const saved: string[] = []
  try {
    for (const [suffix, bytes] of [["", photo.thumb], [".full", photo.full]] as const) {
      const path = `${id}/${key}${suffix}.webp`
      const { error } = await bucket.upload(path, bytes, { contentType: "image/webp" })
      if (error) throw new RequestError("Foto gagal diunggah ke penyimpanan privat.", 502)
      saved.push(path)
    }
    return await save({ key, content: null })
  } catch (error) {
    if (saved.length) await bucket.remove(saved)
    throw error
  }
}

export async function photoContent(id: string, full = false) {
  const photo = await repo.readPhoto(id)
  if (!photo) throw new RequestError("Foto tidak tersedia.", 404)
  if (photo.content) {
    const files = unpackPhoto(photo.content)
    return full && files.full ? files.full : files.thumb
  }
  const bucket = adminClient().storage.from(photoBucket)
  if (full) {
    const large = await bucket.download(`family/${id}.full.webp`)
    if (large.data) return large.data
    if (large.error.status !== 404 && large.error.statusCode !== "404" &&
      !("code" in large.error && large.error.code === "NoSuchKey") &&
      !/not found|does not exist|no such key/i.test(large.error.message))
      throw new RequestError("Gagal memuat foto besar.", 502)
  }
  const { data, error } = await bucket.download(`family/${id}.webp`)
  if (error || !data) throw new RequestError("Foto tidak tersedia.", 404)
  return data
}
