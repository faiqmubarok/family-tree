import { authReady } from "@/lib/supabase";
import EmailForm from "./email-form";
import LoginCallback from "./login-callback";

export default function Welcome({
  invitation = false,
  status,
}: {
  invitation?: boolean;
  status?: string;
}) {
  return (
    <main className="welcome">
      <section className="signin">
        <div className="brand">
          <span />
          Akar
        </div>
        <h1>{invitation ? "Undangan keluarga" : process.env.AKAR_FAMILY_NAME || "Silsilah Keluarga"}</h1>
        <p>
          {invitation
            ? "Gunakan email pribadi untuk mengaktifkan akses Anda ke silsilah keluarga."
            : "Masukkan email yang terdaftar untuk membuka silsilah keluarga."}
        </p>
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
          {!invitation && <LoginCallback expected={status === "confirm"} />}
          {status !== "confirm" && <EmailForm invitation={invitation} ready={authReady} />}
        <small>
          {invitation
            ? "Undangan ini hanya berlaku untuk satu orang."
            : "Belum terdaftar? Minta undangan ke admin keluarga."}
        </small>
      </section>
    </main>
  );
}
