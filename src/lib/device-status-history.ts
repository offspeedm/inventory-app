// src/lib/device-status-history.ts
// Klasifikasi status perangkat & helper pencatatan histori status untuk Rekonsiliasi Tahunan.

import type { Prisma, PrismaClient } from "@prisma/client";

export type ReconciliationStatusBucket =
  | "aktif"
  | "rusak"
  | "hilang"
  | "disposal";

const WIB_DATE_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/**
 * Mengklasifikasikan status perangkat untuk perhitungan rekonsiliasi aset:
 * - "aktif": Aktif, Available, Perbaikan (masih tercatat sebagai aset aktif/operasional)
 * - "rusak": Rusak
 * - "hilang": Hilang
 * - "disposal": Dihibahkan, Tidak dipakai (cadangan tidak aktif), Non-Aktif, Disposal, Dihapus
 */
export function klasifikasiStatusDevice(
  status: string | null | undefined,
): ReconciliationStatusBucket {
  const s = (status ?? "").trim().toLowerCase();
  if (s === "rusak") return "rusak";
  if (s === "hilang") return "hilang";
  if (
    s === "dihibahkan" ||
    s === "tidak dipakai" ||
    s === "non-aktif" ||
    s === "nonaktif" ||
    s === "disposal" ||
    s === "dihapus"
  ) {
    return "disposal";
  }
  return "aktif";
}

export function isStatusAktifRekonsiliasi(
  status: string | null | undefined,
): boolean {
  return klasifikasiStatusDevice(status) === "aktif";
}

/**
 * Konversi Date atau string tanggal ke format `YYYY-MM-DD` sesuai kalender WIB.
 * Aman untuk kolom PostgreSQL `@db.Date` (UTC midnight) maupun `TIMESTAMP`.
 */
export function toWibDateKey(
  value: Date | string | null | undefined,
): string | null {
  if (!value) return null;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) return null;
    return WIB_DATE_FORMATTER.format(parsed);
  }
  if (Number.isNaN(value.getTime())) return null;
  return WIB_DATE_FORMATTER.format(value);
}

/**
 * Menghasilkan objek `Date` pada UTC midnight (`YYYY-MM-DDT00:00:00.000Z`)
 * yang aman disimpan ke kolom Prisma `@db.Date` tanpa pergeseran hari.
 */
export function toDbDateValue(
  value?: Date | string | null,
): Date {
  const key = toWibDateKey(value) ?? WIB_DATE_FORMATTER.format(new Date());
  return new Date(`${key}T00:00:00.000Z`);
}

export function getTodayWibDateKey(): string {
  return WIB_DATE_FORMATTER.format(new Date());
}

type PrismaLike = Prisma.TransactionClient | PrismaClient;

export async function catatRiwayatStatusDevice(
  db: PrismaLike,
  params: {
    deviceId: number;
    statusLama: string | null;
    statusBaru: string;
    tglEfektif?: Date | string | null;
    catatan?: string | null;
    changedBy?: number | null;
  },
) {
  const statusBaru = params.statusBaru.trim() || "Aktif";
  const statusLama = params.statusLama ? params.statusLama.trim() : null;

  await db.deviceStatusHistory.create({
    data: {
      deviceId: params.deviceId,
      statusLama,
      statusBaru,
      tglEfektif: toDbDateValue(params.tglEfektif),
      catatan: params.catatan?.trim() || null,
      changedBy: params.changedBy ?? null,
    },
  });
}
