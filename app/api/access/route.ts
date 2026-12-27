import { endpoint } from "@/lib/api"
import { accessSchema } from "@/features/access/data/access-validation"
import { changeAccess, entries } from "@/features/access/services/access-service"

export const GET = endpoint(true, entries)
export const POST = endpoint(true, async (request, account) =>
  changeAccess(account, accessSchema.parse(await request.json())))
