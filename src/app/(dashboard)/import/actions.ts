// src/app/(dashboard)/import/actions.ts
"use server";

import bcrypt from "bcryptjs";
import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { generateKodeInventaris } from "@/lib/kode-inventaris";
import {
  catatRiwayatStatusDevice,
  getTodayWibDateKey,
  isStatusAktifRekonsiliasi,
  toDbDateValue,
} from "@/lib/device-status-history";
import {
  AssignmentDedupTracker,
  PlacementDedupTracker,
  StatusHistoryDedupTracker,
} from "@/lib/device-import-dedup";
import { requireRole } from "@/lib/auth";
import { normalizeRole } from "@/lib/session";
import {
  JENIS_GARANSI_OPTIONS,
  isGaransiExpiredManual,
  isTanpaGaransi,
} from "@/lib/garansi";
import {
  KATEGORI_MASALAH,
  URGENCY_OPTIONS,
  STATUS_OPTIONS,
} from "@/config/ticket-fields";

// PENTING: file ini TIDAK boleh mengimpor "xlsx" atau "exceljs" — kedua
// library itu hanya dipakai di sisi BROWSER (di dalam import-data-view.tsx,
// yang punya "use client") untuk membuat template & membaca file .xlsx.
// File ini ("use server") hanya menerima array objek biasa yang SUDAH
// diparse di browser, lalu menyimpannya ke database lewat Prisma.

type ImportUserRow = {
  "Nama Lengkap"?: string;
  Email?: string;
  Password?: string;
  "No. Telepon"?: string;
  Jabatan?: string;
  Divisi?: string;
  Role?: string;
  Status?: string;
  Perusahaan?: string;
  Cabang?: string;
};

type ImportDeviceRow = {
  "Kode Inventaris"?: string;
  "Nama Perangkat"?: string;
  Jenis?: string;
  Merk?: string;
  "Tipe/Model"?: string;
  "No. Seri"?: string;
  Status?: string;
  "Tgl Efektif Status"?: string;
  "Tanggal Beli"?: string;
  "Harga Beli"?: string | number;
  "Tgl Akhir Garansi"?: string;
  "Tanggal Akhir Garansi"?: string;
  "Jenis Garansi"?: string;
  "Vendor Garansi"?: string;
  Perusahaan?: string;
  Cabang?: string;
  "Tgl Mulai Penempatan"?: string;
  Pengguna?: string;
  "Tgl Mulai Pengguna"?: string;
  Keterangan?: string;
};

type ImportRiwayatPenggunaRow = {
  "No. Seri"?: string;
  "Kode Inventaris"?: string;
  "Nama Perangkat"?: string;
  "Nama User"?: string;
  "Tanggal Mulai"?: string;
  "Tanggal Selesai"?: string;
};

type ImportRiwayatPenempatanRow = {
  "No. Seri"?: string;
  "Kode Inventaris"?: string;
  "Nama Perangkat"?: string;
  Perusahaan?: string;
  Cabang?: string;
  "Tanggal Mulai"?: string;
  "Tanggal Selesai"?: string;
};

type ImportRiwayatStatusRow = {
  "No. Seri"?: string;
  "Kode Inventaris"?: string;
  "Nama Perangkat"?: string;
  "Status Sebelumnya"?: string;
  "Status Baru"?: string;
  Status?: string;
  "Tanggal Efektif"?: string;
  Catatan?: string;
};

type ImportUpdateGaransiRow = {
  "No. Seri"?: string;
  "Kode Inventaris"?: string;
  "Nama Perangkat"?: string;
  "Tgl Akhir Garansi"?: string;
  "Tanggal Akhir Garansi"?: string;
  "Jenis Garansi"?: string;
  "Vendor Garansi"?: string;
};

type ImportTroubleshootRow = {
  "No. Tiket"?: string;
  Judul?: string;
  Kategori?: string;
  Urgency?: string;
  Status?: string;
  "Tanggal Lapor"?: string;
  "Tanggal Selesai"?: string;
  Pelapor?: string;
  "User Terkendala"?: string;
  Perangkat?: string;
  Divisi?: string;
  Perusahaan?: string;
  Cabang?: string;
  Kendala?: string;
  Teknisi?: string;
  Diagnosa?: string;
  Solusi?: string;
  "Catatan Teknisi"?: string;
};

export type HasilImport = {
  berhasil: number;
  gagal: number;
  dilewati?: number;
  errors: { baris: number; pesan: string }[];
  skipped?: { baris: number; pesan: string }[];
};

const STATUS_DEVICE_VALID = [
  "Aktif",
  "Available",
  "Rusak",
  "Perbaikan",
  "Tidak dipakai",
  "Hilang",
  "Dihibahkan",
] as const;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function bersih(value: unknown): string {
  return String(value ?? "").trim();
}

// Kunci pembanding nama: huruf kecil semua + spasi berlebih dirapikan,
// supaya "Budi   Santoso" dan "budi santoso" dianggap nama yang sama.
function kunciNama(value: string): string {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

function getActorId(userId: unknown): number | null {
  const n = Number(userId);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function validCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const d = new Date(Date.UTC(year, month - 1, day));
  return (
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  );
}

// Parse teks tanggal ke kunci kalender "YYYY-MM-DD".
// Mendukung format "YYYY-MM-DD", ISO timestamp, serta "DD/MM/YYYY" atau "DD-MM-YYYY".
function parseTanggalKey(value: unknown): string | null {
  const s = bersih(value);
  if (!s) return null;

  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/.exec(s);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (!validCalendarDate(year, month, day)) return null;
    return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  const dmyMatch = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(s);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    if (!validCalendarDate(year, month, day)) return null;
    return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  return null;
}

// Konversi kunci "YYYY-MM-DD" ke Date awal hari WIB (+07:00) untuk kolom DateTime
function toWibDateTime(dateKey: string): Date {
  return new Date(`${dateKey}T00:00:00+07:00`);
}

// Format tanggal ke YYYYMMDD zona waktu WIB untuk auto-generate No. Tiket
function formatTanggalKodeWib(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .format(date)
    .replace(/-/g, "");
}

function cocokkanStatusDevice(raw: string): string | null {
  const target = raw.trim().toLowerCase();
  return (
    STATUS_DEVICE_VALID.find((s) => s.toLowerCase() === target) ?? null
  );
}

function cocokkanJenisGaransi(raw: string): string | null {
  const normalized = raw
    .trim()
    .toLowerCase()
    .replace(/\s*\/\s*/g, " / ")
    .replace(/\s+/g, " ");

  if (normalized === "toko distributor") {
    return "Toko / Distributor";
  }

  if (normalized === "garansi expired") {
    return "Expired";
  }

  return (
    JENIS_GARANSI_OPTIONS.find((j) => j.toLowerCase() === normalized) ?? null
  );
}

function parseHargaBeli(raw: unknown): number | null | "INVALID" {
  if (raw === undefined || raw === null) return null;
  if (typeof raw === "number") {
    return Number.isFinite(raw) && raw >= 0 ? raw : "INVALID";
  }

  const str = bersih(raw);
  if (!str) return null;

  let normalized = str.replace(/^rp\.?\s*/i, "").replace(/\s+/g, "");
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(normalized)) {
    normalized = normalized.replace(/\./g, "").replace(",", ".");
  } else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(normalized)) {
    normalized = normalized.replace(/,/g, "");
  }

  const num = Number(normalized);
  return Number.isFinite(num) && num >= 0 ? num : "INVALID";
}

// Mengambil semua pasangan Spesifikasi N (Nama)/(Nilai) secara dinamis dari satu baris Excel
function ambilSpesifikasi(
  row: ImportDeviceRow,
  deviceId: number,
): { deviceId: number; key: string; value: string }[] {
  const rowAny = row as unknown as Record<string, unknown>;
  const slotNumbers = new Set<number>();

  for (const colKey of Object.keys(rowAny)) {
    const match = /^Spesifikasi\s+(\d+)\s+\(Nama\)$/i.exec(colKey.trim());
    if (match) {
      slotNumbers.add(Number(match[1]));
    }
  }

  const sortedSlots = Array.from(slotNumbers).sort((a, b) => a - b);
  const hasil: { deviceId: number; key: string; value: string }[] = [];

  for (const slot of sortedSlots) {
    const key = bersih(rowAny[`Spesifikasi ${slot} (Nama)`]);
    const value = bersih(rowAny[`Spesifikasi ${slot} (Nilai)`]);
    if (key && value) hasil.push({ deviceId, key, value });
  }
  return hasil;
}

// Mencari ID perangkat berdasarkan No. Seri -> Kode Inventaris -> Nama Perangkat
function cariDeviceId(
  serial: string,
  kodeInventaris: string,
  namaPerangkat: string,
  deviceBySerial: Map<string, number>,
  deviceByKode: Map<string, number>,
  deviceByNama: Map<string, number>,
): number | null {
  if (serial) {
    const id = deviceBySerial.get(serial.toLowerCase());
    if (id) return id;
  }
  if (kodeInventaris) {
    const id = deviceByKode.get(kodeInventaris.toLowerCase());
    if (id) return id;
  }
  if (namaPerangkat) {
    const id = deviceByNama.get(kunciNama(namaPerangkat));
    if (id) return id;
  }
  return null;
}

// Helper mencocokkan Cabang (dan auto-resolve Perusahaan jika Perusahaan dikosongkan dan Cabang unik)
function cariCabang(
  namaCabang: string,
  companyId: number | null,
  branches: { id: number; nama: string; companyId: number | null }[],
):
  | { ok: true; branchId: number; companyId: number | null }
  | { ok: false; pesan: string } {
  const cocok = branches.filter(
    (b) =>
      b.nama.toLowerCase() === namaCabang.toLowerCase() &&
      (companyId ? b.companyId === companyId : true),
  );

  if (cocok.length === 0) {
    return {
      ok: false,
      pesan: companyId
        ? `Cabang "${namaCabang}" tidak ditemukan di perusahaan tersebut`
        : `Cabang "${namaCabang}" tidak ditemukan`,
    };
  }

  if (!companyId && cocok.length > 1) {
    return {
      ok: false,
      pesan: `Cabang "${namaCabang}" terdapat di beberapa perusahaan, harap isi kolom Perusahaan juga`,
    };
  }

  return {
    ok: true,
    branchId: cocok[0].id,
    companyId: companyId ?? cocok[0].companyId ?? null,
  };
}

// Import banyak User sekaligus dari hasil parse Excel
export async function importUsers(rows: ImportUserRow[]): Promise<HasilImport> {
  await requireRole(["Admin"]);

  const [companies, branches, existingUsers] = await Promise.all([
    prisma.company.findMany({ select: { id: true, nama: true } }),
    prisma.branch.findMany({ select: { id: true, nama: true, companyId: true } }),
    prisma.user.findMany({ select: { nama: true, email: true } }),
  ]);

  const namaTerdaftar = new Set(existingUsers.map((u) => kunciNama(u.nama)));
  const emailTerdaftar = new Set(
    existingUsers
      .map((u) => u.email?.toLowerCase())
      .filter((v): v is string => Boolean(v)),
  );

  const namaDalamFile = new Set<string>();
  const emailDalamFile = new Set<string>();

  let berhasil = 0;
  const errors: { baris: number; pesan: string }[] = [];

  for (let i = 0; i < rows.length; i++) {
    const baris = i + 2;
    const row = rows[i];
    const nama = bersih(row["Nama Lengkap"]);

    if (!nama) {
      errors.push({ baris, pesan: "Nama Lengkap wajib diisi" });
      continue;
    }

    const kunci = kunciNama(nama);
    const emailRaw = bersih(row["Email"]);
    const email = emailRaw ? emailRaw.toLowerCase() : null;

    if (email && !EMAIL_REGEX.test(email)) {
      errors.push({
        baris,
        pesan: `Format email "${emailRaw}" tidak valid`,
      });
      continue;
    }

    if (namaTerdaftar.has(kunci)) {
      errors.push({
        baris,
        pesan: `Nama "${nama}" sudah terdaftar di database`,
      });
      continue;
    }
    if (namaDalamFile.has(kunci)) {
      errors.push({
        baris,
        pesan: `Nama "${nama}" duplikat di dalam file (baris lain sudah memakai nama ini)`,
      });
      continue;
    }

    if (email && emailTerdaftar.has(email)) {
      errors.push({
        baris,
        pesan: `Email "${email}" sudah dipakai user lain di database`,
      });
      continue;
    }
    if (email && emailDalamFile.has(email)) {
      errors.push({
        baris,
        pesan: `Email "${email}" duplikat di dalam file (baris lain sudah memakai email ini)`,
      });
      continue;
    }

    const passwordRaw = bersih(row["Password"]);
    if (passwordRaw && passwordRaw.length < 6) {
      errors.push({
        baris,
        pesan: "Password minimal 6 karakter (atau kosongkan bila tidak perlu akses login)",
      });
      continue;
    }

    const roleRaw = bersih(row["Role"]);
    let role = "User";
    if (roleRaw) {
      const upper = roleRaw.toUpperCase();
      if (upper !== "ADMIN" && upper !== "USER") {
        errors.push({
          baris,
          pesan: `Role "${roleRaw}" tidak valid (pilih: User atau Admin)`,
        });
        continue;
      }
      role = normalizeRole(roleRaw);
    }

    const statusRaw = bersih(row["Status"]);
    let status = "Aktif";
    if (statusRaw) {
      const lower = statusRaw.toLowerCase();
      if (lower === "aktif") {
        status = "Aktif";
      } else if (lower === "non-aktif" || lower === "nonaktif") {
        status = "Non-Aktif";
      } else {
        errors.push({
          baris,
          pesan: `Status "${statusRaw}" tidak valid (pilih: Aktif atau Non-Aktif)`,
        });
        continue;
      }
    }

    const namaPerusahaan = bersih(row["Perusahaan"]);
    let companyId: number | null = null;
    if (namaPerusahaan) {
      const found = companies.find(
        (c) => c.nama.toLowerCase() === namaPerusahaan.toLowerCase(),
      );
      if (!found) {
        errors.push({
          baris,
          pesan: `Perusahaan "${namaPerusahaan}" tidak ditemukan`,
        });
        continue;
      }
      companyId = found.id;
    }

    const namaCabang = bersih(row["Cabang"]);
    let branchId: number | null = null;
    if (namaCabang) {
      const resCabang = cariCabang(namaCabang, companyId, branches);
      if (!resCabang.ok) {
        errors.push({ baris, pesan: resCabang.pesan });
        continue;
      }
      branchId = resCabang.branchId;
      companyId = resCabang.companyId;
    }

    const noTelpRaw = bersih(row["No. Telepon"]);
    const noTelp = noTelpRaw && noTelpRaw !== "-" ? noTelpRaw : null;

    try {
      const hashedPassword = passwordRaw
        ? await bcrypt.hash(passwordRaw, 10)
        : null;

      await prisma.user.create({
        data: {
          nama,
          email,
          password: hashedPassword,
          noTelp,
          jabatan: bersih(row["Jabatan"]) || null,
          divisi: bersih(row["Divisi"]) || null,
          role,
          status,
          companyId,
          branchId,
        },
      });
      berhasil++;
      namaTerdaftar.add(kunci);
      namaDalamFile.add(kunci);
      if (email) {
        emailTerdaftar.add(email);
        emailDalamFile.add(email);
      }
    } catch {
      errors.push({ baris, pesan: "Gagal menyimpan data" });
    }
  }

  revalidatePath("/users");
  revalidatePath("/dashboard");
  revalidatePath("/devices");
  revalidatePath("/report");

  return { berhasil, gagal: errors.length, errors };
}

// Import banyak Device sekaligus, LENGKAP dengan spesifikasi dinamis,
// riwayat pengguna, riwayat penempatan, dan riwayat status.
export async function importDevices(payload: {
  devices: ImportDeviceRow[];
  riwayatPengguna?: ImportRiwayatPenggunaRow[];
  riwayatPenempatan?: ImportRiwayatPenempatanRow[];
  riwayatStatus?: ImportRiwayatStatusRow[];
  updateGaransi?: ImportUpdateGaransiRow[];
}): Promise<HasilImport> {
  const session = await requireRole(["Admin"]);
  const actorId = getActorId(session.userId);
  const todayWib = getTodayWibDateKey();

  const {
    devices: rows,
    riwayatPengguna = [],
    riwayatPenempatan = [],
    riwayatStatus = [],
    updateGaransi = [],
  } = payload;

  const [
    companies,
    branches,
    deviceTypes,
    users,
    existingDevices,
    existingAssignments,
    existingPlacements,
    existingStatusHistories,
  ] = await Promise.all([
    prisma.company.findMany({ select: { id: true, nama: true } }),
    prisma.branch.findMany({
      select: { id: true, nama: true, companyId: true },
    }),
    prisma.deviceType.findMany({ select: { id: true, nama: true } }),
    prisma.user.findMany({ select: { id: true, nama: true, status: true } }),
    prisma.device.findMany({
      select: {
        id: true,
        nama: true,
        serialNumber: true,
        kodeInventaris: true,
        status: true,
      },
    }),
    riwayatPengguna.length > 0
      ? prisma.deviceAssignment.findMany({
          select: {
            deviceId: true,
            userId: true,
            tglMulai: true,
            tglSelesai: true,
          },
        })
      : Promise.resolve([]),
    riwayatPenempatan.length > 0
      ? prisma.devicePlacement.findMany({
          select: {
            deviceId: true,
            companyId: true,
            branchId: true,
            tglMulai: true,
            tglSelesai: true,
          },
        })
      : Promise.resolve([]),
    riwayatStatus.length > 0
      ? prisma.deviceStatusHistory.findMany({
          select: {
            deviceId: true,
            statusBaru: true,
            tglEfektif: true,
          },
          orderBy: [{ tglEfektif: "asc" }, { id: "asc" }],
        })
      : Promise.resolve([]),
  ]);

  const assignmentTracker = new AssignmentDedupTracker(existingAssignments);
  const placementTracker = new PlacementDedupTracker(existingPlacements);
  const statusTracker = new StatusHistoryDedupTracker(existingStatusHistories);

  // Prioritaskan user aktif bila ada nama kembar
  const userByName = new Map<string, (typeof users)[number]>();
  for (const u of users) {
    const key = kunciNama(u.nama);
    if (!userByName.has(key) || u.status.trim().toLowerCase() === "aktif") {
      userByName.set(key, u);
    }
  }

  const namaTerdaftar = new Set(existingDevices.map((d) => kunciNama(d.nama)));
  const serialTerdaftar = new Set(
    existingDevices
      .map((d) => d.serialNumber?.toLowerCase())
      .filter((v): v is string => Boolean(v)),
  );
  const kodeTerdaftar = new Set(
    existingDevices
      .map((d) => d.kodeInventaris?.toLowerCase())
      .filter((v): v is string => Boolean(v)),
  );

  const deviceByNama = new Map<string, number>(
    existingDevices.map((d) => [kunciNama(d.nama), d.id]),
  );
  const deviceBySerial = new Map<string, number>(
    existingDevices
      .filter((d): d is typeof d & { serialNumber: string } =>
        Boolean(d.serialNumber),
      )
      .map((d) => [d.serialNumber.toLowerCase(), d.id]),
  );
  const deviceByKode = new Map<string, number>(
    existingDevices
      .filter((d): d is typeof d & { kodeInventaris: string } =>
        Boolean(d.kodeInventaris),
      )
      .map((d) => [d.kodeInventaris.toLowerCase(), d.id]),
  );
  const existingDeviceStatusById = new Map<number, string>(
    existingDevices.map((d) => [d.id, d.status]),
  );

  const namaDalamFile = new Set<string>();
  const serialDalamFile = new Set<string>();
  const kodeDalamFile = new Set<string>();

  const createdDeviceIntents: {
    deviceId: number;
    status: string;
    tglBeliKey: string | null;
    tglEfektifStatusKey: string | null;
    userId: number | null;
    tglMulaiPenggunaKey: string;
    companyId: number | null;
    branchId: number | null;
    tglMulaiPenempatanKey: string;
  }[] = [];
  const createdDeviceIds = new Set<number>();

  let berhasil = 0;
  const errors: { baris: number; pesan: string }[] = [];
  const skipped: { baris: number; pesan: string }[] = [];

  // ===== TAHAP 1 — Buat perangkat + spesifikasi + kondisi saat ini (sheet Data) =====
  for (let i = 0; i < rows.length; i++) {
    const baris = i + 2;
    const row = rows[i];
    const nama = bersih(row["Nama Perangkat"]);

    if (!nama) {
      errors.push({ baris, pesan: "[Data] Nama Perangkat wajib diisi" });
      continue;
    }

    const kunci = kunciNama(nama);
    const serial = bersih(row["No. Seri"]) || null;
    const kunciSerial = serial?.toLowerCase() ?? null;
    const kodeManual = bersih(row["Kode Inventaris"]) || null;
    const kunciKode = kodeManual?.toLowerCase() ?? null;

    if (namaTerdaftar.has(kunci)) {
      errors.push({
        baris,
        pesan: `[Data] Nama perangkat "${nama}" sudah terdaftar di database`,
      });
      continue;
    }
    if (namaDalamFile.has(kunci)) {
      errors.push({
        baris,
        pesan: `[Data] Nama perangkat "${nama}" duplikat di dalam file (baris lain sudah memakai nama ini)`,
      });
      continue;
    }
    if (kunciSerial && serialTerdaftar.has(kunciSerial)) {
      errors.push({
        baris,
        pesan: `[Data] No. Seri "${serial}" sudah dipakai perangkat lain di database`,
      });
      continue;
    }
    if (kunciSerial && serialDalamFile.has(kunciSerial)) {
      errors.push({
        baris,
        pesan: `[Data] No. Seri "${serial}" duplikat di dalam file (baris lain sudah memakai serial ini)`,
      });
      continue;
    }
    if (kunciKode && kodeTerdaftar.has(kunciKode)) {
      errors.push({
        baris,
        pesan: `[Data] Kode Inventaris "${kodeManual}" sudah dipakai perangkat lain di database`,
      });
      continue;
    }
    if (kunciKode && kodeDalamFile.has(kunciKode)) {
      errors.push({
        baris,
        pesan: `[Data] Kode Inventaris "${kodeManual}" duplikat di dalam file`,
      });
      continue;
    }

    const namaJenis = bersih(row["Jenis"]);
    let typeId: number | null = null;
    if (namaJenis) {
      const found = deviceTypes.find(
        (t) => t.nama.toLowerCase() === namaJenis.toLowerCase(),
      );
      if (!found) {
        errors.push({
          baris,
          pesan: `[Data] Jenis "${namaJenis}" tidak ditemukan`,
        });
        continue;
      }
      typeId = found.id;
    }

    const statusRaw = bersih(row["Status"]);
    let status = "Aktif";
    if (statusRaw) {
      const matchedStatus = cocokkanStatusDevice(statusRaw);
      if (!matchedStatus) {
        errors.push({
          baris,
          pesan: `[Data] Status "${statusRaw}" tidak dikenali (pilih: ${STATUS_DEVICE_VALID.join(", ")})`,
        });
        continue;
      }
      status = matchedStatus;
    }

    const tglBeliRaw = bersih(row["Tanggal Beli"]);
    let tglBeliKey: string | null = null;
    if (tglBeliRaw) {
      tglBeliKey = parseTanggalKey(tglBeliRaw);
      if (!tglBeliKey) {
        errors.push({
          baris,
          pesan: `[Data] Format Tanggal Beli "${tglBeliRaw}" tidak valid (gunakan YYYY-MM-DD)`,
        });
        continue;
      }
    }

    const tglEfektifStatusRaw = bersih(row["Tgl Efektif Status"]);
    let tglEfektifStatusKey: string | null = null;
    if (tglEfektifStatusRaw) {
      tglEfektifStatusKey = parseTanggalKey(tglEfektifStatusRaw);
      if (!tglEfektifStatusKey) {
        errors.push({
          baris,
          pesan: `[Data] Format Tgl Efektif Status "${tglEfektifStatusRaw}" tidak valid (gunakan YYYY-MM-DD)`,
        });
        continue;
      }
    }

    const tglMulaiPenempatanRaw = bersih(row["Tgl Mulai Penempatan"]);
    let tglMulaiPenempatanKey: string | null = null;
    if (tglMulaiPenempatanRaw) {
      tglMulaiPenempatanKey = parseTanggalKey(tglMulaiPenempatanRaw);
      if (!tglMulaiPenempatanKey) {
        errors.push({
          baris,
          pesan: `[Data] Format Tgl Mulai Penempatan "${tglMulaiPenempatanRaw}" tidak valid (gunakan YYYY-MM-DD)`,
        });
        continue;
      }
    }

    const tglMulaiPenggunaRaw = bersih(row["Tgl Mulai Pengguna"]);
    let tglMulaiPenggunaKey: string | null = null;
    if (tglMulaiPenggunaRaw) {
      tglMulaiPenggunaKey = parseTanggalKey(tglMulaiPenggunaRaw);
      if (!tglMulaiPenggunaKey) {
        errors.push({
          baris,
          pesan: `[Data] Format Tgl Mulai Pengguna "${tglMulaiPenggunaRaw}" tidak valid (gunakan YYYY-MM-DD)`,
        });
        continue;
      }
    }

    const hargaParsed = parseHargaBeli(row["Harga Beli"]);
    if (hargaParsed === "INVALID") {
      errors.push({
        baris,
        pesan: `[Data] Format Harga Beli "${bersih(row["Harga Beli"])}" tidak valid (isi angka saja)`,
      });
      continue;
    }

    const tglAkhirGaransiRaw =
      bersih(row["Tgl Akhir Garansi"]) || bersih(row["Tanggal Akhir Garansi"]);
    let tglAkhirGaransiKey: string | null = null;
    if (tglAkhirGaransiRaw) {
      tglAkhirGaransiKey = parseTanggalKey(tglAkhirGaransiRaw);
      if (!tglAkhirGaransiKey) {
        errors.push({
          baris,
          pesan: `[Data] Format Tgl Akhir Garansi "${tglAkhirGaransiRaw}" tidak valid (gunakan YYYY-MM-DD)`,
        });
        continue;
      }
    }

    const jenisGaransiRaw = bersih(row["Jenis Garansi"]);
    let jenisGaransi: string | null = null;
    if (jenisGaransiRaw) {
      const matchedJenis = cocokkanJenisGaransi(jenisGaransiRaw);
      if (!matchedJenis) {
        errors.push({
          baris,
          pesan: `[Data] Jenis Garansi "${jenisGaransiRaw}" tidak dikenali (pilih: ${JENIS_GARANSI_OPTIONS.join(", ")})`,
        });
        continue;
      }
      jenisGaransi = matchedJenis;
    }

    const vendorGaransi = bersih(row["Vendor Garansi"]) || null;
    const tanpaGaransi = isTanpaGaransi({ jenisGaransi });
    const expiredManual = isGaransiExpiredManual({ jenisGaransi });
    const durasiGaransiBulan = tanpaGaransi ? 0 : null;
    const tglGaransiBerakhir =
      !tanpaGaransi && !expiredManual && tglAkhirGaransiKey
        ? toDbDateValue(tglAkhirGaransiKey)
        : null;

    const namaPerusahaan = bersih(row["Perusahaan"]);
    let companyId: number | null = null;
    if (namaPerusahaan) {
      const found = companies.find(
        (c) => c.nama.toLowerCase() === namaPerusahaan.toLowerCase(),
      );
      if (!found) {
        errors.push({
          baris,
          pesan: `[Data] Perusahaan "${namaPerusahaan}" tidak ditemukan`,
        });
        continue;
      }
      companyId = found.id;
    }

    const namaCabang = bersih(row["Cabang"]);
    let branchId: number | null = null;
    if (namaCabang) {
      const resCabang = cariCabang(namaCabang, companyId, branches);
      if (!resCabang.ok) {
        errors.push({ baris, pesan: `[Data] ${resCabang.pesan}` });
        continue;
      }
      branchId = resCabang.branchId;
      companyId = resCabang.companyId;
    }

    const namaPengguna = bersih(row["Pengguna"]);
    let userId: number | null = null;
    if (namaPengguna) {
      const found = userByName.get(kunciNama(namaPengguna));
      if (!found) {
        errors.push({
          baris,
          pesan: `[Data] Pengguna "${namaPengguna}" tidak ditemukan`,
        });
        continue;
      }
      userId = found.id;
    }

    const tglBeli = tglBeliKey ? toDbDateValue(tglBeliKey) : null;
    const tglMulaiPenggunaFinalKey =
      tglMulaiPenggunaKey ?? tglBeliKey ?? todayWib;
    const tglMulaiPenempatanFinalKey =
      tglMulaiPenempatanKey ?? tglBeliKey ?? todayWib;

    try {
      const kodeInventaris =
        kodeManual ?? (await generateKodeInventaris(typeId, companyId, tglBeli));

      const device = await prisma.device.create({
        data: {
          nama,
          merk: bersih(row["Merk"]) || null,
          tipe: bersih(row["Tipe/Model"]) || null,
          serialNumber: serial,
          keterangan: bersih(row["Keterangan"]) || null,
          status,
          tglBeli,
          hargaBeli: hargaParsed,
          durasiGaransiBulan,
          tglGaransiBerakhir,
          jenisGaransi,
          vendorGaransi,
          typeId,
          companyId,
          branchId,
          userId,
          kodeInventaris,
        },
      });

      const spesifikasi = ambilSpesifikasi(row, device.id);
      if (spesifikasi.length > 0) {
        await prisma.deviceAttribute.createMany({ data: spesifikasi });
      }

      createdDeviceIntents.push({
        deviceId: device.id,
        status,
        tglBeliKey,
        tglEfektifStatusKey,
        userId,
        tglMulaiPenggunaKey: tglMulaiPenggunaFinalKey,
        companyId,
        branchId,
        tglMulaiPenempatanKey: tglMulaiPenempatanFinalKey,
      });
      createdDeviceIds.add(device.id);

      berhasil++;
      namaTerdaftar.add(kunci);
      namaDalamFile.add(kunci);
      deviceByNama.set(kunci, device.id);
      if (kunciSerial) {
        serialTerdaftar.add(kunciSerial);
        serialDalamFile.add(kunciSerial);
        deviceBySerial.set(kunciSerial, device.id);
      }
      if (kodeInventaris) {
        const keyKodeFinal = kodeInventaris.toLowerCase();
        kodeTerdaftar.add(keyKodeFinal);
        kodeDalamFile.add(keyKodeFinal);
        deviceByKode.set(keyKodeFinal, device.id);
      }
    } catch {
      errors.push({ baris, pesan: "[Data] Gagal menyimpan data perangkat" });
    }
  }

  // ===== TAHAP 2 — Riwayat Pengguna tambahan =====
  for (let i = 0; i < riwayatPengguna.length; i++) {
    const baris = i + 2;
    const row = riwayatPengguna[i];

    const serial = bersih(row["No. Seri"]);
    const kodeInv = bersih(row["Kode Inventaris"]);
    const namaPerangkat = bersih(row["Nama Perangkat"]);
    const namaUser = bersih(row["Nama User"]);

    if (!serial && !kodeInv && !namaPerangkat && !namaUser) continue;

    if (!serial && !kodeInv && !namaPerangkat) {
      errors.push({
        baris,
        pesan:
          "[Riwayat Pengguna] No. Seri, Kode Inventaris, atau Nama Perangkat wajib diisi",
      });
      continue;
    }
    if (!namaUser) {
      errors.push({
        baris,
        pesan: "[Riwayat Pengguna] Nama User wajib diisi",
      });
      continue;
    }

    const deviceId = cariDeviceId(
      serial,
      kodeInv,
      namaPerangkat,
      deviceBySerial,
      deviceByKode,
      deviceByNama,
    );
    if (!deviceId) {
      errors.push({
        baris,
        pesan: `[Riwayat Pengguna] Perangkat "${serial || kodeInv || namaPerangkat}" tidak ditemukan`,
      });
      continue;
    }

    const user = userByName.get(kunciNama(namaUser));
    if (!user) {
      errors.push({
        baris,
        pesan: `[Riwayat Pengguna] User "${namaUser}" tidak ditemukan`,
      });
      continue;
    }

    const tglMulaiKey = parseTanggalKey(row["Tanggal Mulai"]);
    if (!tglMulaiKey) {
      errors.push({
        baris,
        pesan:
          "[Riwayat Pengguna] Tanggal Mulai wajib diisi dengan format YYYY-MM-DD",
      });
      continue;
    }

    const tglSelesaiRaw = bersih(row["Tanggal Selesai"]);
    let tglSelesaiKey: string | null = null;
    if (tglSelesaiRaw) {
      tglSelesaiKey = parseTanggalKey(tglSelesaiRaw);
      if (!tglSelesaiKey) {
        errors.push({
          baris,
          pesan: `[Riwayat Pengguna] Format Tanggal Selesai "${tglSelesaiRaw}" tidak valid (gunakan YYYY-MM-DD)`,
        });
        continue;
      }
      if (tglSelesaiKey < tglMulaiKey) {
        errors.push({
          baris,
          pesan:
            "[Riwayat Pengguna] Tanggal Selesai tidak boleh lebih awal dari Tanggal Mulai",
        });
        continue;
      }
    }

    const dupCheck = assignmentTracker.check(
      deviceId,
      user.id,
      tglMulaiKey,
      tglSelesaiKey,
    );
    if (dupCheck.duplicate) {
      const pesan =
        dupCheck.reason === "db_exact"
          ? `[Riwayat Pengguna] Data "${namaUser}" mulai ${tglMulaiKey} sudah ada di database (dilewati)`
          : dupCheck.reason === "file_exact"
            ? `[Riwayat Pengguna] Data "${namaUser}" mulai ${tglMulaiKey} duplikat di dalam file (dilewati)`
            : dupCheck.reason === "db_active"
              ? `[Riwayat Pengguna] Pengguna "${namaUser}" masih aktif menggunakan perangkat ini di database (dilewati)`
              : `[Riwayat Pengguna] Pengguna "${namaUser}" masih aktif di baris lain pada file ini (dilewati)`;
      skipped.push({ baris, pesan });
      continue;
    }

    try {
      await prisma.deviceAssignment.create({
        data: {
          deviceId,
          userId: user.id,
          tglMulai: toDbDateValue(tglMulaiKey),
          tglSelesai: tglSelesaiKey ? toDbDateValue(tglSelesaiKey) : null,
        },
      });
      assignmentTracker.record(deviceId, user.id, tglMulaiKey, tglSelesaiKey);
      berhasil++;
    } catch {
      errors.push({ baris, pesan: "[Riwayat Pengguna] Gagal menyimpan data" });
    }
  }

  // Finalisasi riwayat pengguna awal untuk perangkat yang baru dibuat pada Tahap 1
  for (const intent of createdDeviceIntents) {
    if (
      intent.userId &&
      !assignmentTracker.hasForDeviceUser(
        intent.deviceId,
        intent.userId,
        intent.tglMulaiPenggunaKey,
      )
    ) {
      await prisma.deviceAssignment.create({
        data: {
          deviceId: intent.deviceId,
          userId: intent.userId,
          tglMulai: toDbDateValue(intent.tglMulaiPenggunaKey),
        },
      });
      assignmentTracker.record(
        intent.deviceId,
        intent.userId,
        intent.tglMulaiPenggunaKey,
        null,
      );
    }
  }

  // ===== TAHAP 3 — Riwayat Penempatan tambahan =====
  for (let i = 0; i < riwayatPenempatan.length; i++) {
    const baris = i + 2;
    const row = riwayatPenempatan[i];

    const serial = bersih(row["No. Seri"]);
    const kodeInv = bersih(row["Kode Inventaris"]);
    const namaPerangkat = bersih(row["Nama Perangkat"]);
    const namaPerusahaan = bersih(row["Perusahaan"]);
    const namaCabang = bersih(row["Cabang"]);

    if (!serial && !kodeInv && !namaPerangkat && !namaPerusahaan && !namaCabang) {
      continue;
    }

    if (!serial && !kodeInv && !namaPerangkat) {
      errors.push({
        baris,
        pesan:
          "[Riwayat Penempatan] No. Seri, Kode Inventaris, atau Nama Perangkat wajib diisi",
      });
      continue;
    }
    if (!namaPerusahaan && !namaCabang) {
      errors.push({
        baris,
        pesan: "[Riwayat Penempatan] Perusahaan wajib diisi",
      });
      continue;
    }

    const deviceId = cariDeviceId(
      serial,
      kodeInv,
      namaPerangkat,
      deviceBySerial,
      deviceByKode,
      deviceByNama,
    );
    if (!deviceId) {
      errors.push({
        baris,
        pesan: `[Riwayat Penempatan] Perangkat "${serial || kodeInv || namaPerangkat}" tidak ditemukan`,
      });
      continue;
    }

    let companyId: number | null = null;
    if (namaPerusahaan) {
      const company = companies.find(
        (c) => c.nama.toLowerCase() === namaPerusahaan.toLowerCase(),
      );
      if (!company) {
        errors.push({
          baris,
          pesan: `[Riwayat Penempatan] Perusahaan "${namaPerusahaan}" tidak ditemukan`,
        });
        continue;
      }
      companyId = company.id;
    }

    let branchId: number | null = null;
    if (namaCabang) {
      const resCabang = cariCabang(namaCabang, companyId, branches);
      if (!resCabang.ok) {
        errors.push({
          baris,
          pesan: `[Riwayat Penempatan] ${resCabang.pesan}`,
        });
        continue;
      }
      branchId = resCabang.branchId;
      companyId = resCabang.companyId;
    }

    const tglMulaiKey = parseTanggalKey(row["Tanggal Mulai"]);
    if (!tglMulaiKey) {
      errors.push({
        baris,
        pesan:
          "[Riwayat Penempatan] Tanggal Mulai wajib diisi dengan format YYYY-MM-DD",
      });
      continue;
    }

    const tglSelesaiRaw = bersih(row["Tanggal Selesai"]);
    let tglSelesaiKey: string | null = null;
    if (tglSelesaiRaw) {
      tglSelesaiKey = parseTanggalKey(tglSelesaiRaw);
      if (!tglSelesaiKey) {
        errors.push({
          baris,
          pesan: `[Riwayat Penempatan] Format Tanggal Selesai "${tglSelesaiRaw}" tidak valid (gunakan YYYY-MM-DD)`,
        });
        continue;
      }
      if (tglSelesaiKey < tglMulaiKey) {
        errors.push({
          baris,
          pesan:
            "[Riwayat Penempatan] Tanggal Selesai tidak boleh lebih awal dari Tanggal Mulai",
        });
        continue;
      }
    }

    const dupCheck = placementTracker.check(
      deviceId,
      companyId,
      branchId,
      tglMulaiKey,
      tglSelesaiKey,
    );
    if (dupCheck.duplicate) {
      const labelLokasi = namaCabang
        ? `${namaPerusahaan || "-"} / ${namaCabang}`
        : namaPerusahaan;
      const pesan =
        dupCheck.reason === "db_exact"
          ? `[Riwayat Penempatan] Penempatan "${labelLokasi}" mulai ${tglMulaiKey} sudah ada di database (dilewati)`
          : dupCheck.reason === "file_exact"
            ? `[Riwayat Penempatan] Penempatan "${labelLokasi}" mulai ${tglMulaiKey} duplikat di dalam file (dilewati)`
            : dupCheck.reason === "db_active"
              ? `[Riwayat Penempatan] Penempatan "${labelLokasi}" masih aktif untuk perangkat ini di database (dilewati)`
              : `[Riwayat Penempatan] Penempatan "${labelLokasi}" masih aktif di baris lain pada file ini (dilewati)`;
      skipped.push({ baris, pesan });
      continue;
    }

    try {
      await prisma.devicePlacement.create({
        data: {
          deviceId,
          companyId,
          branchId,
          tglMulai: toWibDateTime(tglMulaiKey),
          tglSelesai: tglSelesaiKey ? toWibDateTime(tglSelesaiKey) : null,
        },
      });
      placementTracker.record(
        deviceId,
        companyId,
        branchId,
        tglMulaiKey,
        tglSelesaiKey,
      );
      berhasil++;
    } catch {
      errors.push({
        baris,
        pesan: "[Riwayat Penempatan] Gagal menyimpan data",
      });
    }
  }

  // Finalisasi riwayat penempatan awal untuk perangkat yang baru dibuat pada Tahap 1
  for (const intent of createdDeviceIntents) {
    if (
      (intent.companyId || intent.branchId) &&
      !placementTracker.hasForDeviceLocation(
        intent.deviceId,
        intent.companyId,
        intent.branchId,
        intent.tglMulaiPenempatanKey,
      )
    ) {
      await prisma.devicePlacement.create({
        data: {
          deviceId: intent.deviceId,
          companyId: intent.companyId,
          branchId: intent.branchId,
          tglMulai: toWibDateTime(intent.tglMulaiPenempatanKey),
        },
      });
      placementTracker.record(
        intent.deviceId,
        intent.companyId,
        intent.branchId,
        intent.tglMulaiPenempatanKey,
        null,
      );
    }
  }

  // ===== TAHAP 4 — Riwayat Status (sheet "Riwayat Status") =====
  type ValidStatusRow = {
    baris: number;
    urutan: number;
    deviceId: number;
    statusLama: string | null;
    statusBaru: string;
    tglEfektifKey: string;
    catatan: string | null;
  };

  const validStatusByDevice = new Map<number, ValidStatusRow[]>();

  for (let i = 0; i < riwayatStatus.length; i++) {
    const baris = i + 2;
    const row = riwayatStatus[i];

    const serial = bersih(row["No. Seri"]);
    const kodeInv = bersih(row["Kode Inventaris"]);
    const namaPerangkat = bersih(row["Nama Perangkat"]);
    const statusLamaRaw = bersih(row["Status Sebelumnya"]);
    const statusBaruRaw =
      bersih(row["Status Baru"]) || bersih(row["Status"]);
    const tglEfektifRaw = bersih(row["Tanggal Efektif"]);
    const catatan = bersih(row["Catatan"]) || null;

    if (
      !serial &&
      !kodeInv &&
      !namaPerangkat &&
      !statusLamaRaw &&
      !statusBaruRaw &&
      !tglEfektifRaw
    ) {
      continue;
    }

    if (!serial && !kodeInv && !namaPerangkat) {
      errors.push({
        baris,
        pesan:
          "[Riwayat Status] No. Seri, Kode Inventaris, atau Nama Perangkat wajib diisi",
      });
      continue;
    }

    if (!statusBaruRaw) {
      errors.push({
        baris,
        pesan: "[Riwayat Status] Status Baru wajib diisi",
      });
      continue;
    }

    const statusBaru = cocokkanStatusDevice(statusBaruRaw);
    if (!statusBaru) {
      errors.push({
        baris,
        pesan: `[Riwayat Status] Status Baru "${statusBaruRaw}" tidak dikenali (pilih: ${STATUS_DEVICE_VALID.join(", ")})`,
      });
      continue;
    }

    let statusLama: string | null = null;
    if (statusLamaRaw) {
      const matchedLama = cocokkanStatusDevice(statusLamaRaw);
      if (!matchedLama) {
        errors.push({
          baris,
          pesan: `[Riwayat Status] Status Sebelumnya "${statusLamaRaw}" tidak dikenali`,
        });
        continue;
      }
      statusLama = matchedLama;
    }

    const tglEfektifKey = parseTanggalKey(tglEfektifRaw);
    if (!tglEfektifKey) {
      errors.push({
        baris,
        pesan:
          "[Riwayat Status] Tanggal Efektif wajib diisi dengan format YYYY-MM-DD",
      });
      continue;
    }

    const deviceId = cariDeviceId(
      serial,
      kodeInv,
      namaPerangkat,
      deviceBySerial,
      deviceByKode,
      deviceByNama,
    );
    if (!deviceId) {
      errors.push({
        baris,
        pesan: `[Riwayat Status] Perangkat "${serial || kodeInv || namaPerangkat}" tidak ditemukan`,
      });
      continue;
    }

    const list = validStatusByDevice.get(deviceId) ?? [];
    list.push({
      baris,
      urutan: i,
      deviceId,
      statusLama,
      statusBaru,
      tglEfektifKey,
      catatan,
    });
    validStatusByDevice.set(deviceId, list);
  }

  const deviceWithImportedStatus = new Map<
    number,
    { latestStatus: string; latestDateKey: string }
  >();

  for (const [deviceId, list] of validStatusByDevice.entries()) {
    list.sort((a, b) => {
      if (a.tglEfektifKey !== b.tglEfektifKey) {
        return a.tglEfektifKey.localeCompare(b.tglEfektifKey);
      }
      return a.urutan - b.urutan;
    });

    let latestInserted: { latestStatus: string; latestDateKey: string } | null =
      null;

    for (const item of list) {
      const checkRes = statusTracker.check(
        deviceId,
        item.statusLama,
        item.statusBaru,
        item.tglEfektifKey,
      );
      if (checkRes.duplicate) {
        const pesan =
          checkRes.reason === "db_exact"
            ? `[Riwayat Status] Status "${item.statusBaru}" tanggal ${item.tglEfektifKey} sudah ada di database (dilewati)`
            : checkRes.reason === "file_exact"
              ? `[Riwayat Status] Status "${item.statusBaru}" tanggal ${item.tglEfektifKey} duplikat di dalam file (dilewati)`
              : `[Riwayat Status] Status sudah "${item.statusBaru}" pada periode tersebut (tidak ada perubahan status, dilewati)`;
        skipped.push({ baris: item.baris, pesan });
        continue;
      }

      let resolvedStatusLama = item.statusLama ?? checkRes.effectivePrevStatus;
      if (resolvedStatusLama === null && !createdDeviceIds.has(deviceId)) {
        const existingStatus = existingDeviceStatusById.get(deviceId) ?? null;
        if (
          existingStatus &&
          existingStatus.trim().toLowerCase() !==
            item.statusBaru.trim().toLowerCase()
        ) {
          resolvedStatusLama = existingStatus;
        }
      }

      try {
        await catatRiwayatStatusDevice(prisma, {
          deviceId,
          statusLama: resolvedStatusLama,
          statusBaru: item.statusBaru,
          tglEfektif: item.tglEfektifKey,
          catatan: item.catatan ?? "Import riwayat status",
          changedBy: actorId,
        });
        statusTracker.record(deviceId, item.statusBaru, item.tglEfektifKey);
        latestInserted = {
          latestStatus: item.statusBaru,
          latestDateKey: item.tglEfektifKey,
        };
        berhasil++;
      } catch {
        errors.push({
          baris: item.baris,
          pesan: "[Riwayat Status] Gagal menyimpan riwayat status",
        });
      }
    }

    if (latestInserted) {
      deviceWithImportedStatus.set(deviceId, latestInserted);

      // Untuk perangkat yang sudah ada sebelumnya di DB, sinkronkan status terkini dari riwayat terbaru
      if (!createdDeviceIds.has(deviceId)) {
        const latestDb = await prisma.deviceStatusHistory.findFirst({
          where: { deviceId },
          orderBy: [{ tglEfektif: "desc" }, { id: "desc" }],
          select: { statusBaru: true },
        });
        if (
          latestDb &&
          latestDb.statusBaru !== existingDeviceStatusById.get(deviceId)
        ) {
          await prisma.device.update({
            where: { id: deviceId },
            data: { status: latestDb.statusBaru },
          });
        }
      }
    }
  }

  // Finalisasi riwayat status awal untuk perangkat yang baru dibuat pada Tahap 1
  for (const intent of createdDeviceIntents) {
    const importedSummary = deviceWithImportedStatus.get(intent.deviceId);

    if (!importedSummary) {
      // Tidak ada baris di sheet Riwayat Status -> buat riwayat otomatis yang akurat untuk Rekonsiliasi Tahunan
      if (
        !isStatusAktifRekonsiliasi(intent.status) &&
        intent.tglBeliKey &&
        intent.tglEfektifStatusKey &&
        intent.tglEfektifStatusKey > intent.tglBeliKey
      ) {
        if (!statusTracker.hasExact(intent.deviceId, "Aktif", intent.tglBeliKey)) {
          await catatRiwayatStatusDevice(prisma, {
            deviceId: intent.deviceId,
            statusLama: null,
            statusBaru: "Aktif",
            tglEfektif: intent.tglBeliKey,
            catatan: "Kondisi awal perangkat (import)",
            changedBy: actorId,
          });
          statusTracker.record(intent.deviceId, "Aktif", intent.tglBeliKey);
        }
        if (
          !statusTracker.hasExact(
            intent.deviceId,
            intent.status,
            intent.tglEfektifStatusKey,
          )
        ) {
          await catatRiwayatStatusDevice(prisma, {
            deviceId: intent.deviceId,
            statusLama: "Aktif",
            statusBaru: intent.status,
            tglEfektif: intent.tglEfektifStatusKey,
            catatan: "Import data perangkat",
            changedBy: actorId,
          });
          statusTracker.record(
            intent.deviceId,
            intent.status,
            intent.tglEfektifStatusKey,
          );
        }
      } else {
        const tglEfektifKey =
          intent.tglEfektifStatusKey ?? intent.tglBeliKey ?? todayWib;
        if (
          !statusTracker.hasExact(intent.deviceId, intent.status, tglEfektifKey)
        ) {
          await catatRiwayatStatusDevice(prisma, {
            deviceId: intent.deviceId,
            statusLama: null,
            statusBaru: intent.status,
            tglEfektif: tglEfektifKey,
            catatan: "Import data perangkat",
            changedBy: actorId,
          });
          statusTracker.record(intent.deviceId, intent.status, tglEfektifKey);
        }
      }
    } else if (
      importedSummary.latestStatus.toLowerCase() !== intent.status.toLowerCase()
    ) {
      // Sheet Riwayat Status hanya memuat histori lama -> tambahkan transisi ke status saat ini di sheet Data
      const tglEfektifKey = intent.tglEfektifStatusKey ?? todayWib;
      if (!statusTracker.hasExact(intent.deviceId, intent.status, tglEfektifKey)) {
        await catatRiwayatStatusDevice(prisma, {
          deviceId: intent.deviceId,
          statusLama: importedSummary.latestStatus,
          statusBaru: intent.status,
          tglEfektif: tglEfektifKey,
          catatan: "Status terkini saat import",
          changedBy: actorId,
        });
        statusTracker.record(intent.deviceId, intent.status, tglEfektifKey);
      }
    }
  }

  // ===== TAHAP 5 — Bulk Update Garansi perangkat terdaftar (sheet "Update Garansi") =====
  for (let i = 0; i < updateGaransi.length; i++) {
    const baris = i + 2;
    const row = updateGaransi[i];

    const serial = bersih(row["No. Seri"]);
    const kodeInv = bersih(row["Kode Inventaris"]);
    const namaPerangkat = bersih(row["Nama Perangkat"]);
    const tglAkhirRaw =
      bersih(row["Tgl Akhir Garansi"]) || bersih(row["Tanggal Akhir Garansi"]);
    const jenisRaw = bersih(row["Jenis Garansi"]);
    const vendorRaw = bersih(row["Vendor Garansi"]);

    if (
      !serial &&
      !kodeInv &&
      !namaPerangkat &&
      !tglAkhirRaw &&
      !jenisRaw &&
      !vendorRaw
    ) {
      continue;
    }

    if (!serial && !kodeInv && !namaPerangkat) {
      errors.push({
        baris,
        pesan:
          "[Update Garansi] No. Seri, Kode Inventaris, atau Nama Perangkat wajib diisi",
      });
      continue;
    }

    if (!tglAkhirRaw && !jenisRaw && !vendorRaw) {
      errors.push({
        baris,
        pesan:
          "[Update Garansi] Isi minimal Tgl Akhir Garansi, Jenis Garansi, atau Vendor Garansi",
      });
      continue;
    }

    let tglAkhirKey: string | null = null;
    if (tglAkhirRaw) {
      tglAkhirKey = parseTanggalKey(tglAkhirRaw);
      if (!tglAkhirKey) {
        errors.push({
          baris,
          pesan: `[Update Garansi] Format Tgl Akhir Garansi "${tglAkhirRaw}" tidak valid (gunakan YYYY-MM-DD)`,
        });
        continue;
      }
    }

    let jenisGaransi: string | null = null;
    if (jenisRaw) {
      const matchedJenis = cocokkanJenisGaransi(jenisRaw);
      if (!matchedJenis) {
        errors.push({
          baris,
          pesan: `[Update Garansi] Jenis Garansi "${jenisRaw}" tidak dikenali (pilih: ${JENIS_GARANSI_OPTIONS.join(", ")})`,
        });
        continue;
      }
      jenisGaransi = matchedJenis;
    }

    const deviceId = cariDeviceId(
      serial,
      kodeInv,
      namaPerangkat,
      deviceBySerial,
      deviceByKode,
      deviceByNama,
    );
    if (!deviceId) {
      errors.push({
        baris,
        pesan: `[Update Garansi] Perangkat "${serial || kodeInv || namaPerangkat}" tidak ditemukan`,
      });
      continue;
    }

    const tanpaGaransi = isTanpaGaransi({ jenisGaransi });
    const expiredManual = isGaransiExpiredManual({ jenisGaransi });
    const updateData: {
      tglGaransiBerakhir?: Date | null;
      durasiGaransiBulan?: number | null;
      jenisGaransi?: string | null;
      vendorGaransi?: string | null;
    } = {};

    if (tanpaGaransi) {
      updateData.jenisGaransi = "Tanpa Garansi";
      updateData.durasiGaransiBulan = 0;
      updateData.tglGaransiBerakhir = null;
      if (vendorRaw) updateData.vendorGaransi = vendorRaw;
    } else if (expiredManual) {
      updateData.jenisGaransi = "Expired";
      updateData.durasiGaransiBulan = null;
      updateData.tglGaransiBerakhir = null;
      if (vendorRaw) updateData.vendorGaransi = vendorRaw;
    } else {
      if (tglAkhirKey) {
        updateData.tglGaransiBerakhir = toDbDateValue(tglAkhirKey);
        updateData.durasiGaransiBulan = null;
      }
      if (jenisGaransi) {
        updateData.jenisGaransi = jenisGaransi;
        updateData.durasiGaransiBulan = null;
      }
      if (vendorRaw) {
        updateData.vendorGaransi = vendorRaw;
      }
    }

    try {
      await prisma.device.update({
        where: { id: deviceId },
        data: updateData,
      });
      berhasil++;
    } catch {
      errors.push({
        baris,
        pesan: "[Update Garansi] Gagal memperbarui garansi perangkat",
      });
    }
  }

  revalidatePath("/devices");
  revalidatePath("/dashboard");
  revalidatePath("/users");
  revalidatePath("/report");
  revalidatePath("/jenis-devices");

  return {
    berhasil,
    gagal: errors.length,
    dilewati: skipped.length,
    errors,
    skipped,
  };
}

// Import banyak tiket Troubleshoot sekaligus dari hasil parse Excel
export async function importTroubleshoot(
  rows: ImportTroubleshootRow[],
): Promise<HasilImport> {
  await requireRole(["Admin"]);
  const todayWib = getTodayWibDateKey();

  const [users, companies, branches, devices, existingTickets] =
    await Promise.all([
      prisma.user.findMany({
        select: {
          id: true,
          nama: true,
          divisi: true,
          companyId: true,
          branchId: true,
          status: true,
        },
      }),
      prisma.company.findMany({ select: { id: true, nama: true } }),
      prisma.branch.findMany({
        select: { id: true, nama: true, companyId: true },
      }),
      prisma.device.findMany({
        select: {
          id: true,
          nama: true,
          serialNumber: true,
          kodeInventaris: true,
          userId: true,
          companyId: true,
          branchId: true,
        },
      }),
      prisma.ticket.findMany({
        where: { noTiket: { not: null } },
        select: { noTiket: true },
      }),
    ]);

  // Peta nama user -> profil (prioritaskan user aktif bila ada nama kembar)
  const userByName = new Map<string, (typeof users)[number]>();
  for (const u of users) {
    const key = kunciNama(u.nama);
    if (!userByName.has(key) || u.status.trim().toLowerCase() === "aktif") {
      userByName.set(key, u);
    }
  }

  // Pelacakan No. Tiket di DB & file agar unik dan nomor urut otomatis aman
  const noTiketTerdaftar = new Set<string>();
  const noTiketDalamFile = new Set<string>();
  const maxUrutPerTanggal = new Map<string, number>();

  for (const t of existingTickets) {
    if (!t.noTiket) continue;
    const kode = t.noTiket.trim().toUpperCase();
    noTiketTerdaftar.add(kode);

    const match = /^TKT-(\d{8})-(\d+)$/.exec(kode);
    if (match) {
      const [, tglKey, urutStr] = match;
      const urut = Number(urutStr);
      const prev = maxUrutPerTanggal.get(tglKey) ?? 0;
      if (urut > prev) maxUrutPerTanggal.set(tglKey, urut);
    }
  }

  function buatNoTiketOtomatis(tglLapor: Date): string {
    const tglKey = formatTanggalKodeWib(tglLapor);
    let urut = (maxUrutPerTanggal.get(tglKey) ?? 0) + 1;
    let kandidat = `TKT-${tglKey}-${String(urut).padStart(3, "0")}`;

    while (noTiketTerdaftar.has(kandidat) || noTiketDalamFile.has(kandidat)) {
      urut++;
      kandidat = `TKT-${tglKey}-${String(urut).padStart(3, "0")}`;
    }

    maxUrutPerTanggal.set(tglKey, urut);
    return kandidat;
  }

  let berhasil = 0;
  const errors: { baris: number; pesan: string }[] = [];

  for (let i = 0; i < rows.length; i++) {
    const baris = i + 2;
    const row = rows[i];

    const judul = bersih(row["Judul"]);
    if (!judul) {
      errors.push({ baris, pesan: "Judul wajib diisi" });
      continue;
    }

    const noTiketInput = bersih(row["No. Tiket"]).toUpperCase();
    if (noTiketInput) {
      if (noTiketTerdaftar.has(noTiketInput)) {
        errors.push({
          baris,
          pesan: `No. Tiket "${noTiketInput}" sudah terdaftar di database`,
        });
        continue;
      }
      if (noTiketDalamFile.has(noTiketInput)) {
        errors.push({
          baris,
          pesan: `No. Tiket "${noTiketInput}" duplikat di dalam file`,
        });
        continue;
      }
    }

    const kategoriRaw = bersih(row["Kategori"]);
    const kategori = kategoriRaw
      ? (KATEGORI_MASALAH.find(
          (k) => k.toLowerCase() === kategoriRaw.toLowerCase(),
        ) ?? kategoriRaw)
      : null;

    const urgencyRaw = bersih(row["Urgency"]);
    let prioritas = "Mengganggu pekerjaan";
    if (urgencyRaw) {
      const found = URGENCY_OPTIONS.find(
        (u) => u.toLowerCase() === urgencyRaw.toLowerCase(),
      );
      if (!found) {
        errors.push({
          baris,
          pesan: `Urgency "${urgencyRaw}" tidak dikenali`,
        });
        continue;
      }
      prioritas = found;
    }

    const statusRaw = bersih(row["Status"]);
    let status = "Baru";
    if (statusRaw) {
      const found = STATUS_OPTIONS.find(
        (s) => s.toLowerCase() === statusRaw.toLowerCase(),
      );
      if (!found) {
        errors.push({
          baris,
          pesan: `Status "${statusRaw}" tidak dikenali`,
        });
        continue;
      }
      status = found;
    }

    const tglLaporRaw = bersih(row["Tanggal Lapor"]);
    let tglLaporKey = todayWib;
    if (tglLaporRaw) {
      const parsedKey = parseTanggalKey(tglLaporRaw);
      if (!parsedKey) {
        errors.push({
          baris,
          pesan: `Format Tanggal Lapor "${tglLaporRaw}" tidak valid (gunakan YYYY-MM-DD)`,
        });
        continue;
      }
      tglLaporKey = parsedKey;
    }
    const tglLapor = toWibDateTime(tglLaporKey);

    const tglSelesaiRaw = bersih(row["Tanggal Selesai"]);
    let tglSelesai: Date | null = null;
    if (tglSelesaiRaw) {
      const parsedKey = parseTanggalKey(tglSelesaiRaw);
      if (!parsedKey) {
        errors.push({
          baris,
          pesan: `Format Tanggal Selesai "${tglSelesaiRaw}" tidak valid (gunakan YYYY-MM-DD)`,
        });
        continue;
      }
      if (parsedKey < tglLaporKey) {
        errors.push({
          baris,
          pesan: "Tanggal Selesai tidak boleh lebih awal dari Tanggal Lapor",
        });
        continue;
      }
      tglSelesai = toWibDateTime(parsedKey);
      // Selaras dengan form Troubleshooting: bila Tanggal Selesai diisi, status otomatis Selesai
      status = "Selesai";
    }

    const pelaporRaw = bersih(row["Pelapor"]);
    let pelapor: (typeof users)[number] | null = null;
    if (pelaporRaw) {
      const found = userByName.get(kunciNama(pelaporRaw));
      if (!found) {
        errors.push({
          baris,
          pesan: `Pelapor "${pelaporRaw}" tidak ditemukan`,
        });
        continue;
      }
      pelapor = found;
    }

    const userTerkendalaRaw = bersih(row["User Terkendala"]);
    let userTerkendala: (typeof users)[number] | null = null;
    if (userTerkendalaRaw) {
      const found = userByName.get(kunciNama(userTerkendalaRaw));
      if (!found) {
        errors.push({
          baris,
          pesan: `User Terkendala "${userTerkendalaRaw}" tidak ditemukan`,
        });
        continue;
      }
      userTerkendala = found;
    }

    const teknisiRaw = bersih(row["Teknisi"]);
    let teknisiId: number | null = null;
    if (teknisiRaw) {
      const found = userByName.get(kunciNama(teknisiRaw));
      if (!found) {
        errors.push({
          baris,
          pesan: `Teknisi "${teknisiRaw}" tidak ditemukan`,
        });
        continue;
      }
      teknisiId = found.id;
    }

    // Cocokkan perangkat: format dropdown "Nama [KODE/SN]" -> No. Seri -> Kode Inventaris -> Nama Perangkat
    const perangkatRaw = bersih(row["Perangkat"]);
    let matchedDevice: (typeof devices)[number] | null = null;
    if (perangkatRaw) {
      const keyExact = perangkatRaw.toLowerCase();
      const keyNama = kunciNama(perangkatRaw);
      const bracketMatch = /\[([^\]]+)\]\s*$/.exec(perangkatRaw);
      const bracketCode = bracketMatch?.[1]?.trim().toLowerCase() ?? null;
      const namaTanpaBracket = bracketMatch
        ? kunciNama(perangkatRaw.slice(0, bracketMatch.index))
        : null;

      const found =
        (bracketCode
          ? devices.find(
              (d) =>
                (d.kodeInventaris &&
                  d.kodeInventaris.toLowerCase() === bracketCode) ||
                (d.serialNumber &&
                  d.serialNumber.toLowerCase() === bracketCode),
            )
          : undefined) ??
        devices.find(
          (d) => d.serialNumber && d.serialNumber.toLowerCase() === keyExact,
        ) ??
        devices.find(
          (d) =>
            d.kodeInventaris && d.kodeInventaris.toLowerCase() === keyExact,
        ) ??
        (userTerkendala
          ? devices.find(
              (d) =>
                d.userId === userTerkendala!.id &&
                (kunciNama(d.nama) === keyNama ||
                  (namaTanpaBracket !== null &&
                    kunciNama(d.nama) === namaTanpaBracket)),
            )
          : undefined) ??
        devices.find(
          (d) =>
            kunciNama(d.nama) === keyNama ||
            (namaTanpaBracket !== null &&
              kunciNama(d.nama) === namaTanpaBracket),
        );

      if (!found) {
        errors.push({
          baris,
          pesan: `Perangkat "${perangkatRaw}" tidak ditemukan (pilih dari dropdown atau isi No. Seri / Kode Inventaris / Nama Perangkat)`,
        });
        continue;
      }
      matchedDevice = found;
    }

    // Sumber fallback lokasi selaras dengan form Troubleshooting: Perangkat -> User Terkendala -> Pelapor
    const lokasiFallback =
      matchedDevice && (matchedDevice.companyId || matchedDevice.branchId)
        ? {
            companyId: matchedDevice.companyId,
            branchId: matchedDevice.branchId,
          }
        : userTerkendala &&
            (userTerkendala.companyId || userTerkendala.branchId)
          ? {
              companyId: userTerkendala.companyId,
              branchId: userTerkendala.branchId,
            }
          : pelapor && (pelapor.companyId || pelapor.branchId)
            ? { companyId: pelapor.companyId, branchId: pelapor.branchId }
            : { companyId: null, branchId: null };

    const namaPerusahaan = bersih(row["Perusahaan"]);
    let companyId: number | null = null;
    if (namaPerusahaan) {
      const found = companies.find(
        (c) => c.nama.toLowerCase() === namaPerusahaan.toLowerCase(),
      );
      if (!found) {
        errors.push({
          baris,
          pesan: `Perusahaan "${namaPerusahaan}" tidak ditemukan`,
        });
        continue;
      }
      companyId = found.id;
    }

    const namaCabang = bersih(row["Cabang"]);
    let branchId: number | null = null;
    if (namaCabang) {
      const resCabang = cariCabang(namaCabang, companyId, branches);
      if (!resCabang.ok) {
        errors.push({ baris, pesan: resCabang.pesan });
        continue;
      }
      branchId = resCabang.branchId;
      companyId = resCabang.companyId;
    } else {
      if (!companyId) {
        companyId = lokasiFallback.companyId;
      }
      if (
        lokasiFallback.branchId &&
        (!namaPerusahaan || companyId === lokasiFallback.companyId)
      ) {
        branchId = lokasiFallback.branchId;
      }
    }

    const divisi =
      bersih(row["Divisi"]) ||
      userTerkendala?.divisi ||
      pelapor?.divisi ||
      null;
    const noTiketFinal = noTiketInput || buatNoTiketOtomatis(tglLapor);

    try {
      await prisma.ticket.create({
        data: {
          noTiket: noTiketFinal,
          judul,
          kategori,
          prioritas,
          status,
          tglLapor,
          tglSelesai,
          userId: pelapor?.id ?? null,
          userTerkendalaId: userTerkendala?.id ?? null,
          deviceId: matchedDevice?.id ?? null,
          divisi,
          companyId,
          branchId,
          kendala: bersih(row["Kendala"]) || null,
          teknisiId,
          diagnosa: bersih(row["Diagnosa"]) || null,
          solusi: bersih(row["Solusi"]) || null,
          catatanTeknisi: bersih(row["Catatan Teknisi"]) || null,
        },
      });
      berhasil++;
      noTiketTerdaftar.add(noTiketFinal);
      noTiketDalamFile.add(noTiketFinal);
    } catch {
      errors.push({ baris, pesan: "Gagal menyimpan data tiket" });
    }
  }

  revalidatePath("/troubleshooting");
  revalidatePath("/dashboard");
  revalidatePath("/report");
  revalidatePath("/devices");

  return { berhasil, gagal: errors.length, errors };
}
