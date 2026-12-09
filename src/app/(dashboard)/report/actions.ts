// src/app/(dashboard)/report/actions.ts
"use server";

import prisma from "@/lib/prisma";
import { WHERE_DEVICE_AKTIF } from "@/lib/status-filter";
import { requireRole } from "@/lib/auth";
import { toDbDateValue } from "@/lib/device-status-history";
import {
  hitungRekonsiliasiTahunan,
  type ReconciliationReport,
} from "@/lib/reconciliation";

export type {
  ReconciliationCategoryRow,
  ReconciliationDeviceDetail,
  ReconciliationReport,
  ReconciliationSummary,
} from "@/lib/reconciliation";

export type LaporanRekonsiliasi = ReconciliationReport & {
  kategoriList: { id: number; nama: string }[];
};

export type RingkasanDevice = {
  totalPerangkatBaru: number;
  totalNilaiPembelian: number;
  totalAktif: number;
  totalBermasalah: number;
};

export type RingkasanTiket = {
  totalTiket: number;
  totalSelesai: number;
  totalAktif: number;
  totalKritis: number;
  rataRataDurasiHari: number | null;
  totalSelesaiHariSama: number;
};

export type TrenBulanan = {
  bulan: string;
  tahun: number;
  bulanIndex: number;
  periodeIni: number;
  periodeSebelumnya: number | null;
};

export type Breakdown = { nama: string; jumlah: number };

export type DeviceBaruItem = {
  id: number;
  nama: string;
  kodeInventaris: string | null;
  merk: string | null;
  tipe: string | null;
  serialNumber: string | null;
  jenis: string;
  perusahaan: string;
  cabang: string;
  pengguna: string;
  status: string;
  tglBeli: Date | null;
  hargaBeli: number | null;
  tglGaransiMulai: Date | null;
  durasiGaransiBulan: number | null;
  tglGaransiBerakhir: Date | null;
  jenisGaransi: string | null;
  vendorGaransi: string | null;
};

export type TiketLaporanItem = {
  id: number;
  noTiket: string | null;
  judul: string;
  kategori: string;
  prioritas: string;
  status: string;
  tglLapor: Date;
  tglSelesai: Date | null;
  durasiHari: number | null;
  divisi: string;
  perusahaan: string;
  cabang: string;
  deviceId: number | null;
  deviceNama: string | null;
  deviceKode: string | null;
  pelapor: string;
  userTerkendala: string;
  teknisi: string;
};

export type LaporanDevice = {
  ringkasan: RingkasanDevice;
  ringkasanSebelumnya: RingkasanDevice | null;
  trenBulanan: TrenBulanan[];
  perJenis: Breakdown[];
  perPerusahaan: Breakdown[];
  perStatus: Breakdown[];
  devicesPeriodeIni: DeviceBaruItem[];
  devicesSebelumnya: DeviceBaruItem[];
};

export type LaporanTiket = {
  ringkasan: RingkasanTiket;
  ringkasanSebelumnya: RingkasanTiket | null;
  trenBulanan: TrenBulanan[];
  perKategori: Breakdown[];
  perUrgency: Breakdown[];
  perStatus: Breakdown[];
  perDivisi: Breakdown[];
  tiketPeriodeIni: TiketLaporanItem[];
  tiketSebelumnya: TiketLaporanItem[];
};

// ===== Tabel detail Device (bisa di-sort, difilter, & diekspor) =====
export type DetailDeviceRow = {
  id: number;
  nama: string;
  kodeInventaris: string | null;
  jenis: string;
  perusahaan: string;
  cabang: string;
  pengguna: string;
  status: string;
  tglBeli: Date | null;
  jumlahPerubahanUser: number;
  jumlahPerubahanPerusahaan: number;
  jumlahPerubahanCabang: number;
  jumlahPerubahanStatus: number;
};

export type JenisPerubahan = "User" | "Perusahaan" | "Cabang" | "Status";

export type RiwayatPerubahanRow = {
  deviceId: number;
  deviceNama: string;
  kodeInventaris: string | null;
  jenisPerubahan: JenisPerubahan;
  dari: string;
  ke: string;
  tanggal: Date;
  catatan?: string | null;
};

export type OpsiFilter = {
  companies: { id: number; nama: string }[];
  branches: { id: number; nama: string; companyId: number | null }[];
};

const NAMA_BULAN = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

const WIB_DATE_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function parseTanggalWib(dateStr: string, endOfDay: boolean): Date {
  const clean = dateStr.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    return new Date(
      `${clean}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}+07:00`,
    );
  }
  const d = new Date(clean);
  if (Number.isNaN(d.getTime())) return new Date();
  if (endOfDay) d.setHours(23, 59, 59, 999);
  return d;
}

function getWibYearMonth(d: Date): { tahun: number; bulan: number } {
  const [yStr, mStr] = WIB_DATE_FORMATTER.format(d).split("-");
  return { tahun: Number(yStr), bulan: Number(mStr) - 1 };
}

function hitungDurasiHariWib(
  tglLapor: Date,
  tglSelesai: Date | null,
): number | null {
  if (!tglSelesai) return null;
  const startDay = WIB_DATE_FORMATTER.format(new Date(tglLapor));
  const endDay = WIB_DATE_FORMATTER.format(new Date(tglSelesai));
  const ms =
    Date.parse(`${endDay}T00:00:00Z`) - Date.parse(`${startDay}T00:00:00Z`);
  if (Number.isNaN(ms)) return null;
  return Math.max(0, Math.round(ms / (1000 * 60 * 60 * 24)));
}

function normalisasiRentang(startDate: string, endDate: string): { start: Date; end: Date } {
  let start = parseTanggalWib(startDate, false);
  let end = parseTanggalWib(endDate, true);
  if (start > end) {
    start = parseTanggalWib(endDate, false);
    end = parseTanggalWib(startDate, true);
  }
  return { start, end };
}

function periodeSetahunSebelumnya(start: Date, end: Date): { start: Date; end: Date } {
  const shiftYear = (d: Date, endOfDay: boolean) => {
    const [yStr, mStr, dStr] = WIB_DATE_FORMATTER.format(d).split("-");
    const prevY = Number(yStr) - 1;
    // Hindari 29 Feb di tahun non-kabisat
    const dayNum =
      mStr === "02" && dStr === "29" && prevY % 4 !== 0 ? "28" : dStr;
    return parseTanggalWib(`${prevY}-${mStr}-${dayNum}`, endOfDay);
  };
  return { start: shiftYear(start, false), end: shiftYear(end, true) };
}

function labelBulanUrut(
  start: Date,
  end: Date
): { label: string; tahun: number; bulan: number }[] {
  const hasil: { label: string; tahun: number; bulan: number }[] = [];
  const startYm = getWibYearMonth(start);
  const endYm = getWibYearMonth(end);
  const cursor = new Date(startYm.tahun, startYm.bulan, 1);
  const batas = new Date(endYm.tahun, endYm.bulan, 1);

  while (cursor <= batas) {
    const tahun = cursor.getFullYear();
    const bulan = cursor.getMonth();
    hasil.push({ label: `${NAMA_BULAN[bulan]} ${String(tahun).slice(-2)}`, tahun, bulan });
    cursor.setMonth(cursor.getMonth() + 1);
  }

  return hasil;
}

function kelompokkan<T>(items: T[], keyFn: (item: T) => string): Breakdown[] {
  const map = new Map<string, number>();
  for (const item of items) {
    const key = keyFn(item);
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return Array.from(map.entries())
    .map(([nama, jumlah]) => ({ nama, jumlah }))
    .sort((a, b) => b.jumlah - a.jumlah);
}

function hitungRingkasanDevice<T extends { hargaBeli: unknown; status: string }>(
  devices: T[]
): RingkasanDevice {
  const totalPerangkatBaru = devices.length;
  const totalNilaiPembelian = devices.reduce(
    (sum, d) => sum + (d.hargaBeli ? Number(d.hargaBeli) : 0),
    0
  );
  const totalAktif = devices.filter(
    (d) => d.status === "Aktif" || d.status === "Available"
  ).length;
  const totalBermasalah = devices.filter(
    (d) => d.status === "Rusak" || d.status === "Perbaikan" || d.status === "Hilang"
  ).length;
  return { totalPerangkatBaru, totalNilaiPembelian, totalAktif, totalBermasalah };
}

function hitungRingkasanTiket<
  T extends {
    status: string;
    prioritas: string;
    tglLapor: Date;
    tglSelesai: Date | null;
  },
>(tikets: T[]): RingkasanTiket {
  const totalTiket = tikets.length;
  const totalSelesai = tikets.filter((t) => t.status === "Selesai").length;
  const totalAktif = totalTiket - totalSelesai;
  const totalKritis = tikets.filter((t) => t.prioritas === "Pekerjaan berhenti").length;

  const durasiList: number[] = [];
  for (const t of tikets) {
    const dur = hitungDurasiHariWib(t.tglLapor, t.tglSelesai);
    if (dur !== null) durasiList.push(dur);
  }
  const rataRataDurasiHari =
    durasiList.length > 0
      ? Number(
          (
            durasiList.reduce((sum, v) => sum + v, 0) / durasiList.length
          ).toFixed(1),
        )
      : null;
  const totalSelesaiHariSama = durasiList.filter((d) => d === 0).length;

  return {
    totalTiket,
    totalSelesai,
    totalAktif,
    totalKritis,
    rataRataDurasiHari,
    totalSelesaiHariSama,
  };
}

function toNullableInt(value: number | null | undefined): number | null {
  return value && value > 0 ? value : null;
}

const SELECT_DEVICE_LAPORAN = {
  id: true,
  nama: true,
  kodeInventaris: true,
  merk: true,
  tipe: true,
  serialNumber: true,
  hargaBeli: true,
  status: true,
  tglBeli: true,
  tglGaransiMulai: true,
  durasiGaransiBulan: true,
  tglGaransiBerakhir: true,
  jenisGaransi: true,
  vendorGaransi: true,
  type: { select: { nama: true } },
  company: { select: { nama: true } },
  branch: { select: { nama: true } },
  user: { select: { nama: true } },
} as const;

const SELECT_TIKET_LAPORAN = {
  id: true,
  noTiket: true,
  judul: true,
  kategori: true,
  prioritas: true,
  status: true,
  tglLapor: true,
  tglSelesai: true,
  divisi: true,
  deviceId: true,
  company: { select: { nama: true } },
  branch: { select: { nama: true } },
  device: { select: { nama: true, kodeInventaris: true } },
  user: { select: { nama: true } },
  userTerkendala: { select: { nama: true } },
  teknisi: { select: { nama: true } },
} as const;

function mapDeviceBaruItem(d: {
  id: number;
  nama: string;
  kodeInventaris: string | null;
  merk: string | null;
  tipe: string | null;
  serialNumber: string | null;
  hargaBeli: unknown;
  status: string;
  tglBeli: Date | null;
  tglGaransiMulai: Date | null;
  durasiGaransiBulan: number | null;
  tglGaransiBerakhir: Date | null;
  jenisGaransi: string | null;
  vendorGaransi: string | null;
  type: { nama: string } | null;
  company: { nama: string } | null;
  branch: { nama: string } | null;
  user: { nama: string } | null;
}): DeviceBaruItem {
  return {
    id: d.id,
    nama: d.nama,
    kodeInventaris: d.kodeInventaris,
    merk: d.merk,
    tipe: d.tipe,
    serialNumber: d.serialNumber,
    jenis: d.type?.nama ?? "Tanpa Jenis",
    perusahaan: d.company?.nama ?? "Belum Ditempatkan",
    cabang: d.branch?.nama ?? "-",
    pengguna: d.user?.nama ?? "-",
    status: d.status,
    tglBeli: d.tglBeli,
    hargaBeli: d.hargaBeli ? Number(d.hargaBeli) : null,
    tglGaransiMulai: d.tglGaransiMulai,
    durasiGaransiBulan: d.durasiGaransiBulan,
    tglGaransiBerakhir: d.tglGaransiBerakhir,
    jenisGaransi: d.jenisGaransi,
    vendorGaransi: d.vendorGaransi,
  };
}

function mapTiketLaporanItem(t: {
  id: number;
  noTiket: string | null;
  judul: string;
  kategori: string | null;
  prioritas: string;
  status: string;
  tglLapor: Date;
  tglSelesai: Date | null;
  divisi: string | null;
  deviceId: number | null;
  company: { nama: string } | null;
  branch: { nama: string } | null;
  device: { nama: string; kodeInventaris: string | null } | null;
  user: { nama: string } | null;
  userTerkendala: { nama: string } | null;
  teknisi: { nama: string } | null;
}): TiketLaporanItem {
  return {
    id: t.id,
    noTiket: t.noTiket,
    judul: t.judul,
    kategori: t.kategori?.trim() || "Tanpa Kategori",
    prioritas: t.prioritas,
    status: t.status,
    tglLapor: t.tglLapor,
    tglSelesai: t.tglSelesai,
    durasiHari: hitungDurasiHariWib(t.tglLapor, t.tglSelesai),
    divisi: t.divisi?.trim() || "Tanpa Divisi",
    perusahaan: t.company?.nama ?? "Belum Ditempatkan",
    cabang: t.branch?.nama ?? "-",
    deviceId: t.deviceId,
    deviceNama: t.device?.nama ?? null,
    deviceKode: t.device?.kodeInventaris ?? null,
    pelapor: t.user?.nama ?? "-",
    userTerkendala: t.userTerkendala?.nama ?? "-",
    teknisi: t.teknisi?.nama ?? "-",
  };
}

/** Daftar Perusahaan & Cabang untuk mengisi dropdown filter di halaman. */
export async function getOpsiFilter(): Promise<OpsiFilter> {
  await requireRole(["Admin"]);

  const [companies, branches] = await Promise.all([
    prisma.company.findMany({ select: { id: true, nama: true }, orderBy: { nama: "asc" } }),
    prisma.branch.findMany({
      select: { id: true, nama: true, companyId: true },
      orderBy: { nama: "asc" },
    }),
  ]);
  return { companies, branches };
}

/**
 * Mengambil data laporan Devices untuk satu rentang tanggal (berdasarkan
 * Tanggal Beli), mengecualikan perangkat non-aktif, dengan filter opsional
 * Perusahaan/Cabang, lengkap dengan tren bulanan, breakdown, daftar perangkat
 * baru, dan data pembanding.
 */
export async function getLaporanDevices(
  startDate: string,
  endDate: string,
  bandingkan: boolean,
  companyId?: number | null,
  branchId?: number | null
): Promise<LaporanDevice> {
  await requireRole(["Admin"]);

  const { start, end } = normalisasiRentang(startDate, endDate);
  const cId = toNullableInt(companyId);
  const bId = toNullableInt(branchId);
  const filterLokasi = {
    ...(cId ? { companyId: cId } : {}),
    ...(bId ? { branchId: bId } : {}),
  };

  const devicesPeriodeIniRaw = await prisma.device.findMany({
    where: {
      ...WHERE_DEVICE_AKTIF,
      tglBeli: { gte: start, lte: end },
      ...filterLokasi,
    },
    select: SELECT_DEVICE_LAPORAN,
    orderBy: [{ tglBeli: "desc" }, { nama: "asc" }],
  });

  const ringkasan = hitungRingkasanDevice(devicesPeriodeIniRaw);

  let ringkasanSebelumnya: RingkasanDevice | null = null;
  let devicesSebelumnyaRaw: typeof devicesPeriodeIniRaw = [];

  if (bandingkan) {
    const periodeLalu = periodeSetahunSebelumnya(start, end);
    devicesSebelumnyaRaw = await prisma.device.findMany({
      where: {
        ...WHERE_DEVICE_AKTIF,
        tglBeli: { gte: periodeLalu.start, lte: periodeLalu.end },
        ...filterLokasi,
      },
      select: SELECT_DEVICE_LAPORAN,
      orderBy: [{ tglBeli: "desc" }, { nama: "asc" }],
    });
    ringkasanSebelumnya = hitungRingkasanDevice(devicesSebelumnyaRaw);
  }

  const bulanList = labelBulanUrut(start, end);
  const trenBulanan: TrenBulanan[] = bulanList.map(({ label, tahun, bulan }) => {
    const periodeIni = devicesPeriodeIniRaw.filter((d) => {
      if (!d.tglBeli) return false;
      const ym = getWibYearMonth(new Date(d.tglBeli));
      return ym.tahun === tahun && ym.bulan === bulan;
    }).length;

    const periodeSebelumnya = bandingkan
      ? devicesSebelumnyaRaw.filter((d) => {
          if (!d.tglBeli) return false;
          const ym = getWibYearMonth(new Date(d.tglBeli));
          return ym.tahun === tahun - 1 && ym.bulan === bulan;
        }).length
      : null;

    return {
      bulan: label,
      tahun,
      bulanIndex: bulan,
      periodeIni,
      periodeSebelumnya,
    };
  });

  const perJenis = kelompokkan(devicesPeriodeIniRaw, (d) => d.type?.nama ?? "Tanpa Jenis");
  const perPerusahaan = kelompokkan(
    devicesPeriodeIniRaw,
    (d) => d.company?.nama ?? "Belum Ditempatkan"
  );
  const perStatus = kelompokkan(devicesPeriodeIniRaw, (d) => d.status);

  return {
    ringkasan,
    ringkasanSebelumnya,
    trenBulanan,
    perJenis,
    perPerusahaan,
    perStatus,
    devicesPeriodeIni: devicesPeriodeIniRaw.map(mapDeviceBaruItem),
    devicesSebelumnya: devicesSebelumnyaRaw.map(mapDeviceBaruItem),
  };
}

/**
 * Mengambil seluruh perangkat aktif beserta tanggal beli untuk laporan
 * analisis usia perangkat (tanpa dibatasi periode pembelian), dengan filter
 * opsional Perusahaan & Cabang.
 */
export async function getLaporanUsiaDevices(
  companyId?: number | null,
  branchId?: number | null
): Promise<DeviceBaruItem[]> {
  await requireRole(["Admin"]);

  const cId = toNullableInt(companyId);
  const bId = toNullableInt(branchId);

  const devicesRaw = await prisma.device.findMany({
    where: {
      ...WHERE_DEVICE_AKTIF,
      ...(cId ? { companyId: cId } : {}),
      ...(bId ? { branchId: bId } : {}),
    },
    select: SELECT_DEVICE_LAPORAN,
    orderBy: [{ tglBeli: "asc" }, { nama: "asc" }],
  });

  return devicesRaw.map(mapDeviceBaruItem);
}

/**
 * Mengambil data laporan Troubleshooting untuk satu rentang tanggal
 * (berdasarkan Tanggal Lapor), dengan filter opsional Perusahaan/Cabang,
 * lengkap dengan daftar tiket periode ini & periode pembanding.
 */
export async function getLaporanTiket(
  startDate: string,
  endDate: string,
  bandingkan: boolean,
  companyId?: number | null,
  branchId?: number | null
): Promise<LaporanTiket> {
  await requireRole(["Admin"]);

  const { start, end } = normalisasiRentang(startDate, endDate);
  const cId = toNullableInt(companyId);
  const bId = toNullableInt(branchId);
  const filterLokasi = {
    ...(cId ? { companyId: cId } : {}),
    ...(bId ? { branchId: bId } : {}),
  };

  const tiketPeriodeIniRaw = await prisma.ticket.findMany({
    where: { tglLapor: { gte: start, lte: end }, ...filterLokasi },
    select: SELECT_TIKET_LAPORAN,
    orderBy: [{ tglLapor: "desc" }, { id: "desc" }],
  });

  const ringkasan = hitungRingkasanTiket(tiketPeriodeIniRaw);

  let ringkasanSebelumnya: RingkasanTiket | null = null;
  let tiketSebelumnyaRaw: typeof tiketPeriodeIniRaw = [];

  if (bandingkan) {
    const periodeLalu = periodeSetahunSebelumnya(start, end);
    tiketSebelumnyaRaw = await prisma.ticket.findMany({
      where: { tglLapor: { gte: periodeLalu.start, lte: periodeLalu.end }, ...filterLokasi },
      select: SELECT_TIKET_LAPORAN,
      orderBy: [{ tglLapor: "desc" }, { id: "desc" }],
    });
    ringkasanSebelumnya = hitungRingkasanTiket(tiketSebelumnyaRaw);
  }

  const bulanList = labelBulanUrut(start, end);
  const trenBulanan: TrenBulanan[] = bulanList.map(({ label, tahun, bulan }) => {
    const periodeIni = tiketPeriodeIniRaw.filter((t) => {
      const ym = getWibYearMonth(new Date(t.tglLapor));
      return ym.tahun === tahun && ym.bulan === bulan;
    }).length;

    const periodeSebelumnya = bandingkan
      ? tiketSebelumnyaRaw.filter((t) => {
          const ym = getWibYearMonth(new Date(t.tglLapor));
          return ym.tahun === tahun - 1 && ym.bulan === bulan;
        }).length
      : null;

    return {
      bulan: label,
      tahun,
      bulanIndex: bulan,
      periodeIni,
      periodeSebelumnya,
    };
  });

  const perKategori = kelompokkan(
    tiketPeriodeIniRaw,
    (t) => t.kategori?.trim() || "Tanpa Kategori"
  );
  const perUrgency = kelompokkan(tiketPeriodeIniRaw, (t) => t.prioritas);
  const perStatus = kelompokkan(tiketPeriodeIniRaw, (t) => t.status);
  const perDivisi = kelompokkan(
    tiketPeriodeIniRaw,
    (t) => t.divisi?.trim() || "Tanpa Divisi"
  );

  return {
    ringkasan,
    ringkasanSebelumnya,
    trenBulanan,
    perKategori,
    perUrgency,
    perStatus,
    perDivisi,
    tiketPeriodeIni: tiketPeriodeIniRaw.map(mapTiketLaporanItem),
    tiketSebelumnya: tiketSebelumnyaRaw.map(mapTiketLaporanItem),
  };
}

async function idPerangkatSesuaiFilter(
  companyId: number | null,
  branchId: number | null
): Promise<Set<number> | null> {
  if (!companyId && !branchId) return null;
  const devices = await prisma.device.findMany({
    where: {
      ...(companyId ? { companyId } : {}),
      ...(branchId ? { branchId } : {}),
    },
    select: { id: true },
  });
  return new Set(devices.map((d) => d.id));
}

async function ambilRiwayatMentah(start: Date, end: Date): Promise<RiwayatPerubahanRow[]> {
  const startDbDate = toDbDateValue(start);
  const endDbDate = toDbDateValue(end);

  const [assignments, placements, statusHistories] = await Promise.all([
    prisma.deviceAssignment.findMany({
      where: {
        tglMulai: { gte: startDbDate, lte: endDbDate },
        device: WHERE_DEVICE_AKTIF,
      },
      include: {
        device: { select: { nama: true, kodeInventaris: true } },
        user: { select: { nama: true } },
      },
      orderBy: [{ tglMulai: "asc" }, { id: "asc" }],
    }),
    prisma.devicePlacement.findMany({
      where: {
        tglMulai: { gte: start, lte: end },
        device: WHERE_DEVICE_AKTIF,
      },
      include: {
        device: { select: { nama: true, kodeInventaris: true } },
        company: { select: { nama: true } },
        branch: { select: { nama: true } },
      },
      orderBy: [{ tglMulai: "asc" }, { id: "asc" }],
    }),
    prisma.deviceStatusHistory.findMany({
      where: {
        tglEfektif: { gte: startDbDate, lte: endDbDate },
        statusLama: { not: null },
      },
      include: {
        device: { select: { nama: true, kodeInventaris: true } },
      },
      orderBy: [{ tglEfektif: "asc" }, { id: "asc" }],
    }),
  ]);

  const hasil: RiwayatPerubahanRow[] = [];

  for (const a of assignments) {
    if (!a.tglMulai) continue;

    const sebelumnya = await prisma.deviceAssignment.findFirst({
      where: {
        deviceId: a.deviceId,
        OR: [
          { tglMulai: { lt: a.tglMulai } },
          { tglMulai: a.tglMulai, id: { lt: a.id } },
        ],
      },
      include: { user: { select: { nama: true } } },
      orderBy: [{ tglMulai: "desc" }, { id: "desc" }],
    });

    // Abaikan jika ini adalah alokasi user pertama (belum ada riwayat sebelumnya)
    if (!sebelumnya) continue;

    hasil.push({
      deviceId: a.deviceId,
      deviceNama: a.device.nama,
      kodeInventaris: a.device.kodeInventaris,
      jenisPerubahan: "User",
      dari: sebelumnya.user?.nama ?? "-",
      ke: a.user?.nama ?? "-",
      tanggal: a.tglMulai,
    });
  }

  for (const p of placements) {
    if (!p.tglMulai) continue;

    const sebelumnya = await prisma.devicePlacement.findFirst({
      where: {
        deviceId: p.deviceId,
        OR: [
          { tglMulai: { lt: p.tglMulai } },
          { tglMulai: p.tglMulai, id: { lt: p.id } },
        ],
      },
      include: {
        company: { select: { nama: true } },
        branch: { select: { nama: true } },
      },
      orderBy: [{ tglMulai: "desc" }, { id: "desc" }],
    });

    // Abaikan jika ini adalah penempatan pertama (belum ada riwayat perusahaan/cabang sebelumnya)
    if (!sebelumnya) continue;

    const perusahaanBerubah = sebelumnya.companyId !== p.companyId;
    const jenisPerubahan: JenisPerubahan = perusahaanBerubah ? "Perusahaan" : "Cabang";

    const keText = [p.company?.nama, p.branch?.nama].filter(Boolean).join(" - ") || "-";
    const dariText =
      [sebelumnya.company?.nama, sebelumnya.branch?.nama].filter(Boolean).join(" - ") || "-";

    hasil.push({
      deviceId: p.deviceId,
      deviceNama: p.device.nama,
      kodeInventaris: p.device.kodeInventaris,
      jenisPerubahan,
      dari: dariText,
      ke: keText,
      tanggal: p.tglMulai,
    });
  }

  for (const s of statusHistories) {
    if (!s.statusLama || s.statusLama === s.statusBaru) continue;
    hasil.push({
      deviceId: s.deviceId,
      deviceNama: s.device.nama,
      kodeInventaris: s.device.kodeInventaris,
      jenisPerubahan: "Status",
      dari: s.statusLama,
      ke: s.statusBaru,
      tanggal: s.tglEfektif,
      catatan: s.catatan,
    });
  }

  hasil.sort((x, y) => y.tanggal.getTime() - x.tanggal.getTime());
  return hasil;
}

export async function getDetailDevices(
  startDate: string,
  endDate: string,
  companyId?: number | null,
  branchId?: number | null
): Promise<DetailDeviceRow[]> {
  await requireRole(["Admin"]);

  const { start, end } = normalisasiRentang(startDate, endDate);
  const cId = toNullableInt(companyId);
  const bId = toNullableInt(branchId);

  const riwayat = await ambilRiwayatMentah(start, end);

  const countMap = new Map<
    number,
    { user: number; perusahaan: number; cabang: number; status: number }
  >();
  const statusChangedIds = new Set<number>();
  for (const r of riwayat) {
    const c = countMap.get(r.deviceId) ?? {
      user: 0,
      perusahaan: 0,
      cabang: 0,
      status: 0,
    };
    if (r.jenisPerubahan === "User") c.user++;
    else if (r.jenisPerubahan === "Perusahaan") c.perusahaan++;
    else if (r.jenisPerubahan === "Cabang") c.cabang++;
    else {
      c.status++;
      statusChangedIds.add(r.deviceId);
    }
    countMap.set(r.deviceId, c);
  }

  const devices = await prisma.device.findMany({
    where: {
      ...(cId ? { companyId: cId } : {}),
      ...(bId ? { branchId: bId } : {}),
      OR: [
        WHERE_DEVICE_AKTIF,
        ...(statusChangedIds.size > 0
          ? [{ id: { in: Array.from(statusChangedIds) } }]
          : []),
      ],
    },
    include: {
      type: { select: { nama: true } },
      company: { select: { nama: true } },
      branch: { select: { nama: true } },
      user: { select: { nama: true } },
    },
    orderBy: { nama: "asc" },
  });

  return devices.map((d) => {
    const c = countMap.get(d.id) ?? {
      user: 0,
      perusahaan: 0,
      cabang: 0,
      status: 0,
    };
    return {
      id: d.id,
      nama: d.nama,
      kodeInventaris: d.kodeInventaris,
      jenis: d.type?.nama ?? "-",
      perusahaan: d.company?.nama ?? "-",
      cabang: d.branch?.nama ?? "-",
      pengguna: d.user?.nama ?? "-",
      status: d.status,
      tglBeli: d.tglBeli,
      jumlahPerubahanUser: c.user,
      jumlahPerubahanPerusahaan: c.perusahaan,
      jumlahPerubahanCabang: c.cabang,
      jumlahPerubahanStatus: c.status,
    };
  });
}

export async function getRiwayatPerubahan(
  startDate: string,
  endDate: string,
  companyId?: number | null,
  branchId?: number | null
): Promise<RiwayatPerubahanRow[]> {
  await requireRole(["Admin"]);

  const { start, end } = normalisasiRentang(startDate, endDate);
  const cId = toNullableInt(companyId);
  const bId = toNullableInt(branchId);

  let rows = await ambilRiwayatMentah(start, end);

  const idSet = await idPerangkatSesuaiFilter(cId, bId);
  if (idSet) rows = rows.filter((r) => idSet.has(r.deviceId));

  return rows;
}

export async function getLaporanRekonsiliasi(
  tahun: number,
  typeId?: number | null,
  companyId?: number | null,
  branchId?: number | null,
): Promise<LaporanRekonsiliasi> {
  await requireRole(["Admin"]);

  const tId = toNullableInt(typeId);
  const cId = toNullableInt(companyId);
  const bId = toNullableInt(branchId);

  const [devices, kategoriList] = await Promise.all([
    prisma.device.findMany({
      where: {
        ...(cId ? { companyId: cId } : {}),
        ...(bId ? { branchId: bId } : {}),
      },
      include: {
        type: { select: { id: true, nama: true } },
        company: { select: { nama: true } },
        branch: { select: { nama: true } },
        user: { select: { nama: true } },
        statusHistories: {
          select: {
            id: true,
            statusLama: true,
            statusBaru: true,
            tglEfektif: true,
            catatan: true,
          },
          orderBy: [{ tglEfektif: "asc" }, { id: "asc" }],
        },
      },
      orderBy: { id: "asc" },
    }),
    prisma.deviceType.findMany({
      select: { id: true, nama: true },
      orderBy: { nama: "asc" },
    }),
  ]);

  const report = hitungRekonsiliasiTahunan(
    devices.map((d) => ({
      id: d.id,
      nama: d.nama,
      kodeInventaris: d.kodeInventaris,
      merk: d.merk,
      tipe: d.tipe,
      serialNumber: d.serialNumber,
      typeId: d.typeId,
      typeNama: d.type?.nama ?? "Tanpa Kategori",
      perusahaan: d.company?.nama ?? "-",
      cabang: d.branch?.nama ?? "-",
      pengguna: d.user?.nama ?? "-",
      statusSekarang: d.status,
      tglBeli: d.tglBeli,
      createdAt: d.createdAt,
      hargaBeli: d.hargaBeli ? Number(d.hargaBeli) : null,
      statusHistories: d.statusHistories,
    })),
    tahun,
    { filterTypeId: tId },
  );

  return {
    ...report,
    kategoriList,
  };
}