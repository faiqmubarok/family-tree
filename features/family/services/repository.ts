import { db } from "@/lib/db"
import type { FamilyId, Update } from "../data/family-validation"
import type { Prisma } from "@/generated/prisma/client"

export const getTree = (id: FamilyId) =>
  db.family.findUnique({ where: { id }, select: { tree: true, revision: true } })

export const getRevision = (id: FamilyId) =>
  db.family.findUniqueOrThrow({ where: { id }, select: { revision: true } })

export async function saveRevision(tx: Prisma.TransactionClient, actor: string, { id, tree, revision, summary }: Update) {
  const saved = await tx.family.update({
    where: { id, revision },
    data: { tree, revision: { increment: 1 }, changes: { create: { actor, summary } } },
    select: { revision: true },
  })
  return { revision: saved.revision, tree }
}

export const changes = (familyId: FamilyId) =>
  db.change.findMany({ where: { familyId }, take: 100, orderBy: { id: "desc" } })

export const readPhoto = (id: string) => db.photo.findUnique({ where: { id, familyId: "family" } })
export const storePhoto = (familyId: FamilyId, id: string, content: Buffer<ArrayBuffer> | null, tx: Prisma.TransactionClient = db) =>
  tx.photo.create({ data: { id, familyId, content }, select: { id: true } })
export const countPhotos = (familyId: FamilyId, ids: string[], tx: Prisma.TransactionClient = db) =>
  tx.photo.count({ where: { familyId, id: { in: ids } } })

