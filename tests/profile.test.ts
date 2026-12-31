import { strict as assert } from "node:assert"
import { test } from "node:test"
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
  ]) {
    assert.equal(profileUpdateSchema.safeParse({ ...update, fields: { ...fields, ...extra } }).success, false)
  }
  assert.equal(profileUpdateSchema.safeParse({ ...update, tree: example, relations: [] }).success, false)
})

test("Edit profil hanya mengubah anggota yang masuk dan memeriksa ulang akses serta revisi", async t => {
  const tree = structuredClone(example)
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

  await updateOwnProfile(viewer, profileUpdateSchema.parse(update))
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
  await patchFamily(viewer, patch, true)
  assert.deepEqual(writes[2].people[2], { ...mine, city: "Malang" })
  const owner = { ...viewer, role: "OWNER", admin: true, local: true } as const
  await assert.rejects(updateFamily(owner, { id: "family", revision: 6, tree: example, summary: "Uji" }, true),
    { status: 409, details: { code: "REVISION_CONFLICT", revision: 7 } })
  active = false
  await assert.rejects(updateOwnProfile(viewer, update), { status: 403 })
  await assert.rejects(patchFamily(viewer, patch, true), { status: 403 })
  assert.equal(writes.length, 3)
})
