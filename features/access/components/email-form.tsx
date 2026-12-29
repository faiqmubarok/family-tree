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

type Props = { invitation?: { token: string; onSent: (email: string) => void }; current?: string; ready?: boolean }
export default function EmailForm({ invitation, current, ready = true }: Props) {
  const [sent, setSent] = useState("")
  const [review, setReview] = useState("")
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
      else if (invitation) {
        if (review !== email) return setReview(email)
        await sendEmail(email, invitation.token)
        return invitation.onSent(email)
      } else await sendEmail(email)
      setSent(email)
    } catch (error) {
      setReview("")
      setError("root", { message: error instanceof Error ? error.message : "Email gagal dikirim." })
    }
  })}>
    {current && <p>Akun Anda terhubung ke {current}. Konfirmasikan di kedua alamat untuk menyelesaikan perubahan.</p>}
    {review && <p role="status">Pastikan alamat ini benar. Setelah tautan dikirim, undangan pribadi ini tidak bisa dipakai lagi.</p>}
    <Field data-invalid={!!errors.email}>
      <FieldLabel htmlFor="login-email">{current ? "Email baru" : invitation ? "Email pribadi Anda" : "Alamat email"}</FieldLabel>
      <Input id="login-email" type="email" autoComplete="email" placeholder="nama@email.com" readOnly={!!review}
        aria-invalid={!!errors.email} {...register("email")} />
      <FieldError>{errors.email?.message || errors.root?.message}</FieldError>
    </Field>
    <Button type="submit" disabled={isSubmitting || !ready}>
      {isSubmitting ? "Mengirim..." : current ? "Kirim verifikasi" : invitation
        ? review ? "Kirim tautan aktivasi" : "Aktifkan akun saya" : "Kirim tautan masuk"}<ArrowRight data-icon="inline-end" />
    </Button>
    {review && <Button type="button" variant="outline" disabled={isSubmitting} onClick={() => setReview("")}>Perbaiki email</Button>}
    {!ready && <small>Pengiriman email belum dikonfigurasi. Hubungi pemilik keluarga.</small>}
  </form>
}
