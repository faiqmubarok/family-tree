"use client"
import { Button } from "@/components/ui/button"
export default function ErrorView({ reset }: { reset: () => void }) {
  return <main className="welcome"><h1>Silsilah belum bisa dimuat</h1>
    <p>Periksa koneksi dan pastikan PostgreSQL sudah aktif.</p>
    <Button onClick={reset}>Coba lagi</Button>
  </main>
}
