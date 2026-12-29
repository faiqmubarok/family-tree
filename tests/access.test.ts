import { strict as assert } from "node:assert"
import { test } from "node:test"
import { accessSchema, invitationSchema, loginSchema, type Account } from "../features/access/data/access-validation"
import { previewInvitation } from "../features/access/services/invitation"
import { canWriteTree, permits } from "../features/access/services/permissions"
import { familyId } from "../features/family/data/family-validation"
import { projectRef, targetDatabase } from "../lib/project"
import { example } from "./example"

const owner: Account = { personId: "1", email: "owner@example.org", role: "OWNER", local: false, admin: true }
const admin: Account = { ...owner, personId: "2", role: "ADMIN" }
const viewer: Account = { ...owner, personId: "3", role: "VIEWER", admin: false }
const active = { role: viewer.role, authId: "verified" }

test("Pratinjau undangan hanya menampilkan sapaan setelah validasi, tanpa menghabiskan tautan", async () => {
  assert.equal(invitationSchema.safeParse({}).success, false)
  assert.equal(invitationSchema.safeParse({ token: "terpotong" }).success, false)
  const member = { personId: "8", expiresAt: new Date(Date.now() + 60_000), email: null, authId: null }
  let reads = 0
  const store = {
    byToken: async (hash: string) => hash === "valid" ? member : null,
    family: async () => { reads++; return { tree: example } },
  }
  assert.deepEqual(await previewInvitation(store, "dicabut"), { status: "invalid" })
  assert.equal(reads, 0)
  for (let i = 0; i < 2; i++)
    assert.deepEqual(await previewInvitation(store, "valid"), { status: "valid", name: "Raka" })
  member.personId = "1"
  assert.deepEqual(await previewInvitation(store, "valid"), { status: "invalid" })
  member.expiresAt = new Date(0)
  assert.deepEqual(await previewInvitation(store, "valid"), { status: "expired" })
  assert.equal(reads, 3)
})

test("Owner tunggal: transfer hanya ke admin aktif, admin tidak bisa mengatur sesama admin", () => {
  const toAdmin = { role: admin.role, authId: "verified" }
  const transfer = { action: "transfer", personId: "2" } as const
  assert.equal(permits(owner, transfer, toAdmin), true)
  assert.equal(permits(owner, transfer, active), false)
  assert.equal(permits({ ...owner, local: true }, transfer, toAdmin), false)
  assert.equal(permits(admin, { action: "remove", personId: "1" }, { role: owner.role, authId: null }), false)
  assert.equal(permits(admin, { action: "link", personId: "4", identityVerified: true }, toAdmin), false)
  assert.equal(permits(admin, { action: "role", personId: "3", role: "ADMIN" }, active), false)
  assert.equal(permits(owner, { action: "role", personId: "3", role: "ADMIN" }, { ...active, authId: null }), false)
  assert.equal(accessSchema.safeParse({ action: "role", personId: "3", role: "OWNER" }).success, false)
})

test("Akses aktif hanya bisa dipulihkan setelah admin memastikan identitas", () => {
  const invite = { action: "invite", personId: "4", email: "baru@example.org" } as const
  assert.equal(permits(viewer, invite), false)
  assert.equal(permits(admin, invite), true)
  assert.equal(permits(admin, invite, active), false)
  assert.equal(permits(admin, { ...invite, identityVerified: true }, active), true)
  assert.equal(permits(admin, { action: "link", personId: "4" }, active), false)
  assert.equal(loginSchema.parse({ email: " Baru@example.org " }).email, invite.email)
  assert.equal(loginSchema.safeParse({ email: invite.email, token: "tidak-sah" }).success, false)
})

test("Anggota tidak bisa menulis seluruh pohon; admin bisa menata kartu dan mengedit profil", () => {
  const reposition = { ...example, people: example.people.map(p => ({ ...p, position: { x: 40, y: 50 } })) }
  assert.equal(canWriteTree("VIEWER", example, reposition), false)
  assert.equal(canWriteTree("ADMIN", example, reposition), true)
  assert.equal(canWriteTree("ADMIN", example, { ...example, title: "Judul lain" }), false)
  assert.equal(canWriteTree("ADMIN", example, { ...example, people: [], relations: [] }), false)
  assert.equal(canWriteTree("OWNER", example, { ...example, title: "Judul lain" }), true)
  assert.equal(familyId.safeParse("demo").success, false)
})

test("Koneksi langsung dan pooler harus mengarah ke proyek Akar", () => {
  const pooled = `postgresql://postgres.${projectRef}:test@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres`
  assert.match(targetDatabase(pooled), /sslmode=verify-full/)
  assert.throws(() => targetDatabase(pooled.replace(projectRef, "proyek-lain")))
  assert.throws(() => targetDatabase(`${pooled}?host=localhost`))
  assert.throws(() => targetDatabase(`postgresql://postgres:test@db.${projectRef}.supabase.co.example.org/postgres`))
})
