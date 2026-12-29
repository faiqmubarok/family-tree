import { authReady } from "@/lib/supabase";
import { Brand } from "@/components/brand";
import EmailForm from "./email-form";
import LoginCallback from "./login-callback";

export default function Welcome({
  status,
}: {
  status?: string;
}) {
  return (
    <main className="welcome">
      <section className="signin">
        <Brand />
        <h1>{process.env.AKAR_FAMILY_NAME || "Silsilah Keluarga"}</h1>
        <p>Masukkan email yang terdaftar untuk membuka silsilah keluarga.</p>
        {status === "invalid" && (
          <p role="alert">
            Tautan sudah dipakai atau tidak valid. Minta tautan baru untuk masuk.
          </p>
        )}
        {status === "unavailable" && (
          <p role="alert">Verifikasi gagal. Periksa koneksi lalu minta tautan baru.</p>
        )}
        {status === "pending" && (
          <p role="status">
            Konfirmasikan juga tautan di alamat email satunya.
          </p>
        )}
        <LoginCallback expected={status === "confirm"} />
        {status !== "confirm" && <EmailForm ready={authReady} />}
        <small>Belum terdaftar? Minta undangan ke admin keluarga.</small>
      </section>
    </main>
  );
}
