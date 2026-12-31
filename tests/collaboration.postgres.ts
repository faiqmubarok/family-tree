import { strict as assert } from "node:assert"
import { test } from "node:test"
import type { Account } from "../features/access/data/access-validation"
import { blank } from "../features/family/data/family-validation"
import { patchFamily, readFamily, updateFamily } from "../features/family/services/family-service"
import { db } from "../lib/db"

test("Lock PostgreSQL: gabung dua admin, lindungi akses dan rollback pohon beserta riwayat", async t => {
  const connection = new URL(process.env.DATABASE_URL!)
  assert.ok(!process.env.SUPABASE_DATABASE_URL && connection.hostname === "127.0.0.1" &&
    connection.pathname.startsWith("/akar_collab_test_") && !connection.search)
  t.after(() => db.$disconnect())
  const start = await readFamily("family")
  assert.equal(start.tree.title, "Uji Fiktif")
  const first = crypto.randomUUID()
  const second = crypto.randomUUID()
  const owner: Account = { local: true, admin: true, role: "OWNER", email: "test@example.org", personId: "owner" }
  const add = (key: string) => ({ id: "family", revision: start.revision, operation: {
    type: "add-person", person: { ...blank, id: key, name: `Uji ${key}` },
    anchorId: "", choice: "child", kind: "birth", secondParentId: "",
  } } as const)
  const count = await db.change.count()
  const [a, b] = await Promise.all([patchFamily(owner, add(first)), patchFamily(owner, add(second))])
  assert.deepEqual([a.revision, b.revision].sort((a, b) => a - b), [start.revision + 1, start.revision + 2])
  const both = await readFamily("family")
  assert.ok(both.tree.people.some(p => p.id === first))
  assert.ok(both.tree.people.some(p => p.id === second))
  await patchFamily(owner, add(first))
  assert.equal(await db.change.count(), count + 2)
  await assert.rejects(updateFamily(owner, { ...start, id: "family", summary: "Uji" }, true), { status: 409 })
  await db.membership.create({ data: { personId: first, email: `${first}@example.org`, authId: crypto.randomUUID() } })
  assert.ok("inverse" in a && a.inverse)
  const remove = { id: "family", revision: a.revision, operation: a.inverse } as const
  await assert.rejects(patchFamily(owner, { ...remove, replay: true }), { status: 409 })
  const transaction = db.$transaction.bind(db)
  // Paksa kegagalan sesudah operasi domain, tepat sebelum commit.
  Object.assign(db, { $transaction: (run: Parameters<typeof db.$transaction>[0]) =>
    transaction(async tx => {
      await run(tx)
      throw new Error("Simulasi gagal commit")
    }) })
  try {
    await assert.rejects(patchFamily(owner, remove), /Simulasi gagal commit/)
  } finally { db.$transaction = transaction }
  assert.deepEqual(await readFamily("family"), both)
  assert.equal(await db.change.count(), count + 2)
  assert.ok(await db.membership.findUnique({ where: { personId: first } }))
  const removed = await patchFamily(owner, remove)
  assert.ok("inverse" in removed && removed.inverse)
  await patchFamily(owner, { ...remove, operation: removed.inverse, replay: true })
  assert.equal(await db.membership.findUnique({ where: { personId: first } }), null)
})
