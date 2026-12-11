# Status Proyek — Inventory App

**Terakhir diperbarui:** 9 Desember 2026  
**Tech Stack:** Next.js 16.3 (App Router + Turbopack), React 19, TypeScript, Prisma ORM (PostgreSQL), Tailwind CSS v4, Recharts, ExcelJS, jsPDF, PptxGenJS, Jose (JWT), Lucide Icons, Bcryptjs

---

## 1. Ringkasan Arsitektur & Struktur Folder

Aplikasi manajemen inventaris aset IT, pengguna, perusahaan/cabang, monitoring garansi, serta tiket troubleshooting berbasis Next.js App Router:

```text
src/
├── app/
│   ├── (dashboard)/
│   │   ├── dashboard/          # Ringkasan KPI, grafik distribusi, monitoring garansi, & aktivitas terbaru
│   │   ├── devices/            # Inventaris perangkat, filter slicer 5 kolom, garansi, riwayat status/user/penempatan, & galeri
│   │   ├── jenis-devices/      # Master kategori/jenis perangkat & spesifikasi dinamis
│   │   ├── users/              # Manajemen user, filter slicer, pagination, export Excel, statistik, & riwayat aset
│   │   ├── perusahaan/         # Master perusahaan (PT), ringkasan aset, & pop-up detail user/device/tiket
│   │   ├── cabang/             # Master cabang per perusahaan, filter slicer, & pop-up detail user/device/tiket
│   │   ├── troubleshooting/    # Manajemen tiket perbaikan, filter tanggal, export Excel, & lampiran foto/video/PDF
│   │   ├── import/             # Import massal Excel (User, Devices + Update Garansi, Troubleshooting) & template dinamis
│   │   └── report/             # Laporan Devices (Ringkasan, Baru, Mutasi, Usia, Garansi, Rekonsiliasi), Tiket, & Presentasi PPT
│   ├── api/                    # REST internal (/api/devices/[id], /api/users/[id], /api/uploads/[...path], /api/report/pptx, /api/report/reconciliation)
│   └── login/                  # Autentikasi & manajemen sesi
├── components/                 # Komponen UI reusable (Sidebar, Header, Pagination, Charts, SearchableSelect, RupiahInput, BadgeGaransi, Modal Detail, Galeri Lampiran Shared)
├── config/                     # Konfigurasi navigasi, field dinamis perangkat, & status/urgensi tiket
├── lib/                        # Utilitas Prisma, Auth/Session/Rate-Limit, Garansi, Usia Aset, Riwayat Status, Rekonsiliasi, Generator PPTX, Kode Inventaris, No Tiket, & Lampiran
└── middleware.ts               # Proteksi route dashboard
```

### Skema Database Utama (`prisma/schema.prisma`)
- **Master & Organisasi:** `Company`, `Branch`, `User`, `DeviceType` (dengan kolom `spesifikasi String[]`).
- **Aset Perangkat & Riwayat:** `Device` (termasuk field garansi `tglGaransiMulai`, `durasiGaransiBulan`, `tglGaransiBerakhir`, `jenisGaransi`, `vendorGaransi`), `DeviceAttribute`, `DeviceAssignment`, `DevicePlacement`, `DeviceStatusHistory`, dan `DeviceAttachment`.
- **Troubleshooting:** `Ticket` (relasi pelapor, user terkendala, teknisi, perangkat, perusahaan, cabang) dan `TicketAttachment`.

---

## 2. Status Modul & Fitur

| Modul | Route | Status | Keterangan Fitur Utama |
| :--- | :--- | :---: | :--- |
| **Autentikasi & Keamanan** | `/login` | Selesai | Session JWT (`src/lib/session.ts`), normalisasi & pembatasan role (`Admin` vs `User`), *rate limiting* login (`src/lib/rate-limit.ts`), dukungan HTTP LAN (`COOKIE_SECURE`), dan proteksi route via `middleware.ts`. |
| **Dashboard** | `/dashboard` | Selesai | Kartu KPI utama, grafik per jenis/perusahaan/tiket, panel **Monitoring Garansi** (ambang 30/60/90 hari, 5 KPI klik-interaktif, *coverage bar*, *watchlist*, & modal pencarian), serta log aktivitas terbaru. |
| **Inventaris Perangkat** | `/devices` & `/devices/[id]` | Selesai | CRUD perangkat, kode inventaris otomatis, spesifikasi dinamis per jenis, input **Harga Beli** format Rupiah otomatis (`10.000.000`), manajemen & badge **Garansi Perangkat**, **Riwayat Status Perangkat**, filter *Excel Slicer* 5 kolom + pencarian cabang, pagination, export Excel 1:1 dengan template import, galeri foto/PDF lightbox, serta riwayat pengguna & penempatan. |
| **Jenis Devices** | `/jenis-devices` & `/jenis-devices/[id]` | Selesai | Manajemen master kategori perangkat (`DeviceType`) lengkap dengan daftar spesifikasi dinamis per jenis dan halaman detail. |
| **Manajemen User** | `/users` & `/users/[id]` | Selesai | CRUD user, filter *Excel Slicer* collapsible, pagination, export Excel 1:1 dengan template import, kartu statistik, edit profil & reset password di halaman detail, serta riwayat perangkat & modal detail tiket. |
| **Perusahaan** | `/perusahaan` & `/perusahaan/[id]` | Selesai | CRUD perusahaan, ringkasan aset/user/tiket per PT, serta pop-up detail user, perangkat, dan tiket (tautan detail penuh membuka di tab baru). |
| **Cabang** | `/cabang` & `/cabang/[id]` | Selesai | CRUD cabang terhubung ke perusahaan, filter *slicer* 2 parameter (Perusahaan & Kota) tersinkronisasi URL, halaman detail dengan *dirty-state*, serta pop-up detail user, perangkat, dan tiket. |
| **Troubleshooting** | `/troubleshooting` & `/troubleshooting/[id]` | Selesai | Tiket kendala dengan nomor otomatis, filter tanggal/prioritas/status, pagination, modal detail tiket, export Excel 1:1 dengan template import, serta galeri lampiran **foto, video, & PDF** (*lightbox*). |
| **Import Data** | `/import` | Selesai | Area unggah di atas & unduh template di bawah; mendukung import **User**, **Devices** (termasuk kolom garansi & sheet opsional **Update Garansi** massal), serta **Troubleshooting** dengan dropdown dinamis dari database. |
| **Laporan & Presentasi** | `/report` | Selesai | 3 tab utama: **Devices** (Ringkasan & drill-down, Perangkat Baru + status garansi, Mutasi, **Usia Perangkat**, **Garansi Perangkat**, & **Rekonsiliasi Tahunan**), **Troubleshooting** (Ringkasan & Daftar Tiket), serta **Presentasi PPT** (pratinjau live **11 slide** & unduh `.pptx`) lengkap dengan export Excel & PDF. |

---

## 3. Pembaruan & Perbaikan Terkini

1. **Format Input Harga Beli Bergaya Rupiah (`<RupiahInput />`)**
   - Menambahkan komponen [`src/components/rupiah-input.tsx`](src/components/rupiah-input.tsx) dengan prefix `Rp`, pemisah ribuan titik otomatis setiap 3 digit (mis. `10.000.000`), pelestarian posisi kursor saat mengedit di tengah angka, serta pengiriman nilai angka murni ke Server Action.
   - Diterapkan di seluruh form perangkat (`form-device.tsx`, `baris-device.tsx`, `devices/[id]/detail-form.tsx`, `devices/[id]/kartu-device-inline.tsx`, dan `device-link-modal-trigger.tsx`) serta diperkuat dengan parser `parseHargaBeli()` di `devices/actions.ts`.
1. **Penyempurnaan UX Tabel, Input Rupiah, & Tombol Tambah Seragam**
   - **Format Input Harga Beli Rupiah (`<RupiahInput />`):** Menambahkan [`src/components/rupiah-input.tsx`](src/components/rupiah-input.tsx) dengan prefix `Rp`, pemisah ribuan titik otomatis setiap 3 digit (mis. `10.000.000`), pelestarian posisi kursor, serta parser `parseHargaBeli()` di `devices/actions.ts`, diterapkan pada seluruh form perangkat.
   - **Kolom Seragam `Pengguna / Penempatan` (User Bold di Atas):** Menyeragamkan seluruh tabel, daftar, pop-up modal, dan slide PPT/export `.pptx` di Dashboard, Devices, Jenis Devices, Troubleshooting, dan Laporan agar nama pengguna tampil **bold** di atas perusahaan & cabang, plus mengaktifkan *sorting* kolom **Garansi** di tabel Devices.
   - **Tombol `+ Tambah` Sejajar Kolom Pencarian:** Menampilkan kembali form tambah **Cabang** & **Perusahaan** serta menata ulang seluruh tombol tambah pada menu **Devices, Users, Troubleshooting, Cabang, dan Perusahaan** sejajar 1 baris di sebelah kanan kolom pencarian seperti menu **Jenis Devices**.

2. **Sistem Garansi Perangkat End-to-End**
   - **Skema & Engine:** Menambahkan field garansi pada model `Device` (`prisma/schema.prisma`), utilitas evaluasi status di `src/lib/garansi.ts` (`Aktif`, `Segera Habis`, `Expired`, `Tidak Bergaransi`, `Belum Terdata`), serta komponen `<BadgeGaransi />`.
   - **Form Perangkat:** Disederhanakan menjadi 3 input inti (**Tgl Akhir Garansi**, **Jenis Garansi**: `Resmi / Onsite`, `Toko / Distributor`, `Tanpa Garansi`, dan **Vendor / Service Center**) dengan pratinjau badge status secara langsung.
   - **Dashboard:** Menambahkan widget `monitoring-garansi.tsx` dengan toggle ambang 30/60/90 hari, 5 kartu KPI interaktif, bar cakupan pendataan, *watchlist* prioritas, dan modal detail.
   - **Import, Export, Laporan, & PPT:** Menambahkan 3 kolom garansi pada import/export Devices + sheet opsional **Update Garansi** massal, sub-tab **Garansi Perangkat** di `/report` (filter + export Excel/PDF), kolom Garansi pada **Perangkat Baru**, serta slide **Status & Monitoring Garansi** di Presentasi PPT.

3. **Laporan Lanjutan & Presentasi PPT 11 Slide (`/report`)**
   - Menambahkan sub-tab **Usia Perangkat** (`usia-device-section.tsx`), **Rekonsiliasi Tahunan** (`rekonsiliasi-section.tsx` + `/api/report/reconciliation`), dan **Garansi Perangkat** (`garansi-device-section.tsx`).
   - Menambahkan tab **Presentasi PPT** (`presentasi-section.tsx`, `presentasi-slides.tsx`, `src/lib/report-presentation.ts`, `src/lib/generate-report-pptx.ts`, `/api/report/pptx`) yang menampilkan 11 slide interaktif dan dapat diunduh sebagai file `.pptx`.
   - Menambahkan komponen pagination tabel (`table-pagination.tsx`) dan perbaikan *hydration mismatch* SSR.

4. **Riwayat Status Perangkat (`DeviceStatusHistory`)**
   - Menambahkan tabel `device_status_histories` dan utilitas `src/lib/device-status-history.ts` untuk mencatat setiap perubahan status perangkat secara kronologis lengkap dengan tanggal efektif, catatan, dan aktor perubahan.
   - Terintegrasi ke halaman detail perangkat, kalkulasi Rekonsiliasi Tahunan, serta slide Presentasi PPT.

5. **Sinkronisasi Penuh Import & Export Excel (Siap Backup/Restore)**
   - Menyelaraskan seluruh template Import Excel (`User`, `Devices`, `Troubleshooting`) beserta fungsi Export Excel pada masing-masing menu agar memiliki format kolom yang identik 1:1 dengan struktur database terbaru.
   - Menata ulang halaman `/import` agar kartu **Unggah File & Mulai Import** berada di bagian atas dan **Unduh Template & Format Kolom** di bagian bawah.

6. **Pop-up Detail Lintas Modul, Tab Baru, & Galeri Media Bersama**
   - Melengkapi pop-up detail user, perangkat, dan tiket di halaman Perusahaan, Cabang, Devices, Users, dan Troubleshooting beserta pagination tabel.
   - Mengatur seluruh tautan halaman detail di dalam pop-up agar terbuka di tab baru (`target="_blank"`), sehingga konteks pop-up/halaman asal tetap terjaga.
   - Menyatukan galeri lampiran perangkat dan tiket lewat `src/components/galeri-lampiran-shared.tsx` dengan dukungan preview **foto, video, & PDF** + pop-up *lightbox*.

7. **Hardening Keamanan Akses Jaringan Lokal (LAN)**
   - Menambahkan pembatasan percobaan login (`src/lib/rate-limit.ts`), validasi sesi/role konsisten di Server Actions & API route, serta opsi `COOKIE_SECURE` yang fleksibel untuk jaringan HTTP lokal maupun HTTPS.

8. **Fondasi Sebelumnya (Akhir Nov – 1 Des 2026)**
   - Modul master `Jenis Devices` dengan spesifikasi dinamis, panel filter *Excel Slicer* collapsible 5 kolom dengan pencarian cabang, persistensi filter/pagination lewat URL query string, serta perbaikan rute penyajian lampiran `/api/uploads/[...path]`.

---

## 4. Catatan Teknis & Rekomendasi Berikutnya

- **Migrasi `middleware.ts` ke `proxy.ts` (Next.js 16):** Build Next.js 16.3 menampilkan peringatan *deprecation* pada `src/middleware.ts`; disarankan migrasi ke konvensi `proxy.ts` agar output build bersih dari warning.
- **HTTPS Internal di LAN:** Untuk deployment jaringan lokal secara permanen, disarankan menggunakan *reverse proxy* (Nginx/Caddy) dengan sertifikat TLS internal agar `COOKIE_SECURE=true` dapat diaktifkan penuh tanpa kendala sesi.
- **Lengkapi Data Garansi Aset Lama:** Perangkat lama tanpa data garansi saat ini berstatus `Belum Terdata` dan dapat dilengkapi bertahap via edit unit atau import massal sheet **Update Garansi** (opsional: tambah tombol aksi cepat *default* garansi per jenis perangkat).
- **Perapian Lint *Pre-existing*:** Merapikan 2 error `react-hooks/set-state-in-effect` bawaan pada `devices/[id]/detail-form.tsx` dan `devices/baris-device.tsx`.
- **Persiapan Migrasi Backend (Rencana Jangka Panjang):** Mempertahankan pemisahan query database dan logika transaksi di `actions.ts` serta `src/lib/` agar siap dipindahkan ke REST API terpisah (mis. Rust Axum + SQLx) di masa mendatang.
