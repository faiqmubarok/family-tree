import { endpoint } from "@/lib/api"
import { familyId, updateSchema } from "@/features/family/data/family-validation"
import { readFamily, updateFamily } from "@/features/family/services/family-service"

export const GET = endpoint(false, async request =>
  readFamily(familyId.parse(new URL(request.url).searchParams.get("id"))))
export const PUT = endpoint(true, async (request, account) =>
  updateFamily(account, updateSchema.parse(await request.json())))
