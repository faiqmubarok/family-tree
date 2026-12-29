import { Brand } from "@/components/brand"
import Invitation from "@/features/access/components/invitation"
import { authReady } from "@/lib/supabase"

export const dynamic = "force-dynamic"
export default function InvitationPage() {
  return <main className="welcome">
    <section className="signin">
      <Brand />
      <Invitation ready={authReady} />
    </section>
  </main>
}
