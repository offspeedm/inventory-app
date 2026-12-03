# Status Proyek — Inventory App

**Terakhir diperbarui:** 1 Desember 2026  
**Tech Stack:** Next.js 16 (App Router + Turbopack), TypeScript, Prisma ORM, Tailwind CSS, Recharts, ExcelJS, jsPDF, Lucide Icons, Bcryptjs

---

## 1. Ringkasan Arsitektur & Struktur Folder

Aplikasi manajemen inventaris aset IT, pengguna, perusahaan/cabang, serta tiket troubleshooting dengan struktur berbasis Next.js App Router:

```text
src/
├── app/
│   ├── (dashboard)/
│   │   ├── dashboard/          # Ringkasan KPI, grafik distribusi, & aktivitas terbaru
│   │   ├── devices/            # Inventaris perangkat, filter slicer 5 kolom, & detail riwayat/lampiran
│   │   ├── jenis-devices/      # Master kategori/jenis perangkat
│   │   ├── users/              # Manajemen user, filter slicer, statistik, & riwayat aset
│   │   ├── perusahaan/         # Master data perusahaan (PT) & detail aset
│   │   ├── cabang/             # Master data cabang per perusahaan & detail aset
│   │   ├── troubleshooting/    # Manajemen tiket perbaikan/kendala & lampiran
│   │   ├── import/             # Import data massal (Excel/CSV)
│   │   └── report/             # Laporan analisis, drill-down detail, mutasi perangkat, & tiket troubleshooting
│   ├── api/                    # Endpoint REST internal (/api/devices/[id], /api/users/[id], /api/uploads/[...path])
│   └── login/                  # Autentikasi & manajemen sesi
├── components/                 # Komponen UI reusable (Sidebar, Header, Pagination, Charts, Modal)
├── config/                     # Konfigurasi navigasi, field dinamis perangkat, & status tiket
├── lib/                        # Utilitas Prisma, kode inventaris, nomor tiket, usia aset, & lampiran
└── middleware.ts               # Proteksi route dashboard
```

---

## 2. Status Modul & Fitur

| Modul | Route | Status | Keterangan Fitur Utama |
| :--- | :--- | :---: | :--- |
| **Autentikasi** | `/login` | Selesai | Login berbasis session (`src/lib/session.ts`) dengan normalisasi role (`normalizeRole`), dukungan HTTP LAN (`COOKIE_SECURE`), dan proteksi route via `middleware.ts`. |
| **Dashboard** | `/dashboard` | Selesai | Kartu KPI utama, grafik per jenis/perusahaan/tiket, serta log aktivitas terbaru. |
| **Inventaris Perangkat** | `/devices` & `/devices/[id]` | Selesai | CRUD perangkat, kode inventaris otomatis, field spesifikasi dinamis per jenis, filter *Excel Slicer* collapsible 5 kolom dengan pencarian cabang, pembatasan lebar kolom tabel, galeri foto/PDF lightbox, serta riwayat pengguna & penempatan. |
| **Jenis Devices** | `/jenis-devices` | Selesai | Manajemen master kategori perangkat (`DeviceType`) terintegrasi dengan form perangkat. |
| **Manajemen User** | `/users` & `/users/[id]` | Selesai | CRUD user, filter *Excel Slicer* collapsible, kartu statistik di bawah tabel, edit profil & reset password di halaman detail, serta riwayat perangkat & tiket. |
| **Perusahaan** | `/perusahaan` & `/perusahaan/[id]` | Selesai | CRUD perusahaan, ringkasan aset/user per PT, dan tampilan detail inline. |
| **Cabang** | `/cabang` & `/cabang/[id]` | Selesai | CRUD cabang terhubung ke perusahaan, panel filter *slicer* 2 parameter (Perusahaan & Kota) dengan sinkronisasi URL, serta halaman detail cabang dengan *dirty-state* form dan kartu ringkasan interaktif. |
| **Troubleshooting** | `/troubleshooting` & `/troubleshooting/[id]` | Selesai | Pencatatan tiket kendala, nomor tiket otomatis, prioritas/status, lampiran bukti, dan relasi ke perangkat/user/teknisi. |
| **Import Data** | `/import` | Selesai | Pratinjau dan import massal data inventaris. |
| **Laporan** | `/report` | Selesai | Analisis KPI & grafik perbandingan tahunan (*Devices* & *Troubleshooting*), pop-up *drill-down* detail, daftar perangkat/laptop baru, riwayat & rekap mutasi perangkat, daftar tiket troubleshooting, serta *export* Excel & PDF. |

---

## 3. Pembaruan & Perbaikan Terkini

1. **Modul Master `Jenis Devices` (`/jenis-devices`)**
   - Menambahkan halaman dan server actions pengelolaan kategori perangkat.
   - Menambahkan guard validasi ID pada `src/app/(dashboard)/devices/[id]/page.tsx` (`Number.isInteger(deviceId)`) agar parameter non-numerik tidak memicu `PrismaClientValidationError`.

2. **Filter Model *Excel Slicer* & Collapsible Dropdown**
   - Menerapkan tata letak filter grid sejajar pada halaman **Devices**, **User**, dan **Cabang**.
   - Menambahkan fitur buka-tutup (*dropdown*) pada header kartu filter dengan indikator jumlah filter aktif dan tombol **Reset**.
   - Memindahkan kartu statistik (`StatistikUser`) ke bagian bawah tabel pada halaman `/users` agar hierarki fokus langsung ke filter dan daftar data.

3. **Keterbacaan Tabel Perangkat & Persistensi Navigasi**
   - Membatasi lebar kolom **Perangkat** (`320px`) pada `tabel-device.tsx` dan `baris-device.tsx` dengan `whitespace-normal break-words` sehingga spesifikasi panjang turun ke baris baru dan kolom **Aksi** tidak terpotong ke kanan.
   - Menjaga state filter, pencarian, urutan kolom, dan pagination melalui query string URL (`useSearchParams`) saat berpindah ke halaman detail lalu kembali.

4. **Perbaikan Penyajian File Upload, Sesi LAN, & Normalisasi Role**
   - Memperbaiki penamaan folder rute `src/app/api/uploads/[...path]/route.ts` agar sesuai dengan path `/api/uploads/...` untuk menampilkan foto dan lampiran dari `storage/uploads/`.
   - Mendukung akses aplikasi melalui IP jaringan lokal (HTTP) menggunakan konfigurasi `COOKIE_SECURE=false`.
   - Menyeragamkan pengecekan role saat login (`src/app/login/actions.ts`) menggunakan `normalizeRole(user.role)` agar perubahan role menjadi `Admin` langsung terbaca.

5. **Galeri Preview Gambar & PDF + Pop-up Lightbox (`/devices/[id]`)**
   - Memperbarui `devices/[id]/galeri-lampiran.tsx` agar file gambar (`.jpg`, `.jpeg`, `.png`, `.webp`, dll.) dan dokumen `.pdf` langsung menampilkan preview visual pada kartu lampiran.
   - Menambahkan pop-up galeri (*lightbox*) dengan navigasi tombol/keyboard (`ArrowLeft`, `ArrowRight`, `Esc`), strip thumbnail, viewer PDF interaktif, dan tombol unduh.

6. **Penyempurnaan Panel Filter 5 Kolom & Pencarian Cabang (`/devices`)**
   - Merapikan panel filter `src/app/(dashboard)/devices/tabel-device.tsx` menjadi 5 kolom sejajar (**Perusahaan | Cabang | Jenis | Status | Parameter Pengguna**).
   - Mengubah kolom **Cabang** menjadi 2 sub-kolom (`grid-cols-2`) yang dilengkapi input pencarian cepat (`Ketik nama cabang...`) dan area *scroll*, memisahkan kolom **Status**, serta menempatkan **Parameter Pengguna** beserta filter usia perangkat (`> 3 Thn`) di kolom paling kanan.

7. **Perapian Halaman Detail & Filter Cabang (`/cabang` & `/cabang/[id]`)**
   - Menyederhanakan panel filter `tabel-cabang.tsx` menjadi 2 parameter utama (**Perusahaan** dan **Kota** dengan input pencarian) yang tersinkronisasi dengan URL.
   - Memperbarui `cabang/[id]/detail-form.tsx` dan `page.tsx` dengan deteksi *dirty state*, notifikasi otomatis, lencana perusahaan induk, serta kartu ringkasan interaktif ke daftar User, Devices, dan Riwayat Troubleshooting.

8. **Drill-Down Detail & Sub-Menu Laporan Devices & Troubleshooting (`/report`)**
   - **Laporan Devices:** Menambahkan pop-up detail perangkat interaktif saat mengklik KPI card, batang grafik tren bulanan, maupun grafik *breakdown* (*Per Jenis*, *Per Perusahaan*, *Per Status*), serta melengkapi sub-menu **Daftar Perangkat / Laptop Baru** dan **Mutasi & Riwayat Perubahan** dengan fitur *export* Excel & PDF.
   - **Laporan Troubleshooting:** Menambahkan komponen `tiket-detail-section.tsx` dan memperbarui `actions.ts` serta `report-view.tsx` sehingga laporan troubleshooting memiliki sub-menu **Daftar Tiket Troubleshooting** (lengkap dengan filter *pill* kategori, pencarian, filter *urgency* & *status*, *sorting*, tautan detail tiket/perangkat, serta *export* Excel & PDF) dan pop-up detail interaktif saat mengklik KPI card maupun grafik.

---

## 4. Catatan Teknis & Rekomendasi Berikutnya

- **Keseragaman Galeri Lampiran Tiket (`/troubleshooting/[id]`):** Komponen `src/app/(dashboard)/troubleshooting/[id]/galeri-lampiran.tsx` dapat disamakan dengan `devices/[id]/galeri-lampiran.tsx` agar lampiran foto dan PDF pada tiket troubleshooting juga mendukung preview kartu dan pop-up *lightbox*.
- **Modal Detail Tiket Inline di Halaman Laporan:** Menambahkan modal detail tiket cepat agar detail tiket pada tabel laporan troubleshooting dapat dilihat langsung tanpa membuka tab baru.
- **Persiapan Migrasi Backend (Rencana Jangka Panjang):** Mempertahankan pemisahan query database dan logika transaksi di `actions.ts` serta `src/lib/` agar siap dipindahkan ke REST API Rust (Axum + SQLx) di masa mendatang.