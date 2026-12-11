// src/lib/garansi.ts
// Utilitas perhitungan & evaluasi status garansi perangkat (client & server safe).

export const JENIS_GARANSI_OPTIONS = [
  "Resmi / Onsite",
  "Toko / Distributor",
  "Tanpa Garansi",
  "Expired",
] as const;

export const DEFAULT_AMBANG_SEGERA_HABIS_HARI = 90;

export type StatusGaransiKode =
  | "aktif"
  | "segera_habis"
  | "expired"
  | "tidak_bergaransi"
  | "belum_terdata";

export type DataGaransiInput = {
  tglBeli?: Date | string | null;
  tglGaransiMulai?: Date | string | null;
  durasiGaransiBulan?: number | null;
  tglGaransiBerakhir?: Date | string | null;
  jenisGaransi?: string | null;
  vendorGaransi?: string | null;
};

export type InfoGaransi = {
  kode: StatusGaransiKode;
  statusLabel: string;
  detailLabel: string | null;
  label: string;
  badgeClass: string;
  tglMulaiAcuan: string | null;
  tglBerakhirAcuan: string | null;
  sisaHari: number | null;
};

const WIB_DATE_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const BULAN_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

function validCalendarParts(y: number, m: number, d: number): boolean {
  if (y < 1900 || y > 2150 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Konversi Date atau string tanggal ke kunci kalender "YYYY-MM-DD" berbasis WIB.
 * Aman untuk kolom PostgreSQL `@db.Date` (UTC midnight) maupun input HTML `<input type="date">`.
 */
export function parseTanggalGaransiKey(
  value: Date | string | null | undefined,
): string | null {
  if (!value) return null;

  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;

    const exactDate = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
    if (exactDate) {
      const y = Number(exactDate[1]);
      const m = Number(exactDate[2]);
      const d = Number(exactDate[3]);
      return validCalendarParts(y, m, d) ? trimmed : null;
    }

    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) return null;
    return WIB_DATE_FORMATTER.format(parsed);
  }

  if (Number.isNaN(value.getTime())) return null;
  return WIB_DATE_FORMATTER.format(value);
}

function getTodayWibKey(): string {
  return WIB_DATE_FORMATTER.format(new Date());
}

/**
 * Menambahkan `jumlahBulan` ke kunci tanggal "YYYY-MM-DD" dengan clamping akhir bulan
 * (contoh: 2024-02-29 + 12 bulan -> 2025-02-28).
 */
export function tambahBulanDateKey(
  dateKey: string,
  jumlahBulan: number,
): string {
  const [yStr, mStr, dStr] = dateKey.split("-");
  const year = Number(yStr);
  const monthIdx = Number(mStr) - 1;
  const day = Number(dStr);

  const totalMonths = year * 12 + monthIdx + jumlahBulan;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonthIdx = ((totalMonths % 12) + 12) % 12;
  const lastDay = new Date(
    Date.UTC(targetYear, targetMonthIdx + 1, 0),
  ).getUTCDate();
  const clampedDay = Math.min(day, lastDay);

  return `${String(targetYear).padStart(4, "0")}-${String(targetMonthIdx + 1).padStart(2, "0")}-${String(clampedDay).padStart(2, "0")}`;
}

export function hitungSelisihHari(
  dateKeyAkhir: string,
  dateKeyAwal: string,
): number {
  const [yA, mA, dA] = dateKeyAkhir.split("-").map(Number);
  const [yB, mB, dB] = dateKeyAwal.split("-").map(Number);
  const utcAkhir = Date.UTC(yA, mA - 1, dA);
  const utcAwal = Date.UTC(yB, mB - 1, dB);
  return Math.round((utcAkhir - utcAwal) / 86_400_000);
}

function hitungSelisihTahunBulan(
  dariKey: string,
  keKey: string,
): { tahun: number; bulan: number } {
  const [y1, m1, d1] = dariKey.split("-").map(Number);
  const [y2, m2, d2] = keKey.split("-").map(Number);

  let tahun = y2 - y1;
  let bulan = m2 - m1;

  if (d2 < d1) {
    bulan -= 1;
  }
  if (bulan < 0) {
    tahun -= 1;
    bulan += 12;
  }

  return {
    tahun: Math.max(0, tahun),
    bulan: Math.max(0, bulan),
  };
}

function formatTahunBulan(tahun: number, bulan: number): string {
  const bagian: string[] = [];
  if (tahun > 0) bagian.push(`${tahun} thn`);
  if (bulan > 0) bagian.push(`${bulan} bln`);
  return bagian.join(" ");
}

export function isGaransiExpiredManual(input: DataGaransiInput): boolean {
  const jenis = (input.jenisGaransi ?? "").trim().toLowerCase();
  return jenis === "expired" || jenis === "garansi expired";
}

export function isTanpaGaransi(input: DataGaransiInput): boolean {
  if (isGaransiExpiredManual(input)) return false;
  if (input.durasiGaransiBulan === 0) return true;
  const jenis = (input.jenisGaransi ?? "").trim().toLowerCase();
  return jenis === "tanpa garansi";
}

export function isGaransiTanpaTanggal(input: DataGaransiInput): boolean {
  return isTanpaGaransi(input) || isGaransiExpiredManual(input);
}

/**
 * Menentukan tanggal berakhir garansi acuan ("YYYY-MM-DD"):
 * 1. Jika unit ditandai Tanpa Garansi / durasi 0 / Expired manual -> null
 * 2. Gunakan tglGaransiBerakhir eksplisit jika ada (input langsung lapis 3)
 * 3. Jika kosong, hitung (tglGaransiMulai || tglBeli) + durasiGaransiBulan (bila > 0)
 */
export function hitungTglGaransiBerakhirKey(
  input: DataGaransiInput,
): string | null {
  if (isGaransiTanpaTanggal(input)) return null;

  const akhirEksplisit = parseTanggalGaransiKey(input.tglGaransiBerakhir);
  if (akhirEksplisit) return akhirEksplisit;

  const mulaiAcuan =
    parseTanggalGaransiKey(input.tglGaransiMulai) ??
    parseTanggalGaransiKey(input.tglBeli);
  const durasi = input.durasiGaransiBulan;

  if (mulaiAcuan && typeof durasi === "number" && Number.isFinite(durasi) && durasi > 0) {
    return tambahBulanDateKey(mulaiAcuan, Math.floor(durasi));
  }

  return null;
}

export function formatTanggalGaransiId(dateKey: string | null): string {
  if (!dateKey) return "-";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return dateKey;
  const [, y, m, d] = match;
  const namaBulan = BULAN_ID[Number(m) - 1] ?? m;
  return `${Number(d)} ${namaBulan} ${y}`;
}

/**
 * Mengevaluasi status garansi perangkat secara berurutan:
 * 1. Tidak Bergaransi (durasi === 0 atau jenis === "Tanpa Garansi")
 * 2. Expired manual (jenis === "Expired" tanpa perlu tanggal berakhir)
 * 3. Belum Terdata (tidak ada tglGaransiBerakhir maupun kombinasi tglMulai/tglBeli + durasi > 0)
 * 4. Aktif (sisaHari > ambangHari, default 90 hari)
 * 5. Segera Habis (1 s/d ambangHari)
 * 6. Expired (sisaHari <= 0)
 */
export function evaluasiGaransi(
  input: DataGaransiInput,
  options?: {
    ambangHari?: number;
    referensiTanggal?: Date | string;
  },
): InfoGaransi {
  const ambangHari = options?.ambangHari ?? DEFAULT_AMBANG_SEGERA_HABIS_HARI;
  const tglMulaiAcuan =
    parseTanggalGaransiKey(input.tglGaransiMulai) ??
    parseTanggalGaransiKey(input.tglBeli);

  // 1. Unit ditandai tanpa garansi
  if (isTanpaGaransi(input)) {
    return {
      kode: "tidak_bergaransi",
      statusLabel: "Tidak Bergaransi",
      detailLabel: null,
      label: "Tidak Bergaransi",
      badgeClass:
        "bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200/80",
      tglMulaiAcuan,
      tglBerakhirAcuan: null,
      sisaHari: null,
    };
  }

  // 2. Unit ditandai expired manual (tanpa perlu tanggal berakhir)
  if (isGaransiExpiredManual(input)) {
    return {
      kode: "expired",
      statusLabel: "Expired",
      detailLabel: null,
      label: "Expired",
      badgeClass: "bg-red-100 text-red-700 ring-1 ring-inset ring-red-200",
      tglMulaiAcuan,
      tglBerakhirAcuan: null,
      sisaHari: null,
    };
  }

  // 2. Tentukan tanggal berakhir acuan
  const tglBerakhirAcuan = hitungTglGaransiBerakhirKey(input);
  if (!tglBerakhirAcuan) {
    return {
      kode: "belum_terdata",
      statusLabel: "Belum Terdata",
      detailLabel: null,
      label: "Belum Terdata",
      badgeClass:
        "bg-slate-50 text-slate-500 ring-1 ring-inset ring-slate-200 border border-dashed border-slate-300",
      tglMulaiAcuan,
      tglBerakhirAcuan: null,
      sisaHari: null,
    };
  }

  // 3. Bandingkan tanggal berakhir dengan tanggal referensi (default hari ini WIB)
  const sekarangKey =
    parseTanggalGaransiKey(options?.referensiTanggal) ?? getTodayWibKey();
  const sisaHari = hitungSelisihHari(tglBerakhirAcuan, sekarangKey);

  if (sisaHari > ambangHari) {
    const { tahun, bulan } = hitungSelisihTahunBulan(
      sekarangKey,
      tglBerakhirAcuan,
    );
    const durasiTeks = formatTahunBulan(tahun, bulan) || `${sisaHari} hari`;
    const detailLabel = `Sisa ${durasiTeks}`;
    return {
      kode: "aktif",
      statusLabel: "Aktif",
      detailLabel,
      label: `Aktif · ${detailLabel}`,
      badgeClass:
        "bg-emerald-100 text-emerald-700 ring-1 ring-inset ring-emerald-200/80",
      tglMulaiAcuan,
      tglBerakhirAcuan,
      sisaHari,
    };
  }

  if (sisaHari >= 1) {
    const detailLabel = `${sisaHari} hari lagi`;
    return {
      kode: "segera_habis",
      statusLabel: "Segera Habis",
      detailLabel,
      label: `Segera Habis · ${detailLabel}`,
      badgeClass:
        "bg-amber-100 text-amber-800 ring-1 ring-inset ring-amber-300/80",
      tglMulaiAcuan,
      tglBerakhirAcuan,
      sisaHari,
    };
  }

  // sisaHari <= 0 -> Expired
  if (sisaHari === 0) {
    const detailLabel = "Hari ini";
    return {
      kode: "expired",
      statusLabel: "Expired",
      detailLabel,
      label: `Expired · ${detailLabel}`,
      badgeClass: "bg-red-100 text-red-700 ring-1 ring-inset ring-red-200",
      tglMulaiAcuan,
      tglBerakhirAcuan,
      sisaHari,
    };
  }

  const { tahun, bulan } = hitungSelisihTahunBulan(
    tglBerakhirAcuan,
    sekarangKey,
  );
  const selisihTeks =
    formatTahunBulan(tahun, bulan) || `${Math.abs(sisaHari)} hari`;
  const detailLabel = `${selisihTeks} lalu`;
  return {
    kode: "expired",
    statusLabel: "Expired",
    detailLabel,
    label: `Expired · ${detailLabel}`,
    badgeClass: "bg-red-100 text-red-700 ring-1 ring-inset ring-red-200",
    tglMulaiAcuan,
    tglBerakhirAcuan,
    sisaHari,
  };
}
