import { endpoint } from "@/lib/api"
import { familyId, updateSchema } from "@/features/family/data/family-validation"
import { readFamilyFor, updateFamily, patchFamily } from "@/features/family/services/family-service"
import { patchSchema } from "@/features/family/data/operation-validation"

export const PATCH = endpoint(true, async (request, account) =>
  patchFamily(account, patchSchema.parse(await request.json())))

export const GET = endpoint(false, async (request, account) =>
  readFamilyFor(account, familyId.parse(new URL(request.url).searchParams.get("id"))))
export const PUT = endpoint(true, async (request, account) =>
  updateFamily(account, updateSchema.parse(await request.json())))
