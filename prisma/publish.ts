import "dotenv/config"
import { execFileSync } from "node:child_process"
import { isDeepStrictEqual } from "node:util"
import { PrismaPg } from "@prisma/adapter-pg"
import { createClient } from "@supabase/supabase-js"
import { PrismaClient } from "@/generated/prisma/client"
import { emailSchema } from "@/features/access/data/access-validation"
import { treeSchema } from "@/features/family/data/family-validation"
import { unpackPhoto } from "@/features/family/services/photo-files"
import { photoBucket, projectRef, projectUrl, targetDatabase } from "@/lib/project"

function connect(connectionString: string) {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString, max: 2 }) })
}

class SetupError extends Error {}
function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new SetupError(message)
}

async function inspect(target: PrismaClient) {
  const tables = await target.$queryRaw<{ name: string }[]>`
    SELECT tablename AS name FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename`
  const history = await target.$queryRaw<{ present: boolean }[]>`
    SELECT to_regclass('supabase_migrations.schema_migrations') IS NOT NULL AS present`
  const migrations = history[0].present
    ? await target.$queryRaw<{ version: string }[]>`SELECT version FROM supabase_migrations.schema_migrations ORDER BY version`
    : []
  const policies = await target.$queryRaw<{ policyname: string }[]>`
    SELECT policyname FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects'`
  console.log("Proyek:", projectRef, "| Tabel public:", tables.map(t => t.name).join(", ") || "kosong")
  check(!policies.length && !migrations.length, "Tinjau migrasi atau kebijakan Storage yang sudah ada sebelum mengimpor.")
  if (!tables.length) return
  const known = ["Change", "Family", "Invitation", "Login", "Membership", "Photo", "_prisma_migrations"]
  check(isDeepStrictEqual(tables.map(t => t.name).sort(), known), "Skema tujuan sudah terisi. Impor dihentikan.")
  const applied = await target.$queryRaw<{ migration_name: string }[]>`
    SELECT migration_name FROM "_prisma_migrations" WHERE finished_at IS NOT NULL`
  check(applied.length && !await target.family.count() && !await target.membership.count(),
    "Tujuan sudah berisi data atau migrasi belum selesai. Impor dihentikan.")
}

async function publish() {
  const { DATABASE_URL, SUPABASE_DATABASE_URL, SUPABASE_DIRECT_URL, SUPABASE_SECRET_KEY, SUPABASE_PUBLISHABLE_KEY } = process.env
  check(DATABASE_URL && ["localhost", "127.0.0.1", "[::1]"].includes(new URL(DATABASE_URL).hostname),
    "DATABASE_URL harus menunjuk ke PostgreSQL lokal.")
  check(SUPABASE_DATABASE_URL && SUPABASE_SECRET_KEY && SUPABASE_PUBLISHABLE_KEY,
    "Isi SUPABASE_DATABASE_URL, SUPABASE_PUBLISHABLE_KEY, dan SUPABASE_SECRET_KEY di .env.")
  const runtime = targetDatabase(SUPABASE_DATABASE_URL)
  const remote = SUPABASE_DIRECT_URL ? targetDatabase(SUPABASE_DIRECT_URL) : runtime
  check(new URL(remote).port !== "6543", "Gunakan session pooler atau koneksi langsung port 5432 untuk SUPABASE_DIRECT_URL.")
  const source = connect(DATABASE_URL)
  const target = connect(remote)
  const supabase = createClient(projectUrl, SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
  try {
    const [family, members, families, logins, invitations, sequence] = await source.$transaction([
      source.family.findUniqueOrThrow({
        where: { id: "family" }, include: { changes: { orderBy: { id: "asc" } }, photos: true },
      }),
      source.membership.findMany({ orderBy: { personId: "asc" } }),
      source.family.count(),
      source.login.count(),
      source.$queryRaw<{ count: bigint }[]>`SELECT count(*) FROM "Invitation"`,
      source.$queryRaw<{ last_value: bigint; is_called: boolean }[]>`SELECT last_value, is_called FROM "Change_id_seq"`,
    ], { isolationLevel: "RepeatableRead" })
    check(families === 1 && !logins && !invitations[0].count,
      "Ada pohon lain, sesi, atau undangan lama. Tinjau data sebelum mengimpor.")
    const tree = treeSchema.parse(family.tree)
    const original = family.tree
    check(original && typeof original === "object" && !Array.isArray(original) && Array.isArray(original.people),
      "Format pohon tidak dikenal.")
    const people = original.people.map(p => ({
      birthOrder: "", lineage: "auto", fatherName: "", ...(p && typeof p === "object" ? p : {}),
    }))
    check(isDeepStrictEqual(tree, { ...original, people }), "Validasi mengubah isi pohon. Tinjau data sebelum mengimpor.")
    check(members.filter(m => m.role === "OWNER").length === 1 && members.every(m =>
      !m.authId && !m.tokenHash && emailSchema.safeParse(m.email).success &&
      tree.people.some(p => p.id === m.personId && !p.deceased)),
    "Periksa pemilik dan email anggota lokal. Cabut tautan lokal sebelum mengimpor.")
    check(tree.people.every(p => !p.photo || family.photos.some(f => f.id === p.photo && f.content)),
      "Ada foto yang tidak tersedia di database lokal.")

    await inspect(target)
    const settings = await fetch(`${projectUrl}/auth/v1/settings`, { headers: { apikey: SUPABASE_PUBLISHABLE_KEY } })
    check(settings.ok && (await settings.json()).disable_signup === true,
      "Periksa publishable key dan nonaktifkan pendaftaran publik di Supabase Auth.")
    const { data: buckets, error } = await supabase.storage.listBuckets()
    check(!error && buckets, "Periksa secret key dan akses Storage proyek Akar.")
    const existing = buckets.find(b => b.id === photoBucket)
    check(!existing?.public, "Bucket foto tujuan harus privat.")

    execFileSync("node_modules/.bin/prisma", ["migrate", "deploy"], {
      env: { ...process.env, AKAR_MIGRATE_TARGET: "supabase" }, stdio: "inherit",
    })
    if (!existing) {
      const created = await supabase.storage.createBucket(photoBucket, {
        public: false, allowedMimeTypes: ["image/webp"], fileSizeLimit: 1024 * 1024,
      })
      check(!created.error, "Bucket foto gagal dibuat.")
    }
    const bucket = supabase.storage.from(photoBucket)
    for (const photo of family.photos) {
      check(photo.content, "Foto lokal tidak dapat dibaca.")
      const { thumb, full } = unpackPhoto(photo.content)
      for (const [suffix, bytes] of [["", thumb], [".full", full]] as const) {
        if (!bytes) continue
        const path = `family/${photo.id}${suffix}.webp`
        const uploaded = await bucket.upload(path, bytes, { contentType: "image/webp", upsert: false })
        check(!uploaded.error || uploaded.error.statusCode === "409", "Foto gagal diunggah.")
        const { data } = await bucket.download(path)
        check(data && Buffer.from(await data.arrayBuffer()).equals(bytes), "Verifikasi foto gagal.")
      }
    }
    await target.$transaction(async tx => {
      await tx.$executeRaw`ALTER TABLE "_prisma_migrations" ENABLE ROW LEVEL SECURITY`
      const rows = await tx.$queryRaw<{ relrowsecurity: boolean }[]>`
        SELECT relrowsecurity FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind = 'r'`
      check(rows.length >= 7 && rows.every(row => row.relrowsecurity), "RLS belum aktif di semua tabel.")
      await tx.family.create({ data: {
        id: "family", revision: family.revision, tree, updatedAt: family.updatedAt,
        photos: { create: family.photos.map(p => ({ id: p.id })) },
      } })
      await tx.change.createMany({ data: family.changes })
      await tx.membership.createMany({ data: members })
      const copy = await tx.family.findUniqueOrThrow({
        where: { id: "family" }, include: { changes: { orderBy: { id: "asc" } }, _count: { select: { photos: true } } },
      })
      const copiedMembers = await tx.membership.findMany({ orderBy: { personId: "asc" } })
      check(isDeepStrictEqual(copy.tree, tree) && copy.revision === family.revision &&
        isDeepStrictEqual(copy.updatedAt, family.updatedAt) && isDeepStrictEqual(copy.changes, family.changes) &&
        copy._count.photos === family.photos.length && isDeepStrictEqual(copiedMembers, members),
      "Verifikasi data gagal. Transaksi dibatalkan.")
      const { last_value, is_called } = sequence[0]
      await tx.$queryRaw`SELECT setval('"Change_id_seq"', ${last_value}, ${is_called})`
    }, { timeout: 30_000 })
    console.log(`Impor terverifikasi: ${tree.people.length} profil, ${family.changes.length} aktivitas, ${family.photos.length} foto.`)
  } finally {
    await Promise.all([source.$disconnect(), target.$disconnect()])
  }
}

publish().catch(error => {
  console.error(error instanceof SetupError ? error.message : "Impor gagal. Periksa koneksi, proyek, dan izin database.")
  process.exitCode = 1
})
