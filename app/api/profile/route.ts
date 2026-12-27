import { z } from "zod"
import { endpoint } from "@/lib/api"
import { profileUpdateSchema } from "@/features/family/data/family-validation"
import { updateOwnProfile } from "@/features/family/services/family-service"

export const PUT = endpoint(false, async (request, account) => {
  const data = await request.formData()
  const update = profileUpdateSchema.parse(JSON.parse(z.string().parse(data.get("profile"))))
  const file = data.has("file") ? z.file().parse(data.get("file")) : undefined
  return updateOwnProfile(account, update, file)
})
