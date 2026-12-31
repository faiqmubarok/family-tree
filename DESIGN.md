---
name: Satu Keluarga
description: Silsilah keluarga di kanvas bertitik yang bisa digeser dan diperbesar.
colors:
  primary: "#08795e"
  primary-foreground: "oklch(0.985 0 0)"
  ring: "#0d926d"
  accent: "#e0f5ed"
  accent-foreground: "#056348"
  pink: "#e96582"
  blue: "#438ee3"
  destructive: "oklch(0.577 0.245 27.325)"
  canvas: "#f6f9f8"
  dots: "#cdd9d6"
  card: "oklch(1 0 0)"
  foreground: "#192825"
  muted-foreground: "#5b6967"
  muted: "#f2f5f4"
  wire: "#93aaa6"
  border: "#dee5e3"
  input: "#d5dfdc"
typography:
  heading: { fontFamily: "Plus Jakarta Sans Variable, sans-serif", fontSize: "24px", fontWeight: 700 }
  profile: { fontFamily: "Plus Jakarta Sans Variable, sans-serif", fontSize: "22px", fontWeight: 720 }
  dialog: { fontFamily: "Plus Jakarta Sans Variable, sans-serif", fontSize: "19px", fontWeight: 720, letterSpacing: "-0.025em" }
  name: { fontFamily: "Plus Jakarta Sans Variable, sans-serif", fontSize: "16px", fontWeight: 720, lineHeight: "23px", letterSpacing: "-0.025em" }
  name-mobile: { fontFamily: "Plus Jakarta Sans Variable, sans-serif", fontSize: "18px", fontWeight: 720, lineHeight: "23px", letterSpacing: "-0.025em" }
  body: { fontFamily: "Plus Jakarta Sans Variable, sans-serif", fontSize: "14px", fontWeight: 400 }
  years: { fontFamily: "Plus Jakarta Sans Variable, sans-serif", fontSize: "14px", fontWeight: 500, lineHeight: "20px" }
  years-mobile: { fontFamily: "Plus Jakarta Sans Variable, sans-serif", fontSize: "16px", fontWeight: 500, lineHeight: "20px" }
  button: { fontFamily: "Plus Jakarta Sans Variable, sans-serif", fontSize: "14px", fontWeight: 650 }
  mine: { fontFamily: "Plus Jakarta Sans Variable, sans-serif", fontSize: "12px", fontWeight: 700 }
rounded:
  md: "8px"
  field: "9px"
  lg: "10px"
  search: "12px"
  dock: "13px"
  person: "16px"
  panel: "20px"
  circle: "50%"
spacing:
  dock: "5px"
  row-gap: "12px"
  grid: "22px"
  edge: "26px"
  edge-compact: "18px"
  edge-mobile: "12px"
  pair-gap: "68px"
  row: "236px"
components:
  person:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    typography: "{typography.name}"
    rounded: "{rounded.person}"
    width: "172px"
    height: "154px"
    padding: "12px 9px"
  portrait: { backgroundColor: "{colors.accent}", textColor: "{colors.accent-foreground}", rounded: "{rounded.circle}", size: "74px" }
  mine: { backgroundColor: "{colors.primary}", textColor: "{colors.primary-foreground}", typography: "{typography.mine}", rounded: "{rounded.panel}", padding: "2px 12px 3px" }
  pair-mark: { backgroundColor: "{colors.card}", textColor: "{colors.pink}", rounded: "{rounded.circle}", size: "34px" }
  dock: { backgroundColor: "{colors.card}", rounded: "{rounded.dock}", padding: "{spacing.dock}" }
  view-active: { backgroundColor: "{colors.accent}", textColor: "{colors.primary}", rounded: "{rounded.md}", height: "36px", padding: "0 14px" }
  button-primary: { backgroundColor: "{colors.primary}", textColor: "{colors.primary-foreground}", typography: "{typography.button}", rounded: "{rounded.lg}", height: "40px", padding: "0 15px" }
  button-outline: { backgroundColor: "{colors.card}", textColor: "{colors.foreground}", typography: "{typography.button}", rounded: "{rounded.lg}", height: "40px", padding: "0 15px" }
  button-ghost: { textColor: "{colors.foreground}", rounded: "{rounded.md}", size: "38px", padding: "0" }
  button-destructive: { textColor: "{colors.destructive}", typography: "{typography.button}", rounded: "{rounded.lg}", height: "40px", padding: "0 15px" }
  search: { backgroundColor: "{colors.canvas}", textColor: "{colors.foreground}", rounded: "{rounded.search}", height: "43px", padding: "0 12px 0 14px" }
  input: { textColor: "{colors.foreground}", rounded: "{rounded.field}", height: "42px", padding: "4px 11px" }
---

# Design System: Satu Keluarga

## Overview

**Creative North Star: "Kanvas potret keluarga"**

Wajah menjadi pintu masuk ke silsilah. Di atas bidang terang bertitik, setiap kartu putih memuat satu potret, nama dan tahun. Garis di belakang kartu mengantar mata dari pasangan ke anak.

Saat pohon bergeser atau membesar, alat tetap di tepi layar. Admin bisa menyusun beberapa generasi sekaligus di laptop. Di HP, keluarga bisa menjelajahi seluruh kanvas dengan geser dan cubit.

**Key Characteristics:**
- Potret bulat, nama tebal, tahun lebih ringan.
- Simpul hati di antara pasangan, siku lembut pada garis keturunan.
- Hijau menandai tindakan utama, pilihan dan jalur yang ditelusuri.

## Colors

Palet terang memadukan putih dan abu kehijauan agar warna foto tetap menonjol.

### Primary
- **Hijau daun** (`primary`) untuk tombol utama, alat aktif dan jalur. **Hijau fokus** (`ring`) membingkai pilihan. **Mint** (`accent`) menjadi latar tampilan terpilih dan inisial berwarna hijau tua.

### Secondary
- **Merah muda** (`pink`) untuk hati dan lencana perempuan; **biru** (`blue`) untuk lencana laki-laki. **Merah peringatan** (`destructive`) menandai kesalahan dan konfirmasi tindakan yang menghapus atau mengganti data.

### Neutral
- **Kabut** (`canvas`, `dots`) di belakang kartu putih. **Tinta** (`foreground`) untuk nama, abu gelap (`muted-foreground`) untuk tahun, dan abu hijau (`wire`) untuk garis keluarga.
- Mode gelap **Graphite + Soft Emerald** memakai kanvas `#141416`, bilah atas `#202023`, kartu `#303034` dan garis keluarga `#7a7a85`. Nama `#f5f5f6` dan tahun `#c0c0ca` terbaca di atas kartu. Inisial dan latar saat ditunjuk memakai abu netral. Hijau `#72d6ac` menandai tindakan utama, fokus, pilihan, label “Anda” dan jalur hubungan.

**The Jejak Hijau Rule.** Saat dua kerabat dihubungkan, tebalkan jalurnya dari 2,2 menjadi 3,5 px. Di luar jalur, mode terang meredupkan seluruh kartu ke opasitas 58%. Mode gelap meredupkan potret ke 55% dan memakai warna khusus untuk kartu (`#222225`), nama (`#b8b8c0`) serta tahun (`#a0a0a9`) agar teks tetap terbaca.

## Typography

Plus Jakarta Sans Variable, dengan cadangan sans-serif, mengandalkan perbedaan bobot pada ukuran yang berdekatan. Ukuran kartu diukur sebelum zoom.

- **Identitas:** logo lengkap `brand.png` pada halaman masuk dan undangan (lebar 202 px), email (168 px), serta bilah atas (148 atau 134 px). Pada lebar ≤970 px, bilah atas memakai simbol `brand-mark.png` (54 atau 46 px). Keduanya dipangkas dari WebP asli di `public/` dengan proporsi tetap.
- **Judul:** judul daftar 24/700, nama profil 22/720, judul dialog 19/720 (px/bobot).
- **Kartu:** nama satu baris 16/23 px, bobot 720; tahun 14/20 px, bobot 500. Pada lebar ≤700 px ukuran huruf naik menjadi 18 dan 16 px dengan tinggi baris tetap.
- **Kontrol:** teks dasar 14 px, tombol berbobot 650, penanda “Anda” 12 px tebal. Persentase zoom memakai angka tabular.

## Layout

Ruang kerja setinggi layar (100dvh). Di laptop, bilah atas 76 px menempatkan pencarian di tengah. Tampilan dan filter berada di kiri atas, pencarian hubungan di kanan. Zoom, alat admin dan peta mini menempati kiri, tengah dan kanan bawah.

Pada zoom 100%, jarak titik 22 px. Susunan pohon standar menyisakan 68 px di antara pasangan dan 236 px dari awal satu baris generasi ke baris berikutnya. Jarak antarcabang 34 px, atau 88 px bila ada keturunan lanjutan.

Tepi kanvas menyempit dari 26 ke 18 px pada ≤1150 px. Pada ≤970 px sebagian label menjadi ikon; pada ≤800 px pencarian dibuka lewat ikon dan peta mini menghilang. Pada ≤700 px bilah atas menjadi 64 px, tepi 12 px, dan profil terbuka dari bawah. Geseran di atas kartu ikut menggeser kanvas. Tabel Daftar menjadi baris ringkas berisi potret, nama, tahun dan domisili. Pada ≤374 px formulir menjadi satu kolom.

## Elevation & Depth

Garis berada di bawah kartu. Bayangan tipis memisahkan kertas dari titik dan menjaga alat tetap terlihat saat pohon bergeser.

**Shadow Vocabulary**
- `--paper` (kartu): `0 2px 3px #142e2609, 0 5px 13px #142e2608, 0 0 0 1px #233d321c`.
- `--lift` (alat, hasil pencarian, peta mini): `0 1px 3px #0f332411, 0 4px 10px #0f332407, 0 0 0 1px #172e2412`.

## Shapes

Potret berbentuk lingkaran: 40 px di daftar, 74 px pada kartu, 88 px di profil (76 px di HP). Sudut membulat mengikuti ukuran bidang: 8 px untuk alat ikon, 10 px untuk tombol, 13 px untuk bilah alat, 16 px untuk kartu dan 20 px untuk panel. Garis anak berbelok dengan radius hingga 14 px.

## Components

- **Kartu anggota.** Ketuk untuk membuka profil. Foto memenuhi lingkaran; bila tidak tersedia, tampilkan hingga dua inisial. Saat ditunjuk atau dipilih, kartu mendapat bingkai hijau 2,5 px. Label “Anda” tetap melekat pada profil sendiri saat pilihan berpindah.
- **Sambungan.** Hati utuh menandai pasangan, hati retak menandai mantan pasangan. Garis anak kandung utuh; anak angkat dan tiri memakai putus-putus 6/6 px. Tombol lipat di bawah simpul menampilkan jumlah cabang anak saat tertutup.
- **Bilah alat.** Tampilan Pohon/Daftar memakai latar mint saat aktif. Alat pilih/geser memakai hijau penuh. Alat admin yang belum tersedia beropasitas 42%.
- **Fokus cabang.** Pemilih cabang berdampingan dengan filter generasi. Pada lebar ≤970 px, pilihan cabang masuk ke menu filter. Saat fokus, nama cabang diapit tombol kembali dan keluar; tampilan sementara mengikuti tata letak otomatis.
- **Hubungan.** Dialog menampilkan potret di kedua pemilih dan tombol tukar di samping label kedua. Hasil menjelaskan hubungan anggota kedua terhadap anggota pertama. Jalur nama hanya tampil di pohon, dengan nama hubungan menggantikan filter.
- **Undangan pribadi.** Sapaan muncul setelah tautan diperiksa. Penerima memeriksa kembali alamat email sebelum mengirim tautan aktivasi.
- **Tombol.** Simpan memakai hijau penuh, Edit memakai garis tepi dan ikon zoom tanpa latar. Saat ditunjuk, hijau menjadi 80% atau latar netral muncul. Tombol Hapus pada konfirmasi memakai merah transparan. Fokus papan ketik memakai garis 3 px berjarak 3 px.
- **Pencarian dan formulir.** Saat fokus, kolom pencarian berubah dari warna kanvas ke warna kartu dengan tepi hijau. Hasil terpilih berlatar abu muda. Isian formulir memakai tepi 1 px, cincin hijau saat fokus dan merah saat salah.
- **Panel profil.** Di laptop, panel selebar maksimal 450 px menepi ke kanan dengan jarak 12 px. Di HP, panel bawah setinggi maksimal 85dvh menyisakan ruang aman untuk gestur.
- **Identitas anggota.** Nama, tahun dan hubungan dengan pengguna rata kiri di sebelah potret. Setelah informasi pribadi dan keluarga terdekat, tampilkan Fokus cabang keluarga dengan jumlah anggota bila tersedia, Chat WhatsApp, lalu Tambah kerabat dan Edit bersebelahan. Menu Opsi profil memuat tindakan lainnya sesuai hak akses.
- **Sapaan.** Di bawah hubungan, tampilkan sapaan utama. Buka baris berpanah untuk membandingkan sapaan Sunda, Jawa dan Indonesia. Nama dengan bin/binti tampil di profil anggota yang wafat, sedangkan kartu memakai nama ringkas. Urutan lahir tampil di informasi pribadi dan daftar anak.
- **Foto profil.** Pratinjau persegi berdampingan dengan tombol pengaturan, penggantian dan penghapusan. Lingkaran di editor menandai potongan yang akan terlihat di kanvas. Pada layar mendatar yang pendek, alat pengaturan berada di samping bingkai.
- **Foto layar penuh.** Ketuk langsung potret di profil tanpa ikon perbesar. Foto utuh berada di tengah bidang gelap, nama dan tombol tutup di atas, kontrol zoom di bawah. Inisial tidak interaktif.

## Do's and Don'ts

### Do:
- **Do** pertahankan urutan potret, nama, lalu tahun pada kartu 172 × 154 px.
- **Do** gunakan ikon bersama warna pada lencana 23 px agar maknanya tetap terbaca.

### Don't:
- **Don't** gunakan hati 34 px untuk hubungan saudara.
- **Don't** jalankan transisi kartu 160 ms atau perpindahan kanvas 330 ms saat pengguna meminta pengurangan gerak.
