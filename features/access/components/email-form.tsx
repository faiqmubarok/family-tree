"use client"

import { useState } from "react"
import Link from "next/link"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { MailCheck, ArrowRight } from "lucide-react"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { sendEmail, updateEmail } from "../api/auth"
import { changeEmailSchema } from "../data/access-validation"

type Props = { invitation?: boolean; current?: string; ready?: boolean }
export default function EmailForm({ invitation, current, ready = true }: Props) {
  const [sent, setSent] = useState("")
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({
    defaultValues: { email: "" }, resolver: zodResolver(changeEmailSchema),
  })
  if (sent) return <div className="email-state" role="status">
    <MailCheck />
    <strong>Periksa kotak masuk</strong>
    <p>{current ? `Konfirmasikan perubahan di ${current} dan ${sent}.`
      : `Jika alamat terdaftar, buka tautan yang dikirim ke ${sent} untuk masuk.`}</p>
    {!current && <Button variant="outline" nativeButton={false} render={<Link href="/" />}>Kembali ke halaman masuk</Button>}
  </div>
  return <form className="email-form" noValidate onSubmit={handleSubmit(async ({ email }) => {
    try {
      if (current) await updateEmail(email)
      else {
        const token = invitation && location.hash ? location.hash.slice(1) : undefined
        if (invitation && !token) throw new Error("Tautan undangan tidak lengkap. Buka kembali tautan dari admin.")
        await sendEmail(email, token)
        if (token) window.history.replaceState(null, "", "/undangan")
      }
      setSent(email)
    } catch (error) {
      setError("root", { message: error instanceof Error ? error.message : "Email gagal dikirim." })
    }
  })}>
    {current && <p>Akun Anda terhubung ke {current}. Konfirmasikan di kedua alamat untuk menyelesaikan perubahan.</p>}
    <Field data-invalid={!!errors.email}>
      <FieldLabel htmlFor="login-email">{current ? "Email baru" : "Alamat email"}</FieldLabel>
      <Input id="login-email" type="email" autoComplete="email" placeholder="nama@email.com"
        aria-invalid={!!errors.email} {...register("email")} />
      <FieldError>{errors.email?.message || errors.root?.message}</FieldError>
    </Field>
    <Button type="submit" disabled={isSubmitting || !ready}>
      {isSubmitting ? "Mengirim..." : current ? "Kirim verifikasi" : "Kirim tautan masuk"}<ArrowRight data-icon="inline-end" />
    </Button>
    {!ready && <small>Pengiriman email belum dikonfigurasi. Hubungi pemilik keluarga.</small>}
  </form>
}
