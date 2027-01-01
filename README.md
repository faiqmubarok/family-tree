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

- **Usia**: kartu, profil dan daftar menampilkan perkiraan usia dari selisih
  tahun ini (WIB) atau tahun wafat dengan tahun lahir. Angka dapat berbeda
  satu tahun dari usia sebenarnya. Tahun lahir tetap bisa disimpulkan dari usia.
- **Menu akun → Preferensi sapaan**: pilih Sunda (awal), Jawa, atau Indonesia.
  Pilihan tersimpan per profil di peramban ini. Buka bagian sapaan di profil
  atau Cari hubungan untuk melihat variasi bahasa lain. Sapaan sepupu mengikuti
  usia masing-masing, bukan urutan orang tua. Jika usia belum bisa dibandingkan,
  gunakan nama panggilan atau nama profil. Untuk saudara kakek atau nenek,
  sapaan Jawa mengikuti urutan mereka (Mbah De atau Mbah Lik), atau Mbah jika
  urutannya belum diketahui. Sapaan juga mencakup sepupu orang tua, saudara
  buyut, keturunan sepupu, dan pasangan kerabat.
- **Statistik keluarga** di menu nama keluarga atau akun: lihat jumlah anggota, generasi, dan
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
  kecocokan tambahan, misalnya tahun lahir atau orang tua, admin dapat
  meninjau sebelum menyimpan. Pilih profil lama untuk menghubungkannya atau
  tetap buat profil terpisah jika orangnya berbeda. Nama yang sama diperbolehkan.
- **Urutan lahir**: admin bisa mengisi nomor atau mengosongkannya untuk menghitung
  otomatis berdasarkan tahun lahir anak kandung dari pasangan yang sama,
  termasuk yang telah wafat. Angka otomatis mengikuti data yang tercatat.
  Untuk kembar atau data yang belum lengkap, isi manual. Nomor yang sama atau
  bertentangan dengan tahun lahir ditandai saat mengedit.
- **Nama anggota yang wafat**: admin bisa memilih bin/binti dari ayah kandung,
  mengisi nama ayah tanpa membuat profil, atau menonaktifkan tambahan tersebut.
  Pratinjau dan profil memakai nama tampilan tanpa mengubah nama asli.
- **Foto profil**: pilih JPG, PNG atau WebP maksimal 2 MB. Periksa pratinjau
  persegi, lalu pilih **Atur foto** untuk memperbesar dan menggeser foto.
  Lingkaran menunjukkan area yang terlihat di pohon. **Terapkan** memperbarui
  pratinjau; foto baru diunggah saat anggota atau profil disimpan. Selama
  mengedit, pilih **Kembalikan foto awal** untuk membatalkan perubahan foto.
  Pemotongan hanya mengubah avatar. Ketuk foto di profil untuk membuka gambar
  utuh yang sudah dikompresi. Cubit, ketuk dua kali, gulir, atau gunakan tombol
  zoom, lalu geser gambar. Foto lama hanya tersedia dalam potongan sebelumnya.
- **Tahun lahir dan tanggal wafat**: isi tahun lahir empat digit atau kosongkan
  bila belum diketahui. Tanggal wafat lengkap tetap dapat dipilih melalui kalender.
  Kolom pendidikan menyediakan pilihan jenjang. Untuk nomor HP, pilih negara
  (default Indonesia) dan masukkan nomor lokal, misalnya `0812 3456 7890`.
  Nomor disimpan sebagai `+6281234567890`. Kolom ini boleh kosong.
  **Chat WhatsApp** di profil tersedia untuk anggota yang masih hidup dengan nomor HP valid.
- **Daftar**: buka profil, cari nama, atau edit tanpa meninggalkan daftar.
  Gabungkan filter jenis kelamin, status, generasi, usia, domisili, dan cabang.
  Generasi mengacu pada pohon penuh. Pengurutan usia menggunakan usia saat
  wafat bagi yang sudah wafat, tanda untuk perkiraan, dan menempatkan usia
  yang tidak diketahui di akhir. Filter daftar terpisah dari tampilan pohon.
  Gunakan **Opsi profil → Lihat di pohon** untuk memusatkan kanvas pada anggota itu.
- **Pohon**: tarik bidang kosong untuk menjelajah. Gulir atau cubit untuk zoom.
  Ketuk kartu untuk profil; gunakan `Ctrl/⌘ + K` untuk mencari. Di laptop,
  admin dapat menyeret kartu atau memakai tombol panah saat kartu fokus.
  Mode tangan mengunci posisi. **Rapikan silsilah** mengembalikan posisi otomatis.
  Anak diurutkan dari kiri ke kanan per pasangan orang tua kandung. Anak tanpa
  nomor yang pasti tampil setelah yang bernomor. Posisi hasil geser tetap berlaku
  sampai dirapikan dan bisa dipulihkan dengan **Urungkan**.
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
- **Ekspor → Ekspor silsilah** (admin): di HP buka menu nama keluarga.
  **Tampilan saat ini** mengikuti cabang, generasi, dan lipatan, termasuk kartu
  di luar layar. **Seluruh keluarga** mengabaikan filter. Foto dan usia opsional.
  Pratinjau memakai inisial. Berkas dibuat di browser.
  - **PDF Digital**: satu halaman mengikuti ukuran pohon. Perbesar untuk
    membaca nama dan garis vektor. Teks bisa dicari; nama yang sangat panjang
    bisa disingkat, karakter di luar font Plus Jakarta Sans diganti `?`.
  - **PDF Cetak**: A4/A3 mendatar. Jika diperlukan, dokumen memuat peta,
    indeks, dan halaman detail yang ditata ulang dengan rujukan antarcabang.
  - **Gambar PNG HD**: 2× atau 3×. Jika melebihi batas ukuran, unduh ZIP
    berisi peta ringkas dengan inisial dan gambar detail sesuai skala pilihan.
- **Cadangan JSON** khusus pemilik mencakup seluruh pohon aktif
  dan foto unggahan, tanpa akun atau riwayat. Pemulihan mengganti pohon aktif.
  Cadangan memuat data pribadi; simpan di tempat privat.
- **Menu akun → Profil saya → Edit profil saya**: anggota yang sudah masuk
  bisa memperbarui biodata dan foto profil yang terhubung ke undangannya.
  Email kontak dan tahun lahir hanya tersedia bagi pemilik profil, admin dan
  pemilik silsilah untuk pengelolaan. Untuk mengganti email login, pilih
  **Ganti email masuk** di menu akun.
- **Menu akun**: mode gelap, serta riwayat 100 perubahan terbaru dan kelola akses untuk admin.
  Perubahan pada anggota atau kolom berbeda digabung otomatis. Bila dua orang
  mengganti kolom yang sama, pilih data terbaru atau perubahan Anda untuk
  tiap kolom. **Batal** mempertahankan draf dan potongan foto di tab ini.
  Bila anggota sudah dihapus, salin isi draf sebelum menutup formulir.
  Undo/Redo hanya membalik operasi lokal yang masih aman. Memulihkan profil
  yang dihapus tidak mengembalikan akses masuknya.

## Kolaborasi dan sinkronisasi

`PATCH /api/family` dan `PATCH /api/profile` menerima satu operasi. Server
memeriksa akses dan nilai awal di bawah `SELECT FOR UPDATE`, kemudian
menyimpan JSONB, revisi dan riwayat dalam satu transaksi. Perubahan tanpa
selisih tidak menambah revisi. PUT versi lama dan pemulihan cadangan tetap
memerlukan revisi persis sama. Jika pemulihan ditolak, tinjau pohon terbaru
sebelum membuka kembali menu pemulihan. Unggahan yang dilepas atau batal
tetap tersimpan; jangan membersihkan foto yang masih dibutuhkan Undo.

Tanpa konfigurasi tambahan, tab aktif memeriksa `GET /api/family/revision?id=family`
setiap 60 detik. Titik di menu nama keluarga menunjukkan status sinkronisasi.
Saat offline atau tab disembunyikan, polling berhenti. Saat kembali, aplikasi
memeriksa revisi dan mengambil pohon hanya jika ada perubahan. Draf dan
riwayat lokal tidak bertahan jika halaman dimuat ulang.

### Mengaktifkan Realtime privat (opsional, perlu persetujuan)

1. Tinjau `prisma/migrations/20261230000000_family_realtime/migration.sql`.
   Terapkan lewat alur migrasi Prisma **setelah persetujuan** di proyek uji
   dahulu. PostgreSQL biasa tanpa skema `realtime` melewati blok ini.
   Fungsi privat hanya memeriksa keanggotaan dan sesi. Jangan menambahkan
   `akar_private` ke skema Data API. Pastikan tidak ada policy permisif lain
   untuk topik keluarga. Di pengaturan Realtime, nonaktifkan **Allow public
   access** setelah memeriksa dampaknya terhadap aplikasi lain di proyek.
2. Dengan persetujuan pemilik, gunakan kunci penandatanganan **ES256/P-256**
   yang diimpor dan dipercaya proyek Supabase Auth. Untuk instalasi baru,
   buat kunci dengan `npx supabase gen signing-key --algorithm ES256` dan
   arahkan stdout ke berkas privat di luar repositori (izin `0600`). Jika
   sudah ada kunci khusus, gunakan berkas tersebut. Impor JWK lewat
   **JWT Signing Keys → Create standby key → Import**. Cocokkan `kid` dan kunci
   publik di `/auth/v1/.well-known/jwks.json`. Perhatikan cache JWKS saat
   rotasi. Jangan mengganti kunci login aktif sembarangan. Kunci privat ini
   sangat sensitif karena dipercaya proyek, bukan hanya oleh Realtime.
3. Hanya di server, isi `AKAR_REALTIME_JWK` dengan isi JSON privat satu baris
   dari Supabase CLI dan `AKAR_REALTIME_ENABLED=true`. Alternatif untuk kunci
   yang sudah tersedia sebagai PEM: gunakan `AKAR_REALTIME_KID` dan
   `AKAR_REALTIME_PRIVATE_KEY` (PEM PKCS#8, baris baru atau `\n`) tanpa JWK.
   Gunakan `SUPABASE_PUBLISHABLE_KEY` yang sudah ada. Jangan gunakan
   `NEXT_PUBLIC_` untuk konfigurasi ini. Mulai ulang aplikasi dan buka tab baru.
   Jika konfigurasi kosong atau tidak cocok, aplikasi memakai polling.
4. `POST /api/realtime/token` memeriksa sesi HTTP-only dan menerbitkan JWT
   terpisah selama 5 menit dengan subjek acak, cakupan `family:family` dan
   pengikat sesi. Token hanya di memori, diperbarui 1 menit sebelum kedaluwarsa.
   Browser hanya menerima `family-updated`. Trigger memanggil `realtime.send`
   dengan `{revision}`; Supabase dapat menambahkan UUID pesan `id`. Semua
   data keluarga tetap diambil dari API login. Policy Realtime di-cache
   hingga otorisasi ulang. Setelah akses dicabut, API langsung menolak sesi;
   koneksi lama dapat menerima nomor revisi sampai token diperbarui/kedaluwarsa.
   Keluar dari akun menutup koneksi tab lain di browser yang sama melalui
   `BroadcastChannel` lokal dengan satu pesan `logout`, tanpa data keluarga.
5. Uji penerimaan dan penolakan dengan `tests/realtime-staging.sql` **hanya di
   Supabase uji berisi data fiktif** setelah migrasi disetujui. Sambungkan
   klien dahulu agar partisi pesan tersedia. Uji juga dua akun di browser:
   simpan sekali, amati satu pesan privat setelah commit dan tidak ada pesan
   setelah rollback. Cabut akses akun kedua; pastikan API dan subscribe baru
   ditolak. Periksa log `WarnSendingBroadcastMessage` jika notifikasi hilang.
   Broadcast bersifat best-effort: jika transaksi berhasil tetapi notifikasi
   gagal, cek saat tab aktif kembali atau reconnect akan mengejar revisi.

Satu tab menggunakan satu channel, tanpa Presence. Saat tersambung, polling
berkala berhenti. Acuan paket Free: [200 koneksi bersamaan dan 100 pesan/detik](https://supabase.com/docs/guides/realtime/quotas),
[2 juta pesan/bulan](https://supabase.com/docs/guides/realtime/pricing) termasuk pengiriman
ke pelanggan, [5 GB egress tidak di-cache](https://supabase.com/pricing), dan
[1 juta invocation Vercel Hobby](https://vercel.com/docs/plans/hobby). Jumlah
anggota bukan jumlah tab bersamaan. Pantau pemakaian; satu tab fallback aktif
memerlukan sekitar 60 pemeriksaan per jam. Lihat juga [Broadcast](https://supabase.com/docs/guides/realtime/broadcast),
[otorisasi](https://supabase.com/docs/guides/realtime/authorization), dan
[kunci JWT](https://supabase.com/docs/guides/auth/signing-keys).

### Uji ekspor lokal

`npm test` mencakup tata letak, pembagian halaman, dan pembuatan PDF. Setelah
`npm run build`, jalankan `npx tsx tests/export.browser.ts` dengan Chromium
Playwright tersedia untuk menguji unduhan dialog menggunakan data fiktif tanpa
koneksi database. Atur `EXPORT_TEST_DIR` ke direktori lokal untuk menyimpan contoh hasil.

### Uji kolaborasi lokal

Gunakan database tersendiri `akar_collab_test_…` di `127.0.0.1` dengan skema
lokal yang sudah tersedia dan **tanpa variabel koneksi Supabase**. Gunakan
`AKAR_LOCAL_ADMIN=true`, `AKAR_FAMILY_NAME="Uji Fiktif"` saat seed, lalu
buat pemilik fiktif dengan email `test@example.org` dari halaman kosong.
Pastikan judul pohon persis `Uji Fiktif`. Kedua uji berikut menulis data
fiktif di database uji. Ekspor `DATABASE_URL` lokal di shell untuk uji PostgreSQL.

```sh
npx tsx --test tests/collaboration.postgres.ts
npm run dev -- -p 3127
# Di terminal kedua, dengan Chromium Playwright tersedia:
npx tsx tests/collaboration.browser.ts
```

Playwright memakai dua konteks Chromium, API lokal, dan simulasi server
WebSocket di konteks kedua. `tests/realtime-local.sql` dapat dijalankan
dengan `psql -X -d akar_realtime_fixture -f tests/realtime-local.sql`
di klaster PostgreSQL lokal khusus uji yang kosong lewat Unix socket. Uji
ini memakai RLS PostgreSQL asli dengan tiruan `realtime.send`, tanpa jaringan.
Untuk uji manual, buka dua jendela sebelum
menyimpan, tambahkan dua nama berbeda, lalu urungkan di jendela pertama.
Pastikan nama kedua tetap ada. Edit domisili orang yang sama dengan nilai
berbeda dan coba **Batal**, lalu **Simpan pilihan**. Ulangi sambil menyiapkan
foto dan memutus WebSocket; periksa polling serta draf setelah 60 detik.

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

Migrasi `20261231000000_birth_year_only` menghapus tempat lahir serta hari
dan bulan kelahiran secara permanen dari pohon aktif. Rilis aplikasi yang
mendukung format baru sebelum menerapkan migrasi. Versi lama yang mengharuskan
tempat lahir tidak dapat membaca pohon sesudah migrasi. Pemulihan cadangan
lama menyaring data tersebut sebelum penyimpanan. Berkas cadangan terdahulu
dan salinan dari penyedia layanan memiliki masa simpan masing-masing.

PostgreSQL menyimpan graf, koordinat dan versi tiap pohon sebagai JSONB di
`Family`. Penulisan revisi dan pencatatan perubahan atomik. Foto unggahan
berupa WebP di bucket privat `akar-photos`, dengan referensi di `Photo`.
Dalam mode lokal, berkas disimpan di `Photo.content`. Foto disajikan melalui
endpoint terautentikasi; batas masukan 2 MB, JPG/PNG/WebP. Server mengubah
foto menjadi dua WebP: avatar hingga 256 × 256 (20 KB) dan foto utuh hingga
1280 piksel di sisi terpanjang (180 KB). Resolusi dan kualitas diturunkan bila
perlu. Pohon hanya meminta avatar. Cadangan JSON memuat kedua versi. Foto yang
dilepas tetap disimpan agar undo dapat mengembalikannya.

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm start
```
