import { endpoint } from "@/lib/api"
import { updateSchema } from "@/features/family/data/family-validation"
import { readFamily, updateFamily } from "@/features/family/services/family-service"

export const GET = endpoint("owner", async () => readFamily("family"))
export const PUT = endpoint("owner", async (request, account) =>
  updateFamily(account, updateSchema.parse(await request.json()), true))
