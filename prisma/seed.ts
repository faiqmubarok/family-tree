import "dotenv/config"
import { PrismaPg } from "@prisma/adapter-pg"
import { PrismaClient } from "@/generated/prisma/client"

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) })

async function seed() {
  await db.family.upsert({
    where: { id: "family" }, update: {},
    create: { id: "family", tree: { title: process.env.AKAR_FAMILY_NAME || "Silsilah Keluarga", people: [], relations: [] } },
  })
}
seed().finally(() => db.$disconnect())
