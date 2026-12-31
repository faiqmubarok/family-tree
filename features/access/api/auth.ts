import { toast } from "sonner"
import { request } from "@/features/family/api/use-family"

export const sendEmail = (email: string, token?: string) => request("auth/login", { email, token })
export const confirmSession = (refreshToken: string) =>
  request<"ok" | "invalid">("auth/confirm", { refresh_token: refreshToken })
export const updateEmail = (email: string) => request("auth/email", { email })

export async function signOut() {
  try {
    await request("auth/logout", {})
    window.dispatchEvent(new Event("akar-logout"))
    if (typeof BroadcastChannel !== "undefined") {
      const tabs = new BroadcastChannel("akar-session")
      tabs.postMessage("logout")
      tabs.close()
    }
    window.location.replace("/")
  } catch {
    toast.error("Gagal keluar. Coba lagi.")
  }
}
