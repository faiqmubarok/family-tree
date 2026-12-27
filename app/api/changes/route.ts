import { endpoint } from "@/lib/api"
import { changes } from "@/features/family/services/repository"
import { familyId } from "@/features/family/data/family-validation"

export const GET = endpoint(true, async request =>
  changes(familyId.parse(new URL(request.url).searchParams.get("id"))))
