<div align="center">

# SIANTRI — Sistem Antrean Terpadu

**Platform manajemen antrean publik real-time berbasis Web, PWA, Mobile Native (Flutter), Supabase Cloud, dan AI.**

[![Live Web](https://img.shields.io/badge/Web_Live-si--antri.vercel.app-2563EB?style=for-the-badge&logo=vercel&logoColor=white)](https://si-antri.vercel.app)
[![Download APK](https://img.shields.io/badge/Download_APK-v1.0.0_(47.4_MB)-34D399?style=for-the-badge&logo=android&logoColor=0B0D14)](https://github.com/NAUFALcreator/SiAntri/releases/latest/download/app-release.apk)
[![GitHub Release](https://img.shields.io/badge/GitHub_Release-v1.0.0-11141C?style=for-the-badge&logo=github&logoColor=white)](https://github.com/NAUFALcreator/SiAntri/releases/tag/v1.0.0)

[![Node.js](https://img.shields.io/badge/Backend-Express_5_%2B_Socket.IO-1A1E28?style=flat-square&logo=nodedotjs&logoColor=34D399)](server.js)
[![Flutter](https://img.shields.io/badge/Mobile-Flutter_3.50-1A1E28?style=flat-square&logo=flutter&logoColor=60A5FA)](mobile_flutter/pubspec.yaml)
[![Supabase](https://img.shields.io/badge/Database-Supabase_PostgreSQL-1A1E28?style=flat-square&logo=supabase&logoColor=34D399)](database/supabase_schema.sql)
[![Gemini AI](https://img.shields.io/badge/AI_Engine-Local_NLU_%2B_Gemini-1A1E28?style=flat-square&logo=googlegemini&logoColor=60A5FA)](ai/aiEngine.js)

</div>

---

## 📱 Download Aplikasi Android

Pilih salah satu cara berikut untuk memakai **SIANTRI Mobile** langsung di smartphone Android Anda:

### Opsi 1 — Unduh File APK Resmi (Aplikasi Native Flutter)

Aplikasi Android native (`com.siantri.app`) sudah terhubung langsung ke server produksi `https://si-antri.vercel.app` beserta database cloud Supabase, Login Gmail, dan Asisten AI.

| Paket | Versi | Ukuran | Link Unduhan |
| :--- | :--- | :--- | :--- |
| **`app-release.apk`** | `v1.0.0` | `47.4 MB` | [**Download APK Langsung**](https://github.com/NAUFALcreator/SiAntri/releases/latest/download/app-release.apk) |
| **Halaman Release** | `v1.0.0` | — | [**Lihat di GitHub Releases**](https://github.com/NAUFALcreator/SiAntri/releases/tag/v1.0.0) |

<details>
<summary><strong>Checklist SHA-256 & Panduan Install APK di HP Android (Klik untuk buka)</strong></summary>

**Langkah Pemasangan:**
1. Buka [**Download `app-release.apk`**](https://github.com/NAUFALcreator/SiAntri/releases/latest/download/app-release.apk) dari browser di HP Android Anda.
2. Setelah selesai terunduh, ketuk file **`app-release.apk`** dari panel notifikasi atau aplikasi *File Manager / Downloads*.
3. Jika muncul peringatan keamanan, ketuk **Setelan / Settings** lalu aktifkan **Izinkan dari sumber ini / Install unknown apps**.
4. Ketuk **Install / Pasang**, lalu buka **SIANTRI Mobile**.
5. *(Opsional)* Jika ingin mengarahkan aplikasi ke server lokal/LAN lain, ketuk ikon **⚙️ Pengaturan** di pojok kanan atas aplikasi.

**Verifikasi SHA-256 (`app-release.apk`):**
```text
6ea60cfdffa1b03ec783e3485f82428e362b2f4cf928f048fa2a9952f7c46846
```

</details>

### Opsi 2 — Pasang Instan via Browser (PWA, Tanpa File APK)

1. Buka [**`https://si-antri.vercel.app/mobile.html`**](https://si-antri.vercel.app/mobile.html) di browser **Chrome Android** atau **Safari iOS**.
2. Ketuk banner **Pasang** atau buka menu browser **⋮ → Tambahkan ke layar utama / Install app**.

---

## ✨ Fitur Utama

### Modul Operasional Antrean
1. **Pendaftaran Antrean (Customer Kiosk & Mobile):** pilih layanan, nomor urut otomatis (`A-001`, `B-001`, dst.), struk cetak, dan QR Code pelacakan.
2. **Master Data Layanan & Loket:** CRUD jenis layanan, kode prefix, durasi rata-rata, warna aksen, pemetaan multi-layanan per loket, dan penugasan petugas.
3. **Autentikasi Multi-Role & Login Gmail:** login username/password maupun **Google OAuth 2.0 (Gmail)** untuk **Administrator**, **Petugas Loket**, dan pengisian data otomatis **Pelanggan**, lengkap dengan akses cepat demo 1-klik.
4. **Konsol Pemanggilan Petugas:** **Panggil Berikutnya**, **Panggil Ulang**, **Lewati**, dan **Selesai** (mencatat durasi aktual pelayanan).
5. **Layar Monitor TV Fullscreen:** desain dark mode kontras tinggi, highlight nomor dipanggil, riwayat panggilan terakhir, grid status loket, running text, dan audio chime Web Audio API + Text-to-Speech Bahasa Indonesia.
6. **Manajemen Siklus Harian:** reset antrean harian otomatis sesuai jadwal (default `00:00`) atau manual dari panel Admin, dengan riwayat tetap tersimpan per tanggal.
7. **Laporan, Statistik & Export CSV:** KPI harian/rentang tanggal, grafik volume per jam, kinerja per loket, distribusi layanan, dan ekspor CSV UTF-8 BOM untuk Excel.
8. **Pelacakan Antrean Real-Time & Remote Check-In:** cek posisi di depan, status panggilan, getar/suara pengingat saat sisa `<= 2` antrean, dan pembatalan tiket mandiri.

### 4 Fitur AI Terintegrasi (`ai/aiEngine.js`)
> Seluruh fitur AI berjalan **100% lokal/offline** secara *default* dan dapat ditingkatkan ke **Gemini (`gemini-2.5-flash`)** dengan mengisi `GEMINI_API_KEY`.

| Fitur AI | Deskripsi |
| :--- | :--- |
| **Dynamic Wait-Time Prediction** | Memprediksi estimasi tunggu dinamis (termasuk rentang min–maks dan jumlah loket aktif) memakai *EWMA* durasi pelayanan aktual dan simulasi sisa waktu loket paralel. |
| **Smart Queue Routing** | Mendeteksi antrean *bottleneck*, merekomendasikan pembukaan/pemindahan layanan loket di Dashboard Admin, serta mendukung penyeimbangan otomatis (*auto-balance* & *overflow*). |
| **Smart Voice & Asisten Virtual** | Gaya pengumuman suara yang dapat dipilih (`informatif`, `standar`, `tegas`) serta widget **Asisten Virtual SIANTRI** untuk cek estimasi, rekomendasi layanan sepi, dan status tiket via chat. |
| **Operational Pattern Insights** | Menghitung *Health Score* operasional, tingkat kepatuhan SLA (`<= 15` menit), jam sibuk, tingkat pembatalan, anomali loket, dan ringkasan eksekutif otomatis. |

---

## 🌐 Daftar Halaman & Akses

| Modul | URL Produksi | URL Lokal |
| :--- | :--- | :--- |
| **Portal Terpadu & Dashboard Admin** | https://si-antri.vercel.app | http://localhost:3000 |
| **SIANTRI Mobile (PWA)** | https://si-antri.vercel.app/mobile.html | http://localhost:3000/mobile.html |
| **Layar Monitor TV** | https://si-antri.vercel.app/monitor.html | http://localhost:3000/monitor.html |
| **Kiosk Tiket Mandiri** | https://si-antri.vercel.app/kiosk.html | http://localhost:3000/kiosk.html |
| **Pelacak Tiket & QR** | https://si-antri.vercel.app/tracking.html | http://localhost:3000/tracking.html |

### Akun Demo Siap Pakai

| Role | Username | Password | Hak Akses |
| :--- | :--- | :--- | :--- |
| **Administrator** | `admin` | `admin123` | Akses penuh dashboard, master data, AI insights, laporan, dan pengaturan |
| **Petugas Loket 1** | `petugas1` | `petugas123` | Loket 1 — Layanan Kependudukan & KTP |
| **Petugas Loket 2** | `petugas2` | `petugas123` | Loket 2 — Layanan Kependudukan & CS |
| **Petugas Loket 3** | `petugas3` | `petugas123` | Loket 3 — Layanan Pajak & Retribusi |
| **Petugas Loket 4** | `petugas4` | `petugas123` | Loket 4 — Layanan Perizinan OSS |

---

## 🚀 Menjalankan Server Lokal & Build Mobile

### 1. Backend & Web Lokal
```bash
npm install
npm start
# atau mode development:
npm run dev
```

### 2. Integrasi Cloud & API (`.env` / Dashboard Admin)
Buat file `.env` (atau atur langsung dari **Dashboard admin → Pengaturan sistem**):
```env
PORT=3000
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_KEY=your-supabase-publishable-or-anon-key
GEMINI_API_KEY=your-gemini-api-key
GOOGLE_CLIENT_ID=your-google-oauth-web-client-id.apps.googleusercontent.com
```
Jalankan skema tabel PostgreSQL di Supabase SQL Editor menggunakan [database/supabase_schema.sql](database/supabase_schema.sql).

### 3. Build Aplikasi Flutter (`mobile_flutter/`)
Panduan lengkap penandatanganan keystore dan rilis Play Store (`.aab`) tersedia di [mobile_flutter/RELEASE_GUIDE.md](mobile_flutter/RELEASE_GUIDE.md).
```powershell
cd mobile_flutter
flutter pub get
flutter test
flutter build apk --release --dart-define=SIANTRI_API_URL=https://si-antri.vercel.app
```

---

## 🧪 Pengujian Otomatis

- **Backend & Alur Antrean E2E:**
  ```bash
  node test_e2e.js
  ```
  *Hasil: `15/15 PENGUJIAN BERHASIL (100% SUKSES)`*
- **Aplikasi Mobile Flutter (`mobile_flutter/`):**
  ```powershell
  flutter analyze
  flutter test
  ```
  *Hasil: `No issues found!` & `4/4 All tests passed!`*
