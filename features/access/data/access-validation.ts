import { z } from "zod"
import type { Role } from "@/generated/prisma/enums"

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email("Periksa alamat email.").max(254))
export const invitationSchema = z.object({
  token: z.string().regex(/^[\w-]{43}$/, "Tautan undangan tidak valid."),
})
export const loginSchema = invitationSchema.partial().extend({ email: emailSchema })
export type InvitationPreview = { status: "valid"; name: string } | { status: "expired" | "invalid" }
export const changeEmailSchema = loginSchema.pick({ email: true })
export const sessionConfirmationSchema = z.object({
  refresh_token: z.string().min(8).max(4096),
})
const target = z.object({ personId: z.string().regex(/^[a-z0-9-]{1,64}$/i) })
const invitation = target.extend({ identityVerified: z.literal(true).optional() })
export const accessSchema = z.discriminatedUnion("action", [
  invitation.extend({ action: z.literal("invite"), email: emailSchema }),
  invitation.extend({ action: z.literal("link") }),
  target.extend({ action: z.literal("remove") }),
  target.extend({ action: z.literal("transfer") }),
  target.extend({ action: z.literal("role"), role: z.enum(["ADMIN", "VIEWER"]) }),
])

export type AccessAction = z.infer<typeof accessSchema>
export type Account = {
  personId: string; email: string; role: Role; local: boolean; admin: boolean
}
export type AccessEntry = {
  personId: string; email: string | null; role: Role; active: boolean; expiresAt: string | null
}
export type AccessResult = { url?: string; delivered?: boolean }
export const roleLabels: Record<Role, string> = { OWNER: "Owner", ADMIN: "Admin", VIEWER: "Anggota" }
