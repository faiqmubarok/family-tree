import { strict as assert } from "node:assert"
import { test } from "node:test"
import sharp from "sharp"
import { randomBytes } from "node:crypto"
import { packPhoto, photoFiles, unpackPhoto } from "../features/family/services/photo-files"
import { db } from "../lib/db"
import type { Account } from "../features/access/data/access-validation"
import { profileFields, profileUpdateSchema, type Tree } from "../features/family/data/family-validation"
import { patchFamily, updateOwnProfile, uploadPhoto, updateFamily } from "../features/family/services/family-service"
import { photoError } from "../features/family/data/photo-validation"
import { bounds, clampCrop } from "../features/family/services/photo-crop"
import { example } from "./example"

const viewer: Account = { personId: "3", role: "VIEWER", email: "login@example.org", admin: false, local: false }
const fields = profileFields.parse({ ...example.people[2], name: "Budi Santoso", email: "kontak@example.org" })
const update = { personId: viewer.personId, revision: 7, fields, removePhoto: false }

test("Foto bertekstur dibatasi 200 KB, mempertahankan rasio foto besar dan potongan avatar", async () => {
  const raw = { width: 1600, height: 800, channels: 3 } as const
  const bytes = await sharp(randomBytes(raw.width * raw.height * 3), { raw }).jpeg().toBuffer()
  const crop = await sharp({ create: { width: 256, height: 256, channels: 3, background: "red" } }).png().toBuffer()
  const file = new File([new Uint8Array(bytes)], "foto.jpg", { type: "image/jpeg" })
  const photo = await photoFiles(file, new File([new Uint8Array(crop)], "avatar.png", { type: "image/png" }))
  assert.ok(photo.thumb.length <= 20_000 && photo.full.length <= 180_000)
  const info = await sharp(photo.full).metadata()
  assert.ok(info.width <= 1280 && Math.abs(info.width - info.height * 2) <= 1)
  assert.equal(info.format, "webp")
  assert.ok((await sharp(photo.thumb).stats()).dominant.r > 200)
  assert.deepEqual(unpackPhoto(packPhoto(photo)), photo)
  assert.deepEqual(unpackPhoto(photo.thumb), { thumb: photo.thumb, full: undefined })
})

test("Batas foto 2 MB berlaku saat tambah anggota maupun edit profil sendiri", async () => {
  const limit = 2 * 1024 * 1024
  const file = (size: number) => new File([new Uint8Array(size)], "foto.jpg", { type: "image/jpeg" })
  assert.equal(photoError(file(limit)), undefined)
  const oversized = file(limit + 1)
  const failure = { status: 422, message: /2 MB/ }
  await assert.rejects(uploadPhoto("family", oversized), failure)
  await assert.rejects(updateOwnProfile(viewer, update, oversized), failure)
  await assert.rejects(uploadPhoto("family", new File(["x"], "foto.gif", { type: "image/gif" })), { status: 422 })
})

test("Bingkai foto tetap terisi ketika digeser ke tepi lalu diperkecil", () => {
  for (const [naturalWidth, naturalHeight] of [[1600, 900], [900, 1600], [900, 900]]) {
    const image = { naturalWidth, naturalHeight }
    const zoomed = clampCrop(image, { zoom: 3, x: -3000, y: 3000 })
    const frame = bounds(image, zoomed.zoom)
    assert.equal(frame.x - zoomed.x + frame.side, naturalWidth)
    assert.equal(frame.y - zoomed.y, 0)
    const reset = clampCrop(image, { ...zoomed, zoom: 1 })
    assert.equal(Math.abs(reset.x), (naturalWidth - 900) / 2)
    assert.equal(Math.abs(reset.y), (naturalHeight - 900) / 2)
  }
})

test("Formulir profil menolak perubahan di luar biodata dan referensi foto dari klien", () => {
  for (const extra of [
    { id: "4" }, { role: "ADMIN" }, { position: { x: 0, y: 0 } }, { deceased: true },
    { burial: "Bandung" }, { death: "2020" }, { photo: crypto.randomUUID() },
    { birthOrder: "2" }, { lineage: "manual" }, { fatherName: "Budi" },
  ]) {
    assert.equal(profileUpdateSchema.safeParse({ ...update, fields: { ...fields, ...extra } }).success, false)
  }
  assert.equal(profileUpdateSchema.safeParse({ ...update, tree: example, relations: [] }).success, false)
})

test("Edit profil hanya mengubah anggota yang masuk dan memeriksa ulang akses serta revisi", async t => {
  const tree = structuredClone(example)
  tree.people[0].email = "privat@example.org"
  const mine = tree.people[2]
  mine.position = { x: 10, y: 20 }
  mine.photo = crypto.randomUUID()
  let active = true
  const writes: Tree[] = []
  const tx = {
    $queryRaw: async () => [],
    membership: { findUnique: async () => active ? { ...viewer, authId: "verified" } : null },
    family: {
      findUniqueOrThrow: async () => ({ tree, revision: 7 }),
      update: async ({ data }: { data: { tree: Tree; changes: { create: { actor: string } } } }) => {
        assert.equal(data.changes.create.actor, viewer.email)
        writes.push(data.tree)
        return { tree: data.tree, revision: 8 }
      },
    },
  }
  const original = db.$transaction
  t.after(() => { db.$transaction = original })
  Object.assign(db, { $transaction: (run: (client: typeof tx) => Promise<unknown>) => run(tx) })

  const saved = await updateOwnProfile(viewer, profileUpdateSchema.parse(update))
  assert.equal(saved.tree.people[0].email, "")
  assert.equal(saved.tree.people[0].birth, "")
  assert.equal(saved.tree.people[2].email, fields.email)
  const expected = structuredClone(tree)
  Object.assign(expected.people[2], fields)
  assert.deepEqual(writes[0], expected)
  await updateOwnProfile(viewer, { ...update, removePhoto: true })
  assert.equal(writes[1].people[2].photo, "")
  await assert.rejects(updateOwnProfile(viewer, { ...update, personId: "4" }), { status: 403 })
  await assert.rejects(updateOwnProfile(viewer, { ...update, revision: 6 }), { status: 409 })
  await assert.rejects(updateOwnProfile(viewer, { ...update, fields: { ...fields, phone: "123" } }), { status: 422 })
  const patch = { id: "family", revision: 4, operation: { type: "update-person", personId: "3",
    changes: { city: { before: mine.city, after: "Malang" } } } } as const
  await assert.rejects(patchFamily(viewer, patch), { status: 403 })
  await assert.rejects(patchFamily(viewer, { ...patch, operation: { ...patch.operation, personId: "4" } }, true), { status: 403 })
  await assert.rejects(patchFamily(viewer, { ...patch, operation: { ...patch.operation,
    changes: { deceased: { before: false, after: true } } } }, true), { status: 403 })
  await assert.rejects(patchFamily(viewer, { ...patch, operation: { ...patch.operation,
    changes: { photo: { before: mine.photo, after: crypto.randomUUID() } } } }, true), { status: 403 })
  const result = await patchFamily(viewer, patch, true)
  assert.equal(result.tree.people[0].birth, "")
  assert.equal(result.tree.people[0].email, "")
  assert.equal("inverse" in result, false)
  assert.equal(writes[2].people[0].email, "privat@example.org")
  const noop = await patchFamily(viewer, { ...patch, operation: { ...patch.operation, changes: {} } }, true)
  assert.equal(noop.tree.people[0].email, "")
  assert.equal(noop.tree.people[0].birth, "")
  assert.deepEqual(writes[2].people[2], { ...mine, city: "Malang" })
  const owner = { ...viewer, role: "OWNER", admin: true, local: true } as const
  await assert.rejects(updateFamily(owner, { id: "family", revision: 6, tree: example, summary: "Uji" }, true),
    { status: 409, details: { code: "REVISION_CONFLICT", revision: 7 } })
  active = false
  await assert.rejects(updateOwnProfile(viewer, update), { status: 403 })
  await assert.rejects(patchFamily(viewer, patch, true), { status: 403 })
  assert.equal(writes.length, 3)
})
