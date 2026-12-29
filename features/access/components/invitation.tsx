"use client"

import Link from "next/link"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { useInvitation } from "../api/use-invitation"
import EmailForm from "./email-form"

export default function Invitation({ ready }: { ready: boolean }) {
  const { loading, token, query } = useInvitation()
  const [sent, setSent] = useState("")
  if (sent && !token) return <>
    <h1>Periksa kotak masuk</h1>
    <p role="status">Buka tautan yang kami kirim ke <strong>{sent}</strong> untuk mengaktifkan akun dan langsung masuk ke silsilah.</p>
    <p>Belum menerima email? Periksa folder spam. Setelah satu menit, Anda bisa meminta tautan baru dengan email yang sama.</p>
    <Button variant="outline" nativeButton={false} render={<Link href="/" />}>Minta tautan masuk baru</Button>
  </>
  if (loading) return <p role="status">Memeriksa undangan…</p>
  if (query.isError) return <>
    <h1>Undangan belum bisa diperiksa</h1>
    <p role="alert">Periksa koneksi internet Anda, lalu coba lagi.</p>
    <Button onClick={() => void query.refetch()}>Coba lagi</Button>
  </>
  if (!token || query.data?.status !== "valid") return <>
    <h1>{!token ? "Tautan tidak lengkap" : query.data?.status === "expired"
      ? "Undangan kedaluwarsa" : "Undangan sudah digunakan atau tidak berlaku"}</h1>
    <p>{!token ? "Buka kembali tautan lengkap dari admin, termasuk bagian setelah tanda #."
      : query.data?.status === "expired" ? "Masa berlaku 48 jam sudah berakhir. Minta undangan baru ke admin keluarga."
        : "Jika sudah mengisi email, periksa kotak masuk atau minta tautan masuk baru. Jika belum, hubungi admin keluarga."}</p>
    <Button variant="outline" nativeButton={false} render={<Link href="/" />}>Masuk dengan email terdaftar</Button>
  </>
  return <>
    <h1>Selamat datang, {query.data.name}!</h1>
    <p>Anda diundang untuk bergabung dengan silsilah keluarga. Pilih email pribadi untuk masuk sekarang dan seterusnya.</p>
    <EmailForm key={token} invitation={{ token, onSent: email => {
      window.history.replaceState(window.history.state, "", "/undangan")
      setSent(email)
    } }} ready={ready} />
    <small>Undangan ini hanya untuk Anda dan berlaku 48 jam sejak dibuat.</small>
  </>
}
