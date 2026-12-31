import { z } from "zod"
import { endpoint } from "@/lib/api"
import { familyId } from "@/features/family/data/family-validation"
import { photoContent, uploadPhoto } from "@/features/family/services/family-service"

export const POST = endpoint(true, async request => {
  const data = await request.formData()
  return uploadPhoto(familyId.parse(data.get("id")), z.file().parse(data.get("file")),
    data.has("avatar") ? z.file().parse(data.get("avatar")) : undefined)
})
export const GET = endpoint(false, async request => {
  const params = new URL(request.url).searchParams
  const content = await photoContent(z.uuid().parse(params.get("id")), params.get("size") === "full")
  return new Response(content, { headers: {
    "Content-Type": "image/webp", "Cache-Control": "private, no-store",
    "Cross-Origin-Resource-Policy": "same-origin",
  } })
})
