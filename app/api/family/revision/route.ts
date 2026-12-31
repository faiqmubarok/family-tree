import { endpoint } from "@/lib/api"
import { familyId } from "@/features/family/data/family-validation"
import { getRevision } from "@/features/family/services/repository"

export const GET = endpoint(false, async request =>
  getRevision(familyId.parse(new URL(request.url).searchParams.get("id"))))
