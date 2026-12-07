// src/lib/reconciliation.ts
// Engine perhitungan Laporan Rekonsiliasi & Mutasi Perangkat Tahunan (Year-over-Year).

import {
  getTodayWibDateKey,
  klasifikasiStatusDevice,
  toWibDateKey,
  type ReconciliationStatusBucket,
} from "./device-status-history";

export type ReconciliationHistoryInput = {
  id: number;
  statusLama: string | null;
  statusBaru: string;
  tglEfektif: Date | string;
  catatan: string | null;
};

export type ReconciliationDeviceInput = {
  id: number;
  nama: string;
  kodeInventaris: string | null;
  merk: string | null;
  tipe: string | null;
  serialNumber: string | null;
  typeId: number | null;
  typeNama: string;
  perusahaan: string;
  cabang: string;
  pengguna: string;
  statusSekarang: string;
  tglBeli: Date | string | null;
  createdAt: Date | string;
  hargaBeli: number | null;
  statusHistories: ReconciliationHistoryInput[];
};

export type ReconciliationDeviceDetail = {
  id: number;
  nama: string;
  kodeInventaris: string | null;
  merk: string | null;
  tipe: string | null;
  serialNumber: string | null;
  kategori: string;
  perusahaan: string;
  cabang: string;
  pengguna: string;
  statusSekarang: string;
  statusPadaPeriode: string;
  tglMasuk: string;
  tanpaTglBeli: boolean;
  tglEfektifStatus: string | null;
  catatanStatus: string | null;
  hargaBeli: number | null;
  alasanSelisih?: string | null;
};

export type ReconciliationBucketItems = {
  saldoAwal: ReconciliationDeviceDetail[];
  pembelian: ReconciliationDeviceDetail[];
  rusak: ReconciliationDeviceDetail[];
  hilang: ReconciliationDeviceDetail[];
  disposal: ReconciliationDeviceDetail[];
  saldoAkhir: ReconciliationDeviceDetail[];
  selisih: ReconciliationDeviceDetail[];
};

export type ReconciliationCategoryRow = {
  typeId: number | null;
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
  items: ReconciliationBucketItems;
};

export type ReconciliationSummary = {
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
  tanpaTglBeliCount: number;
};

export type ReconciliationReport = {
  tahun: number;
  tahunSebelumnya: number;
  isTahunBerjalan: boolean;
  cutOffAwal: string;
  cutOffAkhir: string;
  tahunTersedia: number[];
  ringkasan: ReconciliationSummary;
  perKategori: ReconciliationCategoryRow[];
};

type StatusSnapshot = {
  status: string;
  bucket: ReconciliationStatusBucket;
  tglEfektif: string | null;
  catatan: string | null;
};

type NormalizedHistory = {
  id: number;
  statusLama: string | null;
  statusBaru: string;
  dateKey: string;
  catatan: string | null;
};

function getStatusPadaTanggal(
  historiesSortedAsc: NormalizedHistory[],
  cutoffKey: string,
  tglMasukKey: string,
  fallbackStatus: string,
): StatusSnapshot {
  let latest: NormalizedHistory | null = null;
  let firstAfter: NormalizedHistory | null = null;

  for (const h of historiesSortedAsc) {
    if (h.dateKey <= cutoffKey) {
      latest = h;
    } else if (!firstAfter) {
      firstAfter = h;
    }
  }

  if (latest) {
    return {
      status: latest.statusBaru,
      bucket: klasifikasiStatusDevice(latest.statusBaru),
      tglEfektif: latest.dateKey,
      catatan: latest.catatan,
    };
  }

  // Jika belum ada log <= cutoffKey, tapi ada log setelahnya yang menyimpan statusLama
  if (firstAfter?.statusLama) {
    return {
      status: firstAfter.statusLama,
      bucket: klasifikasiStatusDevice(firstAfter.statusLama),
      tglEfektif: tglMasukKey,
      catatan: null,
    };
  }

  const finalFallback = fallbackStatus.trim() || "Aktif";
  return {
    status: finalFallback,
    bucket: klasifikasiStatusDevice(finalFallback),
    tglEfektif: tglMasukKey,
    catatan: null,
  };
}

function buatDetailItem(
  d: ReconciliationDeviceInput,
  tglMasuk: string,
  tanpaTglBeli: boolean,
  snap: StatusSnapshot,
  alasanSelisih?: string | null,
): ReconciliationDeviceDetail {
  return {
    id: d.id,
    nama: d.nama,
    kodeInventaris: d.kodeInventaris,
    merk: d.merk,
    tipe: d.tipe,
    serialNumber: d.serialNumber,
    kategori: d.typeNama,
    perusahaan: d.perusahaan,
    cabang: d.cabang,
    pengguna: d.pengguna,
    statusSekarang: d.statusSekarang,
    statusPadaPeriode: snap.status,
    tglMasuk,
    tanpaTglBeli,
    tglEfektifStatus: snap.tglEfektif,
    catatanStatus: snap.catatan,
    hargaBeli: d.hargaBeli,
    alasanSelisih: alasanSelisih ?? null,
  };
}

function emptyBuckets(): ReconciliationBucketItems {
  return {
    saldoAwal: [],
    pembelian: [],
    rusak: [],
    hilang: [],
    disposal: [],
    saldoAkhir: [],
    selisih: [],
  };
}

/**
 * Menghitung Laporan Rekonsiliasi & Mutasi Perangkat Tahunan (Year-over-Year)
 * untuk tahun `tahun` dibandingkan cut-off 31 Desember `tahun - 1`.
 */
export function hitungRekonsiliasiTahunan(
  devices: ReconciliationDeviceInput[],
  tahun: number,
  options?: {
    todayWibKey?: string;
    filterTypeId?: number | null;
  },
): ReconciliationReport {
  const todayWibKey = options?.todayWibKey ?? getTodayWibDateKey();
  const currentYear = Number(todayWibKey.slice(0, 4));
  const safeYear =
    Number.isInteger(tahun) && tahun >= 2000 && tahun <= 2100
      ? tahun
      : currentYear;
  const tahunSebelumnya = safeYear - 1;
  const cutOffAwal = `${tahunSebelumnya}-12-31`;
  const awalTahun = `${safeYear}-01-01`;
  const cutOffAkhir = `${safeYear}-12-31`;

  // Kumpulkan seluruh tahun yang relevan dari semua perangkat & histori
  const yearSet = new Set<number>([currentYear, safeYear]);
  for (const d of devices) {
    const tglMasuk = toWibDateKey(d.tglBeli) ?? toWibDateKey(d.createdAt);
    if (tglMasuk) {
      const y = Number(tglMasuk.slice(0, 4));
      if (y >= 2000 && y <= 2100) yearSet.add(y);
    }
    for (const h of d.statusHistories) {
      const hk = toWibDateKey(h.tglEfektif);
      if (hk) {
        const y = Number(hk.slice(0, 4));
        if (y >= 2000 && y <= 2100) yearSet.add(y);
      }
    }
  }
  const tahunTersedia = Array.from(yearSet).sort((a, b) => b - a);

  const filterTypeId = options?.filterTypeId ?? null;
  const scopedDevices =
    filterTypeId !== null
      ? devices.filter((d) => d.typeId === filterTypeId)
      : devices;

  const categoryMap = new Map<
    string,
    { typeId: number | null; kategori: string; items: ReconciliationBucketItems }
  >();

  const tanpaTglBeliIds = new Set<number>();

  for (const d of scopedDevices) {
    const tglBeliKey = toWibDateKey(d.tglBeli);
    const tanpaTglBeli = !tglBeliKey;
    const tglMasukKey = tglBeliKey ?? toWibDateKey(d.createdAt);

    if (!tglMasukKey || tglMasukKey > cutOffAkhir) {
      continue;
    }

    const historiesSorted: NormalizedHistory[] = d.statusHistories
      .map((h) => {
        const dateKey = toWibDateKey(h.tglEfektif);
        if (!dateKey) return null;
        return {
          id: h.id,
          statusLama: h.statusLama,
          statusBaru: h.statusBaru,
          dateKey,
          catatan: h.catatan,
        };
      })
      .filter((h): h is NormalizedHistory => h !== null)
      .sort((a, b) => {
        if (a.dateKey !== b.dateKey) return a.dateKey.localeCompare(b.dateKey);
        return a.id - b.id;
      });

    const existedAtT0 = tglMasukKey <= cutOffAwal;
    const dibeliTahunIni =
      tglMasukKey >= awalTahun && tglMasukKey <= cutOffAkhir;

    const snapT0 = existedAtT0
      ? getStatusPadaTanggal(
          historiesSorted,
          cutOffAwal,
          tglMasukKey,
          d.statusSekarang,
        )
      : null;

    const snapT1 = getStatusPadaTanggal(
      historiesSorted,
      cutOffAkhir,
      tglMasukKey,
      d.statusSekarang,
    );

    const aktifDiT0 = snapT0?.bucket === "aktif";
    const aktifDiT1 = snapT1.bucket === "aktif";

    // Jika perangkat sudah non-aktif sebelum 1 Jan Y dan tetap non-aktif sampai 31 Des Y,
    // tidak memengaruhi saldo awal, mutasi tahun Y, maupun saldo akhir tahun Y.
    if (existedAtT0 && !aktifDiT0 && !aktifDiT1) {
      continue;
    }

    if (tanpaTglBeli) {
      tanpaTglBeliIds.add(d.id);
    }

    const catKey = d.typeId !== null ? `id:${d.typeId}` : `name:${d.typeNama}`;
    let catEntry = categoryMap.get(catKey);
    if (!catEntry) {
      catEntry = {
        typeId: d.typeId,
        kategori: d.typeNama || "Tanpa Kategori",
        items: emptyBuckets(),
      };
      categoryMap.set(catKey, catEntry);
    }

    // 1. Saldo Awal (Per 31 Des Y-1)
    if (existedAtT0 && aktifDiT0 && snapT0) {
      catEntry.items.saldoAwal.push(
        buatDetailItem(d, tglMasukKey, tanpaTglBeli, snapT0),
      );
    }

    // 2. Penambahan / Pembelian (+) antara 1 Jan Y s/d 31 Des Y
    if (dibeliTahunIni) {
      // Gunakan status saat tanggal beli / masuk atau snapT1 agar informatif
      const snapMasuk = getStatusPadaTanggal(
        historiesSorted,
        tglMasukKey,
        tglMasukKey,
        d.statusSekarang,
      );
      catEntry.items.pembelian.push(
        buatDetailItem(d, tglMasukKey, tanpaTglBeli, snapMasuk),
      );
    }

    // 3. Pengurangan (-) selama tahun Y: sebelumnya aktif (di T0 atau dibeli di Y) lalu non-aktif per T1
    if ((aktifDiT0 || dibeliTahunIni) && !aktifDiT1) {
      const detail = buatDetailItem(d, tglMasukKey, tanpaTglBeli, snapT1);
      if (snapT1.bucket === "rusak") {
        catEntry.items.rusak.push(detail);
      } else if (snapT1.bucket === "hilang") {
        catEntry.items.hilang.push(detail);
      } else {
        catEntry.items.disposal.push(detail);
      }
    }

    // 4. Saldo Akhir Aktual (Per 31 Des Y)
    if (aktifDiT1) {
      catEntry.items.saldoAkhir.push(
        buatDetailItem(d, tglMasukKey, tanpaTglBeli, snapT1),
      );
    }

    // 5. Deteksi penyebab Selisih (mis. Reaktivasi dari non-aktif per 31 Des Y-1 menjadi aktif di tahun Y)
    if (existedAtT0 && !aktifDiT0 && aktifDiT1 && snapT0) {
      catEntry.items.selisih.push(
        buatDetailItem(
          d,
          tglMasukKey,
          tanpaTglBeli,
          snapT1,
          `Reaktivasi status dari "${snapT0.status}" (per 31 Des ${tahunSebelumnya}) menjadi "${snapT1.status}"`,
        ),
      );
    }
  }

  const sortItems = (arr: ReconciliationDeviceDetail[]) =>
    arr.sort((a, b) => {
      if (a.tglMasuk !== b.tglMasuk) return b.tglMasuk.localeCompare(a.tglMasuk);
      return a.nama.localeCompare(b.nama, "id");
    });

  const perKategori: ReconciliationCategoryRow[] = Array.from(
    categoryMap.values(),
  )
    .map((entry) => {
      sortItems(entry.items.saldoAwal);
      sortItems(entry.items.pembelian);
      sortItems(entry.items.rusak);
      sortItems(entry.items.hilang);
      sortItems(entry.items.disposal);
      sortItems(entry.items.saldoAkhir);
      sortItems(entry.items.selisih);

      const saldoAwal = entry.items.saldoAwal.length;
      const pembelian = entry.items.pembelian.length;
      const rusak = entry.items.rusak.length;
      const hilang = entry.items.hilang.length;
      const disposal = entry.items.disposal.length;
      const totalPengurangan = rusak + hilang + disposal;
      const saldoAkhirSeharusnya = saldoAwal + pembelian - totalPengurangan;
      const saldoAkhirAktual = entry.items.saldoAkhir.length;
      const nettPerubahan = saldoAkhirAktual - saldoAwal;
      const selisih = saldoAkhirAktual - saldoAkhirSeharusnya;

      return {
        typeId: entry.typeId,
        kategori: entry.kategori,
        saldoAwal,
        pembelian,
        rusak,
        hilang,
        disposal,
        totalPengurangan,
        saldoAkhirSeharusnya,
        saldoAkhirAktual,
        nettPerubahan,
        selisih,
        items: entry.items,
      };
    })
    .sort((a, b) => {
      if (b.saldoAkhirAktual !== a.saldoAkhirAktual) {
        return b.saldoAkhirAktual - a.saldoAkhirAktual;
      }
      if (b.saldoAwal !== a.saldoAwal) {
        return b.saldoAwal - a.saldoAwal;
      }
      return a.kategori.localeCompare(b.kategori, "id");
    });

  const ringkasan = perKategori.reduce<ReconciliationSummary>(
    (acc, row) => {
      acc.saldoAwal += row.saldoAwal;
      acc.pembelian += row.pembelian;
      acc.rusak += row.rusak;
      acc.hilang += row.hilang;
      acc.disposal += row.disposal;
      acc.totalPengurangan += row.totalPengurangan;
      acc.saldoAkhirSeharusnya += row.saldoAkhirSeharusnya;
      acc.saldoAkhirAktual += row.saldoAkhirAktual;
      acc.nettPerubahan += row.nettPerubahan;
      acc.selisih += row.selisih;
      return acc;
    },
    {
      saldoAwal: 0,
      pembelian: 0,
      rusak: 0,
      hilang: 0,
      disposal: 0,
      totalPengurangan: 0,
      saldoAkhirSeharusnya: 0,
      saldoAkhirAktual: 0,
      nettPerubahan: 0,
      selisih: 0,
      tanpaTglBeliCount: tanpaTglBeliIds.size,
    },
  );

  return {
    tahun: safeYear,
    tahunSebelumnya,
    isTahunBerjalan: safeYear === currentYear,
    cutOffAwal,
    cutOffAkhir,
    tahunTersedia,
    ringkasan,
    perKategori,
  };
}
