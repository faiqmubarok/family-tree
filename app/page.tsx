import Family from "@/features/family"
import { todayISO } from "@/features/family/data/family-validation"
import { getAccount } from "@/lib/auth"
import { readFamilyFor } from "@/features/family/services/family-service"
import Welcome from "@/features/access/components/welcome"

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const [account, params] = await Promise.all([getAccount(true), searchParams])
  if (!account || params.status === "pending" || params.status === "confirm") return <Welcome status={params.status} />
  const initial = await readFamilyFor(account, "family")
  return <Family account={account} initial={initial} id="family" focus={params.anggota} initialDay={todayISO()} />
}
