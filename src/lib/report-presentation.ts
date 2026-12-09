// src/lib/report-presentation.ts
// Tipe, tema, dan komputasi data terpusat untuk Presentasi Laporan (Web Slideshow & Export PPTX).

import { hitungUsia } from "@/lib/format-usia";
import {
  DEFAULT_AMBANG_SEGERA_HABIS_HARI,
  evaluasiGaransi,
  formatTanggalGaransiId,
  type StatusGaransiKode,
} from "@/lib/garansi";
import type {
  Breakdown,
  DeviceBaruItem,
  LaporanDevice,
  LaporanRekonsiliasi,
  LaporanTiket,
  ReconciliationSummary,
  RingkasanDevice,
  RingkasanTiket,
  TrenBulanan,
} from "@/app/(dashboard)/report/actions";

export type { Breakdown, ReconciliationSummary, TrenBulanan };

export type SlideId =
  | "cover"
  | "ringkasan"
  | "tren-device"
  | "distribusi-device"
  | "daftar-device"
  | "usia-device"
  | "garansi-device"
  | "rekonsiliasi"
  | "tren-tiket"
  | "distribusi-tiket"
  | "kesimpulan";

export type ThemeId = "pradawa" | "indigo" | "slate";

export type PresentationTheme = {
  id: ThemeId;
  nama: string;
  deskripsi: string;
  /** Hex 6 karakter tanpa tanda '#' agar kompatibel dengan PptxGenJS & CSS */
  primary: string;
  secondary: string;
  accent: string;
  accentSoft: string;
  surface: string;
  cardBg: string;
  border: string;
  textDark: string;
  textMuted: string;
  danger: string;
  success: string;
  chartColors: string[];
};

export const PRESENTATION_THEMES: Record<ThemeId, PresentationTheme> = {
  pradawa: {
    id: "pradawa",
    nama: "Pradawa Navy & Gold",
    deskripsi: "Identitas resmi Pradawa Grup",
    primary: "0B2241",
    secondary: "1E3A5F",
    accent: "C8922A",
    accentSoft: "FEF3C7",
    surface: "F8FAFC",
    cardBg: "FFFFFF",
    border: "E2E8F0",
    textDark: "0F172A",
    textMuted: "64748B",
    danger: "E11D48",
    success: "059669",
    chartColors: [
      "0B2241",
      "C8922A",
      "2563EB",
      "10B981",
      "F59E0B",
      "E11D48",
      "7C3AED",
    ],
  },
  indigo: {
    id: "indigo",
    nama: "Corporate Indigo",
    deskripsi: "Biru indigo modern & bersih",
    primary: "312E81",
    secondary: "4F46E5",
    accent: "0EA5E9",
    accentSoft: "E0F2FE",
    surface: "F8FAFC",
    cardBg: "FFFFFF",
    border: "E2E8F0",
    textDark: "0F172A",
    textMuted: "64748B",
    danger: "E11D48",
    success: "059669",
    chartColors: [
      "4F46E5",
      "0EA5E9",
      "10B981",
      "F59E0B",
      "EC4899",
      "8B5CF6",
      "64748B",
    ],
  },
  slate: {
    id: "slate",
    nama: "Executive Slate",
    deskripsi: "Minimalis profesional emerald",
    primary: "0F172A",
    secondary: "334155",
    accent: "10B981",
    accentSoft: "D1FAE5",
    surface: "F8FAFC",
    cardBg: "FFFFFF",
    border: "E2E8F0",
    textDark: "0F172A",
    textMuted: "64748B",
    danger: "E11D48",
    success: "059669",
    chartColors: [
      "0F172A",
      "10B981",
      "3B82F6",
      "F59E0B",
      "EF4444",
      "8B5CF6",
      "06B6D4",
    ],
  },
};

export const SLIDE_CATALOG: {
  id: SlideId;
  label: string;
  shortLabel: string;
  desc: string;
}[] = [
  {
    id: "cover",
    label: "Sampul Presentasi",
    shortLabel: "Sampul",
    desc: "Judul, periode, lokasi, penyaji & logo",
  },
  {
    id: "ringkasan",
    label: "Ringkasan Eksekutif",
    shortLabel: "Ringkasan",
    desc: "KPI utama Devices & Troubleshooting",
  },
  {
    id: "tren-device",
    label: "Tren Pengadaan Perangkat",
    shortLabel: "Tren Device",
    desc: "Grafik perangkat baru per bulan & YoY",
  },
  {
    id: "distribusi-device",
    label: "Distribusi Perangkat Baru",
    shortLabel: "Distribusi",
    desc: "Pecahan per jenis, perusahaan & status",
  },
  {
    id: "daftar-device",
    label: "Daftar Perangkat Baru",
    shortLabel: "Daftar Device",
    desc: "Tabel pengadaan perangkat utama periode ini",
  },
  {
    id: "usia-device",
    label: "Analisis Usia & Peremajaan",
    shortLabel: "Usia Aset",
    desc: "Sebaran usia perangkat aktif & prioritas ganti",
  },
  {
    id: "garansi-device",
    label: "Status & Monitoring Garansi",
    shortLabel: "Garansi",
    desc: "Cakupan garansi perangkat aktif & daftar segera habis/expired",
  },
  {
    id: "rekonsiliasi",
    label: "Rekonsiliasi & Mutasi Aset",
    shortLabel: "Rekonsiliasi",
    desc: "Saldo awal vs akhir tahun, pembelian & pengurangan status",
  },
  {
    id: "tren-tiket",
    label: "Ringkasan & Tren Tiket",
    shortLabel: "Tren Tiket",
    desc: "KPI support & grafik tiket bulanan",
  },
  {
    id: "distribusi-tiket",
    label: "Kategori, Divisi & Urgency Tiket",
    shortLabel: "Analisis Tiket",
    desc: "Breakdown kategori, divisi, urgency & tiket prioritas",
  },
  {
    id: "kesimpulan",
    label: "Kesimpulan & Rekomendasi",
    shortLabel: "Kesimpulan",
    desc: "Poin insight utama & catatan tindak lanjut",
  },
];

export const DEFAULT_SELECTED_SLIDES: SlideId[] = SLIDE_CATALOG.map(
  (s) => s.id,
);

export type PresentationConfig = {
  judul: string;
  subjudul: string;
  penyaji: string;
  themeId: ThemeId;
  selectedSlides: SlideId[];
  catatanKustom: string[];
};

export type AgeBracketItem = {
  key: string;
  label: string;
  jumlah: number;
  persen: number;
  color: string;
};

export type OldestDeviceItem = {
  id: number;
  nama: string;
  jenis: string;
  perusahaan: string;
  cabang: string;
  pengguna: string;
  tglBeliStr: string;
  usiaLabel: string;
  usiaTahun: number;
};

export type WarrantyPriorityItem = {
  id: number;
  nama: string;
  jenis: string;
  perusahaan: string;
  cabang: string;
  pengguna: string;
  tglBerakhirStr: string;
  statusLabel: string;
  kode: StatusGaransiKode;
  jenisGaransi: string;
  vendorGaransi: string;
};

export type TopDeviceRow = {
  id: number;
  nama: string;
  jenis: string;
  perusahaan: string;
  cabang: string;
  pengguna: string;
  status: string;
  tglBeliStr: string;
  hargaBeli: number | null;
};

export type TopTicketRow = {
  id: number;
  noTiket: string | null;
  judul: string;
  kategori: string;
  divisi: string;
  prioritas: string;
  status: string;
  tglLaporStr: string;
  tglSelesaiStr: string;
  durasiLabel: string;
  perusahaan: string;
  cabang: string;
  teknisi: string;
};

export type PresentationReconciliationRow = {
  kategori: string;
  saldoAwal: number;
  pembelian: number;
  rusak: number;
  hilang: number;
  disposal: number;
  totalPengurangan: number;
  saldoAkhirSeharusnya: number;
  saldoAkhirAktual: number;
  nettPerubahan: number;
  selisih: number;
};

export type PresentationReconciliation = {
  tahun: number;
  tahunSebelumnya: number;
  isTahunBerjalan: boolean;
  ringkasan: ReconciliationSummary;
  perKategori: PresentationReconciliationRow[];
};

export type PresentationMetrics = {
  startDate: string;
  endDate: string;
  periodeLabel: string;
  labelLokasi: string;
  bandingkan: boolean;
  tanggalBuat: string;
  devices: {
    ringkasan: RingkasanDevice;
    ringkasanSebelumnya: RingkasanDevice | null;
    trenBulanan: TrenBulanan[];
    perJenis: Breakdown[];
    perPerusahaan: Breakdown[];
    perStatus: Breakdown[];
    puncakBulan: { bulan: string; jumlah: number } | null;
    topDevices: TopDeviceRow[];
    totalDevicesDaftar: number;
  };
  usia: {
    totalAktif: number;
    rataRataUsiaTahun: number;
    diAtas3Tahun: number;
    diAtas5Tahun: number;
    totalNilaiAset: number;
    brackets: AgeBracketItem[];
    topTertua: OldestDeviceItem[];
  };
  garansi: {
    totalAktif: number;
    sudahTerdata: number;
    persenTerdata: number;
    ambangHari: number;
    aktif: number;
    segeraHabis: number;
    expired: number;
    tidakBergaransi: number;
    belumTerdata: number;
    brackets: AgeBracketItem[];
    topPrioritas: WarrantyPriorityItem[];
  };
  rekonsiliasi: PresentationReconciliation;
  tiket: {
    ringkasan: RingkasanTiket;
    ringkasanSebelumnya: RingkasanTiket | null;
    tingkatPenyelesaian: number;
    trenBulanan: TrenBulanan[];
    perKategori: Breakdown[];
    perDivisi: Breakdown[];
    perUrgency: Breakdown[];
    perStatus: Breakdown[];
    puncakBulan: { bulan: string; jumlah: number } | null;
    topPrioritas: TopTicketRow[];
    totalTiketDaftar: number;
  };
  autoInsights: string[];
};

export type GeneratePptxRequest = {
  config: PresentationConfig;
  metrics: PresentationMetrics;
};

export function formatRupiah(nominal: number | null | undefined): string {
  if (nominal === null || nominal === undefined) return "-";
  return "Rp " + Math.round(nominal).toLocaleString("id-ID");
}

export function formatRupiahRingkas(nominal: number): string {
  if (nominal >= 1_000_000_000) {
    return `Rp ${(nominal / 1_000_000_000).toFixed(2).replace(".", ",")} M`;
  }
  if (nominal >= 1_000_000) {
    return `Rp ${(nominal / 1_000_000).toFixed(1).replace(".", ",")} Jt`;
  }
  return formatRupiah(nominal);
}

export function fmtTanggalSingkat(value: Date | string | null): string {
  if (!value) return "-";
  const d =
    typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())
      ? new Date(`${value.trim()}T00:00:00+07:00`)
      : new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  });
}

export function formatDurasiHari(
  durasiHari: number | null | undefined,
): string {
  if (durasiHari === null || durasiHari === undefined) return "-";
  if (durasiHari === 0) return "Hari sama";
  return `${durasiHari} hari`;
}

export function formatRataDurasi(
  rataRataDurasiHari: number | null | undefined,
): string {
  if (rataRataDurasiHari === null || rataRataDurasiHari === undefined) {
    return "-";
  }
  if (rataRataDurasiHari === 0) return "hari sama";
  return `${String(rataRataDurasiHari).replace(".", ",")} hari`;
}

export function hitungPersenPerubahan(
  sekarang: number,
  sebelumnya: number | null | undefined,
): number | null {
  if (sebelumnya === null || sebelumnya === undefined) return null;
  if (sebelumnya === 0) return sekarang === 0 ? 0 : null;
  return ((sekarang - sebelumnya) / sebelumnya) * 100;
}

export function formatYoYLabel(
  sekarang: number,
  sebelumnya: number | null | undefined,
  bandingkan: boolean,
): { text: string; tone: "up" | "down" | "flat" | "none" } {
  if (!bandingkan || sebelumnya === null || sebelumnya === undefined) {
    return { text: "", tone: "none" };
  }
  const pct = hitungPersenPerubahan(sekarang, sebelumnya);
  if (pct === null) {
    return { text: "Baru (thn lalu: 0)", tone: "up" };
  }
  if (pct > 0.05) {
    return { text: `+${pct.toFixed(1)}% vs thn lalu`, tone: "up" };
  }
  if (pct < -0.05) {
    return { text: `${pct.toFixed(1)}% vs thn lalu`, tone: "down" };
  }
  return { text: "Sama dgn thn lalu", tone: "flat" };
}

function hitungUsiaTahunDesimal(tglBeli: Date | string | null): number | null {
  if (!tglBeli) return null;
  const beli = new Date(tglBeli);
  if (Number.isNaN(beli.getTime())) return null;
  const diffMs = Date.now() - beli.getTime();
  if (diffMs < 0) return 0;
  return diffMs / (1000 * 60 * 60 * 24 * 365.25);
}

export function buildPresentationMetrics({
  startDate,
  endDate,
  bandingkan,
  labelLokasi,
  dataDevices,
  dataTiket,
  dataUsiaDevices,
  dataRekonsiliasi,
}: {
  startDate: string;
  endDate: string;
  bandingkan: boolean;
  labelLokasi: string;
  dataDevices: LaporanDevice;
  dataTiket: LaporanTiket;
  dataUsiaDevices: DeviceBaruItem[];
  dataRekonsiliasi: LaporanRekonsiliasi;
}): PresentationMetrics {
  const periodeLabel = `${fmtTanggalSingkat(startDate)} – ${fmtTanggalSingkat(endDate)}`;
  const tanggalBuat = fmtTanggalSingkat(new Date());

  // Peak month devices
  let puncakDevice: { bulan: string; jumlah: number } | null = null;
  for (const t of dataDevices.trenBulanan) {
    if (!puncakDevice || t.periodeIni > puncakDevice.jumlah) {
      puncakDevice = { bulan: t.bulan, jumlah: t.periodeIni };
    }
  }
  if (puncakDevice && puncakDevice.jumlah === 0) puncakDevice = null;

  const topDevices: TopDeviceRow[] = dataDevices.devicesPeriodeIni
    .slice(0, 8)
    .map((d) => ({
      id: d.id,
      nama: d.nama,
      jenis: d.jenis,
      perusahaan: d.perusahaan,
      cabang: d.cabang,
      pengguna: d.pengguna,
      status: d.status,
      tglBeliStr: fmtTanggalSingkat(d.tglBeli),
      hargaBeli: d.hargaBeli,
    }));

  // Usia perangkat aktif keseluruhan
  const enrichedUsia = dataUsiaDevices.map((d) => ({
    ...d,
    usiaTahun: hitungUsiaTahunDesimal(d.tglBeli),
  }));

  const denganTgl = enrichedUsia.filter(
    (d): d is typeof d & { usiaTahun: number } => d.usiaTahun !== null,
  );
  const totalUsia = denganTgl.reduce((sum, d) => sum + d.usiaTahun, 0);
  const rataRataUsiaTahun =
    denganTgl.length > 0 ? totalUsia / denganTgl.length : 0;

  let lt1 = 0;
  let b1to3 = 0;
  let b3to5 = 0;
  let gt5 = 0;
  let unknown = 0;

  for (const d of enrichedUsia) {
    if (d.usiaTahun === null) unknown++;
    else if (d.usiaTahun < 1) lt1++;
    else if (d.usiaTahun <= 3) b1to3++;
    else if (d.usiaTahun <= 5) b3to5++;
    else gt5++;
  }

  const totalAktifUsia = enrichedUsia.length;
  const pct = (n: number) =>
    totalAktifUsia > 0 ? Math.round((n / totalAktifUsia) * 100) : 0;

  const brackets: AgeBracketItem[] = [
    {
      key: "lt1",
      label: "< 1 Tahun (Baru)",
      jumlah: lt1,
      persen: pct(lt1),
      color: "10B981",
    },
    {
      key: "1to3",
      label: "1 – 3 Tahun (Optimal)",
      jumlah: b1to3,
      persen: pct(b1to3),
      color: "2563EB",
    },
    {
      key: "3to5",
      label: "> 3 – 5 Tahun (Evaluasi)",
      jumlah: b3to5,
      persen: pct(b3to5),
      color: "F59E0B",
    },
    {
      key: "gt5",
      label: "> 5 Tahun (Prioritas Ganti)",
      jumlah: gt5,
      persen: pct(gt5),
      color: "E11D48",
    },
    {
      key: "unknown",
      label: "Tanpa Tanggal Beli",
      jumlah: unknown,
      persen: pct(unknown),
      color: "94A3B8",
    },
  ];

  const topTertua: OldestDeviceItem[] = [...denganTgl]
    .sort((a, b) => b.usiaTahun - a.usiaTahun)
    .slice(0, 6)
    .map((d) => ({
      id: d.id,
      nama: d.nama,
      jenis: d.jenis,
      perusahaan: d.perusahaan,
      cabang: d.cabang,
      pengguna: d.pengguna,
      tglBeliStr: fmtTanggalSingkat(d.tglBeli),
      usiaLabel: hitungUsia(d.tglBeli),
      usiaTahun: Number(d.usiaTahun.toFixed(1)),
    }));

  const totalNilaiAset = enrichedUsia.reduce(
    (sum, d) => sum + (d.hargaBeli ?? 0),
    0,
  );

  // Analisis garansi perangkat aktif (ambang default 90 hari)
  const ambangGaransiHari = DEFAULT_AMBANG_SEGERA_HABIS_HARI;
  const enrichedGaransi = dataUsiaDevices.map((d) => ({
    ...d,
    garansi: evaluasiGaransi(d, { ambangHari: ambangGaransiHari }),
  }));

  let garansiAktif = 0;
  let garansiSegeraHabis = 0;
  let garansiExpired = 0;
  let garansiTidak = 0;
  let garansiBelum = 0;

  for (const item of enrichedGaransi) {
    switch (item.garansi.kode) {
      case "aktif":
        garansiAktif++;
        break;
      case "segera_habis":
        garansiSegeraHabis++;
        break;
      case "expired":
        garansiExpired++;
        break;
      case "tidak_bergaransi":
        garansiTidak++;
        break;
      default:
        garansiBelum++;
        break;
    }
  }

  const garansiSudahTerdata = totalAktifUsia - garansiBelum;
  const garansiPersenTerdata =
    totalAktifUsia > 0
      ? Math.round((garansiSudahTerdata / totalAktifUsia) * 100)
      : 0;

  const garansiBrackets: AgeBracketItem[] = [
    {
      key: "aktif",
      label: `Garansi Aktif (> ${ambangGaransiHari} hari)`,
      jumlah: garansiAktif,
      persen:
        totalAktifUsia > 0
          ? Math.round((garansiAktif / totalAktifUsia) * 100)
          : 0,
      color: "10B981",
    },
    {
      key: "segera_habis",
      label: `Segera Habis (1–${ambangGaransiHari} hari)`,
      jumlah: garansiSegeraHabis,
      persen:
        totalAktifUsia > 0
          ? Math.round((garansiSegeraHabis / totalAktifUsia) * 100)
          : 0,
      color: "F59E0B",
    },
    {
      key: "expired",
      label: "Garansi Expired",
      jumlah: garansiExpired,
      persen:
        totalAktifUsia > 0
          ? Math.round((garansiExpired / totalAktifUsia) * 100)
          : 0,
      color: "E11D48",
    },
    {
      key: "tidak_bergaransi",
      label: "Tidak Bergaransi",
      jumlah: garansiTidak,
      persen:
        totalAktifUsia > 0
          ? Math.round((garansiTidak / totalAktifUsia) * 100)
          : 0,
      color: "64748B",
    },
    {
      key: "belum_terdata",
      label: "Belum Terdata",
      jumlah: garansiBelum,
      persen:
        totalAktifUsia > 0
          ? Math.round((garansiBelum / totalAktifUsia) * 100)
          : 0,
      color: "CBD5E1",
    },
  ];

  const prioritasGaransiRank = (kode: StatusGaransiKode): number => {
    switch (kode) {
      case "segera_habis":
        return 0;
      case "expired":
        return 1;
      case "aktif":
        return 2;
      default:
        return 3;
    }
  };

  const topGaransiPrioritas: WarrantyPriorityItem[] = enrichedGaransi
    .filter(
      (d) =>
        d.garansi.kode === "segera_habis" ||
        d.garansi.kode === "expired" ||
        d.garansi.kode === "aktif",
    )
    .sort((a, b) => {
      const rDiff =
        prioritasGaransiRank(a.garansi.kode) -
        prioritasGaransiRank(b.garansi.kode);
      if (rDiff !== 0) return rDiff;
      if (a.garansi.kode === "expired") {
        return (
          (b.garansi.sisaHari ?? Number.MIN_SAFE_INTEGER) -
          (a.garansi.sisaHari ?? Number.MIN_SAFE_INTEGER)
        );
      }
      return (
        (a.garansi.sisaHari ?? Number.MAX_SAFE_INTEGER) -
        (b.garansi.sisaHari ?? Number.MAX_SAFE_INTEGER)
      );
    })
    .slice(0, 6)
    .map((d) => ({
      id: d.id,
      nama: d.nama,
      jenis: d.jenis,
      perusahaan: d.perusahaan,
      cabang: d.cabang,
      pengguna: d.pengguna,
      tglBerakhirStr: formatTanggalGaransiId(d.garansi.tglBerakhirAcuan),
      statusLabel: d.garansi.label,
      kode: d.garansi.kode,
      jenisGaransi: d.jenisGaransi ?? "-",
      vendorGaransi: d.vendorGaransi ?? "-",
    }));

  // Tiket troubleshooting
  const {
    totalTiket,
    totalSelesai,
    totalAktif: totalTiketAktif,
    totalKritis,
    rataRataDurasiHari,
  } = dataTiket.ringkasan;
  const tingkatPenyelesaian =
    totalTiket > 0 ? Math.round((totalSelesai / totalTiket) * 100) : 100;

  let puncakTiket: { bulan: string; jumlah: number } | null = null;
  for (const t of dataTiket.trenBulanan) {
    if (!puncakTiket || t.periodeIni > puncakTiket.jumlah) {
      puncakTiket = { bulan: t.bulan, jumlah: t.periodeIni };
    }
  }
  if (puncakTiket && puncakTiket.jumlah === 0) puncakTiket = null;

  // Prioritaskan tiket kritis atau aktif di daftar sorotan
  const sortedTiket = [...dataTiket.tiketPeriodeIni].sort((a, b) => {
    const score = (item: typeof a) => {
      let s = 0;
      if (item.status !== "Selesai") s += 4;
      if (item.prioritas === "Pekerjaan berhenti") s += 2;
      else if (item.prioritas === "Mengganggu pekerjaan") s += 1;
      return s;
    };
    const diff = score(b) - score(a);
    if (diff !== 0) return diff;
    return new Date(b.tglLapor).getTime() - new Date(a.tglLapor).getTime();
  });

  const topPrioritas: TopTicketRow[] = sortedTiket.slice(0, 6).map((t) => ({
    id: t.id,
    noTiket: t.noTiket,
    judul: t.judul,
    kategori: t.kategori,
    divisi: t.divisi,
    prioritas: t.prioritas,
    status: t.status,
    tglLaporStr: fmtTanggalSingkat(t.tglLapor),
    tglSelesaiStr: fmtTanggalSingkat(t.tglSelesai),
    durasiLabel: formatDurasiHari(t.durasiHari),
    perusahaan: t.perusahaan,
    cabang: t.cabang,
    teknisi: t.teknisi,
  }));

  const rekRingkasan = dataRekonsiliasi.ringkasan;
  const rekPerKategori: PresentationReconciliationRow[] =
    dataRekonsiliasi.perKategori.map((row) => ({
      kategori: row.kategori,
      saldoAwal: row.saldoAwal,
      pembelian: row.pembelian,
      rusak: row.rusak,
      hilang: row.hilang,
      disposal: row.disposal,
      totalPengurangan: row.totalPengurangan,
      saldoAkhirSeharusnya: row.saldoAkhirSeharusnya,
      saldoAkhirAktual: row.saldoAkhirAktual,
      nettPerubahan: row.nettPerubahan,
      selisih: row.selisih,
    }));

  // Auto-generate insight eksekutif berdasarkan data aktual
  const autoInsights: string[] = [];

  const yoyDev = formatYoYLabel(
    dataDevices.ringkasan.totalPerangkatBaru,
    dataDevices.ringkasanSebelumnya?.totalPerangkatBaru,
    bandingkan,
  );
  const topJenis = dataDevices.perJenis[0];
  autoInsights.push(
    `Pengadaan periode ${periodeLabel} mencatat ${dataDevices.ringkasan.totalPerangkatBaru} perangkat baru dengan total nilai ${formatRupiah(dataDevices.ringkasan.totalNilaiPembelian)}${yoyDev.text ? ` (${yoyDev.text})` : ""}${topJenis ? `, didominasi jenis ${topJenis.nama} (${topJenis.jumlah} unit)` : ""}.`,
  );

  const nettRek =
    rekRingkasan.nettPerubahan > 0
      ? `+${rekRingkasan.nettPerubahan}`
      : String(rekRingkasan.nettPerubahan);
  autoInsights.push(
    `Rekonsiliasi aset ${dataRekonsiliasi.tahun}: perangkat aktif berubah dari ${rekRingkasan.saldoAwal} unit (31 Des ${dataRekonsiliasi.tahunSebelumnya}) menjadi ${rekRingkasan.saldoAkhirAktual} unit (Nett ${nettRek}), dengan +${rekRingkasan.pembelian} pembelian dan -${rekRingkasan.totalPengurangan} pengurangan (Rusak ${rekRingkasan.rusak}, Hilang ${rekRingkasan.hilang}, Disposal/Tdk Dipakai ${rekRingkasan.disposal}; Selisih ${rekRingkasan.selisih}).`,
  );

  if (totalAktifUsia > 0) {
    autoInsights.push(
      `Dari total ${totalAktifUsia} perangkat aktif (rata-rata usia ${rataRataUsiaTahun.toFixed(1)} tahun), terdapat ${gt5} perangkat berusia > 5 tahun dan ${b3to5} perangkat berusia 3–5 tahun yang perlu diprioritaskan dalam rencana peremajaan.`,
    );
    if (garansiSegeraHabis > 0) {
      autoInsights.push(
        `Status garansi perangkat aktif: ${garansiAktif} aktif, ${garansiSegeraHabis} segera habis dalam ≤ ${ambangGaransiHari} hari (perlu pengecekan/klaim sebelum jatuh tempo), ${garansiExpired} expired, dan ${garansiBelum} belum terdata (cakupan ${garansiPersenTerdata}%).`,
      );
    } else if (garansiSudahTerdata > 0) {
      autoInsights.push(
        `Status garansi perangkat aktif (cakupan ${garansiPersenTerdata}%): ${garansiAktif} aktif, ${garansiExpired} expired, ${garansiTidak} tanpa garansi, dan ${garansiBelum} unit masih perlu dilengkapi data garansinya.`,
      );
    }
  }

  const topKat = dataTiket.perKategori[0];
  const topDivisi = dataTiket.perDivisi.find((div) => div.nama !== "-");
  if (totalTiket > 0) {
    const avgPart =
      rataRataDurasiHari !== null
        ? `, rata-rata selesai ${formatRataDurasi(rataRataDurasiHari)}`
        : "";
    const topKatPart = topKat
      ? `. Kategori terbanyak: ${topKat.nama} (${topKat.jumlah} tiket)`
      : "";
    const topDivPart = topDivisi
      ? `${topKat ? ", divisi terbanyak: " : ". Divisi terbanyak: "}${topDivisi.nama} (${topDivisi.jumlah} tiket)`
      : "";
    autoInsights.push(
      `Tim IT menangani ${totalTiket} tiket troubleshooting dengan tingkat penyelesaian ${tingkatPenyelesaian}% (${totalSelesai} selesai${avgPart}, ${totalTiketAktif} masih aktif, ${totalKritis} berdampak pekerjaan berhenti)${topKatPart}${topDivPart}.`,
    );
  } else {
    autoInsights.push(
      `Tidak tercatat tiket troubleshooting baru pada periode ${periodeLabel} untuk cakupan ${labelLokasi}.`,
    );
  }

  if (rekRingkasan.selisih !== 0) {
    autoInsights.push(
      `Terdeteksi selisih rekonsiliasi sebesar ${rekRingkasan.selisih > 0 ? `+${rekRingkasan.selisih}` : rekRingkasan.selisih} unit pada tahun ${dataRekonsiliasi.tahun}; disarankan audit riwayat perubahan status perangkat (mis. perangkat yang direaktivasi).`,
    );
  } else if (dataDevices.ringkasan.totalBermasalah > 0) {
    autoInsights.push(
      `Perlu evaluasi terhadap ${dataDevices.ringkasan.totalBermasalah} perangkat pengadaan baru yang berstatus Rusak/Perbaikan untuk klaim garansi atau penggantian unit.`,
    );
  } else if (unknown > 0 || rekRingkasan.tanpaTglBeliCount > 0) {
    const missingCount = Math.max(unknown, rekRingkasan.tanpaTglBeliCount);
    autoInsights.push(
      `Terdapat ${missingCount} perangkat yang belum memiliki data tanggal beli; disarankan melengkapi tanggal pembelian agar analisis usia & rekonsiliasi tahunan semakin akurat.`,
    );
  } else {
    autoInsights.push(
      `Kondisi inventaris terpantau sehat dan seimbang (Selisih rekonsiliasi 0, 0 unit pengadaan baru bermasalah) dengan pencatatan tanggal beli lengkap.`,
    );
  }

  return {
    startDate,
    endDate,
    periodeLabel,
    labelLokasi,
    bandingkan,
    tanggalBuat,
    devices: {
      ringkasan: dataDevices.ringkasan,
      ringkasanSebelumnya: dataDevices.ringkasanSebelumnya,
      trenBulanan: dataDevices.trenBulanan,
      perJenis: dataDevices.perJenis,
      perPerusahaan: dataDevices.perPerusahaan,
      perStatus: dataDevices.perStatus,
      puncakBulan: puncakDevice,
      topDevices,
      totalDevicesDaftar: dataDevices.devicesPeriodeIni.length,
    },
    usia: {
      totalAktif: totalAktifUsia,
      rataRataUsiaTahun: Number(rataRataUsiaTahun.toFixed(1)),
      diAtas3Tahun: b3to5 + gt5,
      diAtas5Tahun: gt5,
      totalNilaiAset,
      brackets,
      topTertua,
    },
    garansi: {
      totalAktif: totalAktifUsia,
      sudahTerdata: garansiSudahTerdata,
      persenTerdata: garansiPersenTerdata,
      ambangHari: ambangGaransiHari,
      aktif: garansiAktif,
      segeraHabis: garansiSegeraHabis,
      expired: garansiExpired,
      tidakBergaransi: garansiTidak,
      belumTerdata: garansiBelum,
      brackets: garansiBrackets,
      topPrioritas: topGaransiPrioritas,
    },
    rekonsiliasi: {
      tahun: dataRekonsiliasi.tahun,
      tahunSebelumnya: dataRekonsiliasi.tahunSebelumnya,
      isTahunBerjalan: dataRekonsiliasi.isTahunBerjalan,
      ringkasan: rekRingkasan,
      perKategori: rekPerKategori,
    },
    tiket: {
      ringkasan: dataTiket.ringkasan,
      ringkasanSebelumnya: dataTiket.ringkasanSebelumnya,
      tingkatPenyelesaian,
      trenBulanan: dataTiket.trenBulanan,
      perKategori: dataTiket.perKategori,
      perDivisi: dataTiket.perDivisi,
      perUrgency: dataTiket.perUrgency,
      perStatus: dataTiket.perStatus,
      puncakBulan: puncakTiket,
      topPrioritas,
      totalTiketDaftar: dataTiket.tiketPeriodeIni.length,
    },
    autoInsights,
  };
}
