import { z } from "zod"
import { endpoint } from "@/lib/api"
import { profileUpdateSchema } from "@/features/family/data/family-validation"
import { patchFamily, updateOwnProfile, uploadOwnPhoto } from "@/features/family/services/family-service"
import { ownPatchSchema } from "@/features/family/data/operation-validation"

export const PATCH = endpoint(false, async (request, account) => {
  const patch = ownPatchSchema.parse(await request.json())
  return patchFamily(account, patch, true, patch.receipt)
})

export const POST = endpoint(false, async (request, account) => {
  const data = await request.formData()
  return uploadOwnPhoto(account, z.file().parse(data.get("file")),
    data.has("avatar") ? z.file().parse(data.get("avatar")) : undefined)
})

export const PUT = endpoint(false, async (request, account) => {
  const data = await request.formData()
  const update = profileUpdateSchema.parse(JSON.parse(z.string().parse(data.get("profile"))))
  const file = data.has("file") ? z.file().parse(data.get("file")) : undefined
  return updateOwnProfile(account, update, file)
})
