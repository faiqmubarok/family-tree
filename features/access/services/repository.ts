import { db } from "@/lib/db"
import type { Prisma } from "@/generated/prisma/client"

type Tx = Prisma.TransactionClient
export const accessStore = (tx: Tx = db) => ({
  family: () => tx.family.findUniqueOrThrow({ where: { id: "family" } }),
  byPerson: (personId: string) => tx.membership.findUnique({ where: { personId } }),
  byEmail: (email: string) => tx.membership.findUnique({ where: { email } }),
  byAuth: (authId: string) => tx.membership.findUnique({ where: { authId } }),
  byToken: (tokenHash: string) => tx.membership.findUnique({ where: { tokenHash } }),
  owner: () => tx.membership.findFirst({ where: { role: "OWNER" } }),
  all: () => tx.membership.findMany(),
  create: (data: Prisma.MembershipCreateInput) => tx.membership.create({ data }),
  update: (personId: string, data: Prisma.MembershipUpdateInput) =>
    tx.membership.update({ where: { personId }, data }),
  remove: (personId: string) => tx.membership.delete({ where: { personId } }),
  login: (sessionId: string, personId: string) => tx.login.create({ data: { sessionId, personId } }),
  session: (sessionId: string) => tx.login.findUnique({ where: { sessionId }, include: { member: true } }),
  logout: (sessionId: string) => tx.login.deleteMany({ where: { sessionId } }),
  revokeSessions: (personId: string) => tx.login.deleteMany({ where: { personId } }),
  log: (actor: string, summary: string) => tx.change.create({ data: { familyId: "family", actor, summary } }),
})

export type AccessStore = ReturnType<typeof accessStore>

export function withFamilyLock<T>(fn: (tx: Tx) => Promise<T>) {
  return db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "Family" WHERE id = 'family' FOR UPDATE`
    return fn(tx)
  })
}
