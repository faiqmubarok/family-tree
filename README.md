# Satu Keluarga - Silsilah Keluarga

Web internal untuk satu keluarga besar. Next.js, React Flow, PostgreSQL,
Prisma, Supabase Auth dan Storage, TanStack Query, React Hook Form, Zod dan shadcn/ui.

## Di laptop ini

Jalankan `npm run dev`, buka [Satu Keluarga](http://127.0.0.1:3000), lalu masukkan
email yang terdaftar. Jika `SUPABASE_DATABASE_URL` terisi, aplikasi membaca
dan menulis langsung ke Supabase. PostgreSQL lokal boleh dimatikan.

## Instalasi baru

Gunakan Node.js 22.12+ dan PostgreSQL 15+.

1. Jalankan `npm ci`. Untuk instalasi baru, salin `.env.example` ke `.env`.
2. Isi `SUPABASE_DATABASE_URL` untuk aplikasi dan `SUPABASE_DIRECT_URL`
   untuk migrasi. Gunakan URL dari proyek di `lib/project.ts`. Koneksi
   langsung memakai pengguna `postgres` dan host `db.<ref>.supabase.co`.
   Session pooler memakai `postgres.<ref>` dan host pooler. Untuk migrasi
   gunakan port 5432. Sertifikat CA untuk koneksi langsung berasal dari
   [Supabase](https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt).
3. Isi `SUPABASE_PUBLISHABLE_KEY` dan `SUPABASE_SECRET_KEY` di server.
   Gunakan `AKAR_LOCAL_ADMIN=false`. Untuk produksi, isi `AKAR_SITE_URL`
   dengan origin HTTPS aplikasi.
4. Atur `AKAR_MIGRATE_TARGET=supabase` untuk menjalankan Prisma CLI terhadap
   Supabase. Periksa dengan `npx prisma migrate status`. Untuk database yang
   sudah terisi, langsung jalankan `npm run dev`.

### Impor pertama dari PostgreSQL lokal

`DATABASE_URL` menunjuk ke database sumber lokal, bukan URL Supabase.
Hentikan penyuntingan, buat cadangan `pg_dump -Fc`, pastikan pendaftaran
publik Supabase Auth nonaktif, lalu jalankan `npm run db:publish` sekali
untuk tujuan kosong. Skrip menerapkan migrasi Prisma, menyiapkan bucket
privat `akar-photos`, menyalin dan memeriksa data. Impor ini khusus satu
pohon `family` dengan satu pemilik dan tanpa sesi atau undangan tautan aktif.

Untuk database lokal baru, kosongkan variabel Supabase, set
`AKAR_MIGRATE_TARGET=local`, buat `akar_family` lalu jalankan `npm run db:setup`.
`AKAR_LOCAL_ADMIN=true` hanya berlaku di localhost dalam mode pengembangan
tanpa Supabase.

## Penggunaan

- **Nama keluarga**: pindah pohon, ganti nama, lihat statistik dan ulang tahun.
  Angka di samping nama keluarga menunjukkan jumlah yang berulang tahun hari ini.
- **Ulang tahun & statistik → Ulang tahun** di menu nama keluarga atau akun: lihat ulang tahun
  hari ini (WIB), 7 hari ke depan, dan kalender tahunan. Hanya anggota yang
  masih hidup dengan tanggal lahir lengkap yang muncul. **Kirim ucapan**
  membuka draf di WhatsApp pribadi Anda. Periksa dan kirim sendiri, atau
  gunakan **Salin ucapan** bila nomor HP kerabat tidak tersedia. Sapaan mengikuti
  hubungan dengan profil Anda: Uwa untuk kakak orang tua, Om/Tante untuk adiknya,
  Kak/Dek untuk saudara atau sepupu. Jika hubungan atau urutan usia tidak bisa
  dipastikan, aplikasi memakai ucapan netral.
- **Ulang tahun & statistik → Statistik**: lihat jumlah anggota, generasi, dan
  anggota yang sudah wafat. Di **Kelengkapan data** (admin), pilih kategori yang belum lengkap
  untuk membuka daftar anggota terkait. Domisili dihitung untuk anggota yang
  masih hidup, tanggal wafat untuk yang sudah wafat, dan tanggal yang hanya
  berisi tahun dianggap belum lengkap.
- **Tambah anggota**: isi nama, lalu pilih kerabat dan jenis hubungan bila ada.
  Dari kartu, **Tambah kerabat** sudah memilih orang tersebut sebagai acuan.
  Pilih anggota yang sudah ada untuk menyambung dua cabang. Hubungan anak dan
  pasangan dicatat terpisah: pilih orang tua kedua saat menambah anak pasangan.
  Tambahkan relasi angkat/tiri secara eksplisit bila diperlukan. Untuk mengubah
  hubungan, lepas tautannya dari profil, lalu hubungkan ulang.
- **Nama serupa**: periksa profil yang disarankan saat mengetik. Jika ada
  kecocokan tambahan, misalnya tanggal lahir atau orang tua, admin dapat
  meninjau sebelum menyimpan. Pilih profil lama untuk menghubungkannya atau
  tetap buat profil terpisah jika orangnya berbeda. Nama yang sama diperbolehkan.
- **Foto profil**: pilih JPG, PNG atau WebP maksimal 2 MB. Periksa pratinjau
  persegi, lalu pilih **Atur foto** untuk memperbesar dan menggeser foto.
  Lingkaran menunjukkan area yang terlihat di pohon. **Terapkan** memperbarui
  pratinjau; foto baru diunggah saat anggota atau profil disimpan. Selama
  mengedit, pilih **Kembalikan foto awal** untuk membatalkan perubahan foto.
- **Tanggal lahir dan wafat**: pilih tahun dan bulan di atas kalender, lalu
  pilih tanggal. Gunakan tombol **Hanya tahun** bila tanggal tidak diketahui.
  Kolom pendidikan menyediakan pilihan jenjang. Untuk nomor HP, pilih negara
  (default Indonesia) dan masukkan nomor lokal, misalnya `0812 3456 7890`.
  Nomor disimpan sebagai `+6281234567890`. Kolom ini boleh kosong.
  **Chat WhatsApp** di profil tersedia untuk anggota yang masih hidup dengan nomor HP valid.
- **Daftar**: buka profil, cari nama, atau edit tanpa meninggalkan daftar.
  Gabungkan filter jenis kelamin, status, generasi, usia, domisili, dan cabang.
  Generasi mengacu pada pohon penuh. Pengurutan usia menggunakan usia saat
  wafat bagi yang sudah wafat, tanda ± untuk perkiraan, dan menempatkan usia
  yang tidak diketahui di akhir. Filter daftar terpisah dari tampilan pohon.
  Gunakan **Opsi profil → Lihat di pohon** untuk memusatkan kanvas pada anggota itu.
- **Pohon**: tarik bidang kosong untuk menjelajah. Gulir atau cubit untuk zoom.
  Ketuk kartu untuk profil; gunakan `Ctrl/⌘ + K` untuk mencari. Di laptop,
  admin dapat menyeret kartu atau memakai tombol panah saat kartu fokus.
  Mode tangan mengunci posisi. Alat paling kanan merapikan posisi otomatis.
  Undo/redo berlaku untuk 30 perubahan terakhir dalam sesi halaman.
- **HP**: geser di mana saja untuk menjelajahi pohon, termasuk di atas kartu.
  Cubit untuk memperbesar atau memperkecil. Gunakan **Muat seluruh pohon**
  untuk melihat seluruh susunan, atau lipat cabang dan filter generasi.
- **Fokus cabang keluarga**: pohon dibuka dengan semua generasi. Pilih
  **Semua cabang** di laptop, menu filter di HP, atau buka profil orang tua.
  Pilih keturunan satu orang atau anak bersama satu pasangan. Pasangan anak
  ikut terlihat tanpa membawa keluarga asalnya. Filter generasi dihitung dari
  akar cabang. Panah kembali memulihkan posisi, zoom dan lipatan sebelumnya.
  Tombol × menampilkan seluruh keluarga. Penataan posisi hanya tersedia pada
  pohon lengkap. Pencarian dan Daftar tetap mencakup seluruh keluarga.
- **Cari hubungan**: pilih dua nama. Hasil menjelaskan siapa anggota kedua bagi
  anggota pertama. Gunakan **Tukar posisi** untuk melihat arah sebaliknya.
  **Lihat jalur di pohon** menyorot anggota yang menghubungkan keduanya.
  Aplikasi mengutamakan relasi langsung, lalu leluhur kandung bersama terdekat,
  kemudian jalur lain yang tercatat. Profil kerabat otomatis menunjukkan
  hubungan dengan Anda jika akun terhubung ke profil. **Lihat hubungan** akan
  keluar dari fokus cabang bila jalur melewati anggota di luar cabang.
- **Ekspor**: PNG dan cetak/PDF mengikuti pohon yang ditampilkan. Di HP,
  buka menu nama keluarga. Cadangan JSON admin mencakup seluruh pohon aktif
  dan foto unggahan, tanpa akun atau riwayat. Pemulihan mengganti pohon aktif.
  Cadangan memuat data pribadi; simpan di tempat privat.
- **Menu akun → Profil saya → Edit profil saya**: anggota yang sudah masuk
  bisa memperbarui biodata dan foto profil yang terhubung ke undangannya.
  Email kontak terlihat oleh keluarga. Untuk mengganti email login, pilih
  **Ganti email masuk** di menu akun.
- **Menu akun**: mode gelap, serta riwayat 100 perubahan terbaru dan kelola akses untuk admin.
  Bila dua orang menyimpan revisi berbeda, perubahan yang kedaluwarsa ditolak.
  Muat ulang sebelum mengulangi perubahan.

## Login email untuk undangan

Di Supabase Auth, nonaktifkan pendaftaran publik dan izinkan URL
`<AKAR_SITE_URL>/auth/confirm` untuk pengalihan. Email login dan undangan
mendukung tautan bawaan `{{ .ConfirmationURL }}` maupun tautan khusus
`{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=email`.
Untuk perubahan email gunakan `type=email_change`.
Pemilik mengelola undangan lewat **Menu akun → Kelola akses**.

Untuk WhatsApp, pilih profil lalu **Opsi profil → Undangan & akses → Buat tautan pribadi →
Bagikan via WhatsApp**. Penerima membuka tautan lengkap `/undangan#…` dalam
48 jam, memilih dan memeriksa email sendiri, lalu membuka tautan aktivasi di
email. Membuka halaman saja belum memakai undangan. Membuat undangan lain
untuk profil yang sama menggantikan undangan sebelumnya. **Salin tautan profil**
hanya untuk orang yang sudah punya akses.

Setelah logo tersedia di `https://satukeluarga.web.id/brand.png`, buka `supabase/email-preview.html` di
browser. Pilih **Magic Link**, **Invite user**, atau **Change Email Address**.
Salin subjek dan HTML ke template yang sama di **Supabase → Authentication →
Email → Templates**, lalu simpan. Tombol **Salin HTML** menyertakan variabel
Supabase; tombol dalam pratinjau hanya contoh. Resend mengirim melalui SMTP.

Alamat email di profil silsilah saja tidak memberikan akses.

## Penyimpanan dan verifikasi

PostgreSQL menyimpan graf, koordinat dan versi tiap pohon sebagai JSONB di
`Family`. Penulisan revisi dan pencatatan perubahan atomik. Foto unggahan
berupa WebP di bucket privat `akar-photos`, dengan referensi di `Photo`.
Dalam mode lokal, berkas disimpan di `Photo.content`. Foto disajikan melalui
endpoint terautentikasi; batas masukan 2 MB, JPG/PNG/WebP. Server mengubah
foto menjadi WebP 512 × 512 piksel sebelum menyimpannya. Foto yang
dilepas tetap disimpan agar undo dapat mengembalikannya.

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm start
```
