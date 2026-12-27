import { z } from "zod"
import { endpoint } from "@/lib/api"
import { familyId } from "@/features/family/data/family-validation"
import { photoContent, uploadPhoto } from "@/features/family/services/family-service"

export const POST = endpoint(true, async request => {
  const data = await request.formData()
  return uploadPhoto(familyId.parse(data.get("id")), z.file().parse(data.get("file")))
})
export const GET = endpoint(false, async request => {
  const content = await photoContent(z.uuid().parse(new URL(request.url).searchParams.get("id")))
  return new Response(content, { headers: {
    "Content-Type": "image/webp", "Cache-Control": "private, no-store",
    "Cross-Origin-Resource-Policy": "same-origin",
  } })
})
