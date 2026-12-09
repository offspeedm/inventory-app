// src/app/(dashboard)/devices/export-device-button.tsx
"use client";

import { useState } from "react";
import ExcelJS from "exceljs";
import { FileSpreadsheet, Loader2 } from "lucide-react";
import { deviceFields, getFieldsForType } from "@/config/device-fields";
import {
  JENIS_GARANSI_OPTIONS,
  hitungTglGaransiBerakhirKey,
} from "@/lib/garansi";
import { getDataRiwayatExportDevices } from "./export-actions";
import type { DeviceItem } from "./tabel-device";

type DeviceTypeOption = { id: number; nama: string; spesifikasi?: string[] };
type CompanyOption = { id: number; nama: string };
type BranchOption = { id: number; nama: string; companyId: number | null };
type UserOption = { id: number; nama: string };

type KolomTemplate = {
  header: string;
  width: number;
  numFmt?: string;
};

const BIRU_HEADER = "FF2563EB";
const BORDER_ABU = "FFD1D5DB";
const MIN_SLOT_SPESIFIKASI = 4;
const MAX_SLOT_SPESIFIKASI = 12;
const MIN_ROWS_VALIDASI = 999;
const BATAS_MAKSIMAL_USER_DROPDOWN = 1000;

const STATUS_LIST = [
  "Aktif",
  "Available",
  "Rusak",
  "Perbaikan",
  "Tidak dipakai",
  "Hilang",
  "Dihibahkan",
];

const DEVICE_KOLOM_DASAR: KolomTemplate[] = [
  { header: "Kode Inventaris", width: 20, numFmt: "@" },
  { header: "Nama Perangkat", width: 24 },
  { header: "Jenis", width: 16 },
  { header: "Merk", width: 14 },
  { header: "Tipe/Model", width: 16 },
  { header: "No. Seri", width: 16, numFmt: "@" },
  { header: "Status", width: 15 },
  { header: "Tgl Efektif Status", width: 18, numFmt: "yyyy-mm-dd" },
  { header: "Tanggal Beli", width: 14, numFmt: "yyyy-mm-dd" },
  { header: "Harga Beli", width: 14 },
  { header: "Tgl Akhir Garansi", width: 18, numFmt: "yyyy-mm-dd" },
  { header: "Jenis Garansi", width: 20 },
  { header: "Vendor Garansi", width: 22 },
  { header: "Perusahaan", width: 36 },
  { header: "Cabang", width: 16 },
  { header: "Tgl Mulai Penempatan", width: 20, numFmt: "yyyy-mm-dd" },
  { header: "Pengguna", width: 20 },
  { header: "Tgl Mulai Pengguna", width: 18, numFmt: "yyyy-mm-dd" },
  { header: "Keterangan", width: 26 },
];

function buatKolomSpesifikasi(jumlahSlot: number): KolomTemplate[] {
  const kolom: KolomTemplate[] = [];
  for (let slot = 1; slot <= jumlahSlot; slot++) {
    kolom.push({ header: `Spesifikasi ${slot} (Nama)`, width: 18 });
    kolom.push({ header: `Spesifikasi ${slot} (Nilai)`, width: 16 });
  }
  return kolom;
}

const RIWAYAT_PENGGUNA_KOLOM: KolomTemplate[] = [
  { header: "No. Seri", width: 16, numFmt: "@" },
  { header: "Kode Inventaris", width: 20, numFmt: "@" },
  { header: "Nama Perangkat", width: 24 },
  { header: "Nama User", width: 22 },
  { header: "Tanggal Mulai", width: 16, numFmt: "yyyy-mm-dd" },
  { header: "Tanggal Selesai", width: 16, numFmt: "yyyy-mm-dd" },
];

const RIWAYAT_PENEMPATAN_KOLOM: KolomTemplate[] = [
  { header: "No. Seri", width: 16, numFmt: "@" },
  { header: "Kode Inventaris", width: 20, numFmt: "@" },
  { header: "Nama Perangkat", width: 24 },
  { header: "Perusahaan", width: 36 },
  { header: "Cabang", width: 16 },
  { header: "Tanggal Mulai", width: 16, numFmt: "yyyy-mm-dd" },
  { header: "Tanggal Selesai", width: 16, numFmt: "yyyy-mm-dd" },
];

const RIWAYAT_STATUS_KOLOM: KolomTemplate[] = [
  { header: "No. Seri", width: 16, numFmt: "@" },
  { header: "Kode Inventaris", width: 20, numFmt: "@" },
  { header: "Nama Perangkat", width: 24 },
  { header: "Status Sebelumnya", width: 18 },
  { header: "Status Baru", width: 18 },
  { header: "Tanggal Efektif", width: 16, numFmt: "yyyy-mm-dd" },
  { header: "Catatan", width: 30 },
];

const DATE_FORMATTER_WIB = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function kolomHuruf(index: number): string {
  let hasil = "";
  let n = index;
  while (n > 0) {
    const sisa = (n - 1) % 26;
    hasil = String.fromCharCode(65 + sisa) + hasil;
    n = Math.floor((n - 1) / 26);
  }
  return hasil;
}

function formatTanggalWib(val: Date | string | null | undefined): string {
  if (!val) return "";
  const date = val instanceof Date ? val : new Date(val);
  if (Number.isNaN(date.getTime())) return "";
  return DATE_FORMATTER_WIB.format(date);
}

function terapkanStyleBarisData(row: ExcelJS.Row) {
  row.eachCell({ includeEmpty: true }, (cell) => {
    cell.font = { color: { argb: "FF1E293B" }, size: 10 };
    cell.alignment = { vertical: "middle", horizontal: "left" };
    cell.border = {
      top: { style: "thin", color: { argb: BORDER_ABU } },
      bottom: { style: "thin", color: { argb: BORDER_ABU } },
      left: { style: "thin", color: { argb: BORDER_ABU } },
      right: { style: "thin", color: { argb: BORDER_ABU } },
    };
  });
}

function buatSheetDenganHeader(
  workbook: ExcelJS.Workbook,
  namaSheet: string,
  kolom: KolomTemplate[],
): ExcelJS.Worksheet {
  const sheet = workbook.addWorksheet(namaSheet);
  sheet.columns = kolom.map((k) => ({ header: k.header, width: k.width }));

  kolom.forEach((k, idx) => {
    if (k.numFmt) {
      sheet.getColumn(idx + 1).numFmt = k.numFmt;
    }
  });

  const headerRow = sheet.getRow(1);
  headerRow.eachCell((cell) => {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: BIRU_HEADER },
    };
    cell.font = { color: { argb: "FFFFFFFF" }, bold: true, size: 11 };
    cell.alignment = { vertical: "middle", horizontal: "left" };
    cell.numFmt = "@";
    cell.border = {
      top: { style: "thin", color: { argb: BORDER_ABU } },
      bottom: { style: "thin", color: { argb: BORDER_ABU } },
      left: { style: "thin", color: { argb: BORDER_ABU } },
      right: { style: "thin", color: { argb: BORDER_ABU } },
    };
  });
  headerRow.height = 22;
  sheet.views = [{ state: "frozen", ySplit: 1 }];

  return sheet;
}

function tambahSheetDaftarSpesifikasi(
  workbook: ExcelJS.Workbook,
  spekMap: Record<string, string[]>,
): { daftarJenis: string[]; adaMapJenis: boolean } {
  const sumber = Object.keys(spekMap).length > 0 ? spekMap : deviceFields;
  const daftarJenis = Object.keys(sumber);
  if (daftarJenis.length === 0) {
    return { daftarJenis: [], adaMapJenis: false };
  }

  const sheet = workbook.addWorksheet("Daftar Spesifikasi", {
    state: "hidden",
  });
  const sheetMap = workbook.addWorksheet("MapJenis", { state: "hidden" });

  sheetMap.getCell(1, 1).value = "Jenis";
  sheetMap.getCell(1, 2).value = "RangeKey";

  daftarJenis.forEach((jenis, idx) => {
    const kolom = idx + 1;
    const rangeKey = `SPEK_${kolom}`;
    const daftarSpek = sumber[jenis] ?? [];

    sheet.getCell(1, kolom).value = jenis;
    daftarSpek.forEach((spek, i) => {
      sheet.getCell(2 + i, kolom).value = spek;
    });

    const kolomHurufIni = kolomHuruf(kolom);
    const barisTerakhir = 1 + Math.max(daftarSpek.length, 1);

    workbook.definedNames.add(
      `'Daftar Spesifikasi'!$${kolomHurufIni}$2:$${kolomHurufIni}$${barisTerakhir}`,
      rangeKey,
    );

    sheetMap.getCell(2 + idx, 1).value = jenis;
    sheetMap.getCell(2 + idx, 2).value = rangeKey;
  });

  workbook.definedNames.add(
    `MapJenis!$A$2:$B$${daftarJenis.length + 1}`,
    "Map_Jenis_Spek",
  );

  return { daftarJenis, adaMapJenis: true };
}

function tambahSheetRelasiCabang(
  workbook: ExcelJS.Workbook,
  cabangPerPerusahaan: Record<string, string[]>,
): boolean {
  const daftarPt = Object.keys(cabangPerPerusahaan);
  if (daftarPt.length === 0) return false;

  const sheetCabang = workbook.addWorksheet("CabangPT", { state: "hidden" });
  const sheetMap = workbook.addWorksheet("MapPT", { state: "hidden" });

  sheetMap.getCell(1, 1).value = "Perusahaan";
  sheetMap.getCell(1, 2).value = "RangeKey";

  daftarPt.forEach((namaPt, idx) => {
    const kolom = idx + 1;
    const rangeKey = `CABANG_PT_${kolom}`;
    const daftarCabang = cabangPerPerusahaan[namaPt] ?? [];

    sheetCabang.getCell(1, kolom).value = namaPt;
    daftarCabang.forEach((cabang, i) => {
      sheetCabang.getCell(2 + i, kolom).value = cabang;
    });

    const huruf = kolomHuruf(kolom);
    const barisTerakhir = 1 + Math.max(daftarCabang.length, 1);
    workbook.definedNames.add(
      `CabangPT!$${huruf}$2:$${huruf}$${barisTerakhir}`,
      rangeKey,
    );

    sheetMap.getCell(2 + idx, 1).value = namaPt;
    sheetMap.getCell(2 + idx, 2).value = rangeKey;
  });

  workbook.definedNames.add(
    `MapPT!$A$2:$B$${daftarPt.length + 1}`,
    "Map_PT_Cabang",
  );

  return true;
}

function tambahSheetReferensiMaster(
  workbook: ExcelJS.Workbook,
  data: {
    jenis?: string[];
    perusahaan?: string[];
    pengguna?: string[];
  },
): {
  rangeJenis: string | null;
  rangePerusahaan: string | null;
  rangePengguna: string | null;
} {
  const sheet = workbook.addWorksheet("Referensi", { state: "hidden" });
  let nextCol = 1;

  const daftarkanRange = (
    header: string,
    definedName: string,
    items?: string[],
  ): string | null => {
    if (!items || items.length === 0) return null;

    const colIndex = nextCol++;
    sheet.getCell(1, colIndex).value = header;

    items.forEach((val, idx) => {
      sheet.getCell(2 + idx, colIndex).value = val;
    });

    const colLetter = kolomHuruf(colIndex);
    const refRange = `Referensi!$${colLetter}$2:$${colLetter}$${items.length + 1}`;
    workbook.definedNames.add(refRange, definedName);

    return definedName;
  };

  return {
    rangeJenis: daftarkanRange("Jenis", "Ref_Jenis", data.jenis),
    rangePerusahaan: daftarkanRange(
      "Perusahaan",
      "Ref_Perusahaan",
      data.perusahaan,
    ),
    rangePengguna: daftarkanRange("Pengguna", "Ref_Pengguna", data.pengguna),
  };
}

function terapkanValidasiList(
  sheet: ExcelJS.Worksheet,
  kolomHeaderList: KolomTemplate[],
  namaHeader: string,
  formula: string | null,
  totalBarisValidasi: number,
  warningTitle: string,
  warningMsg: string,
) {
  if (!formula) return;
  const idx = kolomHeaderList.findIndex((k) => k.header === namaHeader) + 1;
  if (idx <= 0) return;

  const huruf = kolomHuruf(idx);
  for (let baris = 2; baris <= 1 + totalBarisValidasi; baris++) {
    sheet.getCell(`${huruf}${baris}`).dataValidation = {
      type: "list",
      allowBlank: true,
      formulae: [formula],
      showErrorMessage: true,
      errorStyle: "warning",
      errorTitle: warningTitle,
      error: warningMsg,
    };
  }
}

function terapkanValidasiCabangDependen(
  sheet: ExcelJS.Worksheet,
  kolomHeaderList: KolomTemplate[],
  adaRelasiCabang: boolean,
  totalBarisValidasi: number,
) {
  if (!adaRelasiCabang) return;

  const idxPerusahaan =
    kolomHeaderList.findIndex((k) => k.header === "Perusahaan") + 1;
  const idxCabang = kolomHeaderList.findIndex((k) => k.header === "Cabang") + 1;
  if (idxPerusahaan <= 0 || idxCabang <= 0) return;

  const kolomPerusahaan = kolomHuruf(idxPerusahaan);
  const kolomCabang = kolomHuruf(idxCabang);

  for (let baris = 2; baris <= 1 + totalBarisValidasi; baris++) {
    sheet.getCell(`${kolomCabang}${baris}`).dataValidation = {
      type: "list",
      allowBlank: true,
      formulae: [
        `INDIRECT(VLOOKUP($${kolomPerusahaan}${baris},Map_PT_Cabang,2,FALSE))`,
      ],
      showErrorMessage: true,
      errorStyle: "warning",
      errorTitle: "Cabang tidak sesuai",
      error:
        "Pilih Perusahaan terlebih dahulu atau pastikan Cabang sesuai dengan Perusahaan tersebut.",
    };
  }
}

export function ExportDeviceButton({
  filteredDevices,
  deviceTypes,
  companies,
  branches,
  users,
  hasActiveFilter,
  onNotify,
}: {
  filteredDevices: DeviceItem[];
  deviceTypes: DeviceTypeOption[];
  companies: CompanyOption[];
  branches: BranchOption[];
  users: UserOption[];
  hasActiveFilter: boolean;
  onNotify?: (type: "success" | "error", message: string) => void;
}) {
  const [exporting, setExporting] = useState(false);

  async function jalankanExport() {
    if (filteredDevices.length === 0) {
      onNotify?.("error", "Tidak ada data perangkat untuk diexport.");
      return;
    }

    setExporting(true);

    try {
      const deviceIds = filteredDevices.map((d) => d.id);
      const dataRiwayat = await getDataRiwayatExportDevices(deviceIds);

      // Siapkan map spesifikasi per jenis dari Master Jenis Device di database
      const spekMap: Record<string, string[]> = {};
      for (const dt of deviceTypes) {
        spekMap[dt.nama] = getFieldsForType(dt.nama, dt.spesifikasi);
      }

      const maxTypeSpek = Object.values(
        Object.keys(spekMap).length > 0 ? spekMap : deviceFields,
      ).reduce((max, list) => Math.max(max, list.length), 0);
      const maxAttrDevice = filteredDevices.reduce(
        (max, d) => Math.max(max, d.attributes.length),
        0,
      );
      const jumlahSlotSpek = Math.max(
        MIN_SLOT_SPESIFIKASI,
        Math.min(Math.max(maxTypeSpek, maxAttrDevice), MAX_SLOT_SPESIFIKASI),
      );

      const deviceKolom: KolomTemplate[] = [
        ...DEVICE_KOLOM_DASAR,
        ...buatKolomSpesifikasi(jumlahSlotSpek),
      ];

      const workbook = new ExcelJS.Workbook();
      const sheetData = buatSheetDenganHeader(workbook, "Data", deviceKolom);
      const sheetRiwayatPengguna = buatSheetDenganHeader(
        workbook,
        "Riwayat Pengguna",
        RIWAYAT_PENGGUNA_KOLOM,
      );
      const sheetRiwayatPenempatan = buatSheetDenganHeader(
        workbook,
        "Riwayat Penempatan",
        RIWAYAT_PENEMPATAN_KOLOM,
      );
      const sheetRiwayatStatus = buatSheetDenganHeader(
        workbook,
        "Riwayat Status",
        RIWAYAT_STATUS_KOLOM,
      );

      // 1. Sheet "Data" — Kondisi perangkat saat ini + tgl efektif status + spesifikasi
      filteredDevices.forEach((d) => {
        const spekCells: string[] = [];
        for (let slot = 0; slot < jumlahSlotSpek; slot++) {
          const attr = d.attributes[slot];
          spekCells.push(attr?.key ?? "", attr?.value ?? "");
        }

        const tglEfektifStatus = dataRiwayat.tglEfektifStatusAktif[d.id] ?? "";
        const tglMulaiPenempatan =
          d.companyId || d.branchId
            ? (dataRiwayat.tglMulaiPenempatanAktif[d.id] ?? "")
            : "";
        const tglMulaiPengguna = d.userId
          ? (dataRiwayat.tglMulaiPenggunaAktif[d.id] ?? "")
          : "";

        const tglAkhirGaransi = hitungTglGaransiBerakhirKey(d) ?? "";
        const jenisGaransi =
          d.jenisGaransi ??
          (d.durasiGaransiBulan === 0 ? "Tanpa Garansi" : "");
        const vendorGaransi = d.vendorGaransi ?? "";

        const row = sheetData.addRow([
          d.kodeInventaris ?? "",
          d.nama ?? "",
          d.type?.nama ?? "",
          d.merk ?? "",
          d.tipe ?? "",
          d.serialNumber ?? "",
          d.status ?? "",
          tglEfektifStatus,
          formatTanggalWib(d.tglBeli),
          d.hargaBeli !== null && d.hargaBeli !== undefined ? d.hargaBeli : "",
          tglAkhirGaransi,
          jenisGaransi,
          vendorGaransi,
          d.company?.nama ?? "",
          d.branch?.nama ?? "",
          tglMulaiPenempatan,
          d.user?.nama ?? "",
          tglMulaiPengguna,
          d.keterangan ?? "",
          ...spekCells,
        ]);

        row.getCell(1).numFmt = "@";
        row.getCell(6).numFmt = "@";
        terapkanStyleBarisData(row);
      });

      // 2. Sheet "Riwayat Pengguna" — Histori pengguna sebelumnya
      dataRiwayat.riwayatPengguna.forEach((item) => {
        const row = sheetRiwayatPengguna.addRow([
          item.serialNumber,
          item.kodeInventaris,
          item.namaPerangkat,
          item.namaUser,
          item.tglMulai,
          item.tglSelesai,
        ]);

        row.getCell(1).numFmt = "@";
        row.getCell(2).numFmt = "@";
        terapkanStyleBarisData(row);
      });

      // 3. Sheet "Riwayat Penempatan" — Histori penempatan sebelumnya
      dataRiwayat.riwayatPenempatan.forEach((item) => {
        const row = sheetRiwayatPenempatan.addRow([
          item.serialNumber,
          item.kodeInventaris,
          item.namaPerangkat,
          item.perusahaan,
          item.cabang,
          item.tglMulai,
          item.tglSelesai,
        ]);

        row.getCell(1).numFmt = "@";
        row.getCell(2).numFmt = "@";
        terapkanStyleBarisData(row);
      });

      // 4. Sheet "Riwayat Status" — Histori lengkap status perangkat (Rekonsiliasi Tahunan)
      dataRiwayat.riwayatStatus.forEach((item) => {
        const row = sheetRiwayatStatus.addRow([
          item.serialNumber,
          item.kodeInventaris,
          item.namaPerangkat,
          item.statusLama,
          item.statusBaru,
          item.tglEfektif,
          item.catatan,
        ]);

        row.getCell(1).numFmt = "@";
        row.getCell(2).numFmt = "@";
        terapkanStyleBarisData(row);
      });

      const daftarPerusahaan = companies.map((c) => c.nama);
      const cabangPerPerusahaan: Record<string, string[]> = {};
      for (const comp of companies) {
        cabangPerPerusahaan[comp.nama] = branches
          .filter((b) => b.companyId === comp.id)
          .map((b) => b.nama);
      }

      const daftarPengguna =
        users.length <= BATAS_MAKSIMAL_USER_DROPDOWN
          ? users.map((u) => u.nama)
          : [];

      const totalBarisValidasiData = Math.max(
        MIN_ROWS_VALIDASI,
        filteredDevices.length + 200,
      );
      const totalBarisValidasiPengguna = Math.max(
        MIN_ROWS_VALIDASI,
        dataRiwayat.riwayatPengguna.length + 200,
      );
      const totalBarisValidasiPenempatan = Math.max(
        MIN_ROWS_VALIDASI,
        dataRiwayat.riwayatPenempatan.length + 200,
      );
      const totalBarisValidasiStatus = Math.max(
        MIN_ROWS_VALIDASI,
        dataRiwayat.riwayatStatus.length + 200,
      );

      const { daftarJenis, adaMapJenis } = tambahSheetDaftarSpesifikasi(
        workbook,
        spekMap,
      );
      const adaRelasiCabang = tambahSheetRelasiCabang(
        workbook,
        cabangPerPerusahaan,
      );
      const ranges = tambahSheetReferensiMaster(workbook, {
        jenis: daftarJenis,
        perusahaan: daftarPerusahaan,
        pengguna: daftarPengguna,
      });

      const idxJenis =
        DEVICE_KOLOM_DASAR.findIndex((k) => k.header === "Jenis") + 1;
      const kolomJenis = kolomHuruf(idxJenis);
      const formulaStatus = `"${STATUS_LIST.join(",")}"`;
      const formulaJenisGaransi = `"${JENIS_GARANSI_OPTIONS.join(",")}"`;

      terapkanValidasiList(
        sheetData,
        DEVICE_KOLOM_DASAR,
        "Jenis",
        ranges.rangeJenis,
        totalBarisValidasiData,
        "Jenis tidak dikenali",
        "Jenis ini tidak ada di daftar database. Pastikan sesuai dengan Master Jenis Device.",
      );
      terapkanValidasiList(
        sheetData,
        DEVICE_KOLOM_DASAR,
        "Status",
        formulaStatus,
        totalBarisValidasiData,
        "Status tidak dikenali",
        "Pilih status perangkat yang valid. Kosongkan bila ingin memakai default Aktif.",
      );
      terapkanValidasiList(
        sheetData,
        DEVICE_KOLOM_DASAR,
        "Jenis Garansi",
        formulaJenisGaransi,
        totalBarisValidasiData,
        "Jenis Garansi tidak dikenali",
        "Pilih jenis garansi yang tersedia: Resmi / Onsite, Toko / Distributor, atau Tanpa Garansi.",
      );
      terapkanValidasiList(
        sheetData,
        DEVICE_KOLOM_DASAR,
        "Perusahaan",
        ranges.rangePerusahaan,
        totalBarisValidasiData,
        "Perusahaan tidak dikenali",
        "Perusahaan ini tidak ada di daftar database. Pastikan penulisannya sesuai.",
      );
      terapkanValidasiCabangDependen(
        sheetData,
        DEVICE_KOLOM_DASAR,
        adaRelasiCabang,
        totalBarisValidasiData,
      );
      terapkanValidasiList(
        sheetData,
        DEVICE_KOLOM_DASAR,
        "Pengguna",
        ranges.rangePengguna,
        totalBarisValidasiData,
        "Pengguna tidak dikenali",
        "Pengguna ini tidak ada di daftar user aktif. Pastikan penulisannya sesuai.",
      );

      if (adaMapJenis) {
        for (let baris = 2; baris <= 1 + totalBarisValidasiData; baris++) {
          for (let slot = 1; slot <= jumlahSlotSpek; slot++) {
            const idxNama = DEVICE_KOLOM_DASAR.length + (slot - 1) * 2 + 1;
            const kolomNama = kolomHuruf(idxNama);
            sheetData.getCell(`${kolomNama}${baris}`).dataValidation = {
              type: "list",
              allowBlank: true,
              formulae: [
                `INDIRECT(VLOOKUP($${kolomJenis}${baris},Map_Jenis_Spek,2,FALSE))`,
              ],
              showErrorMessage: false,
            };
          }
        }
      }

      terapkanValidasiList(
        sheetRiwayatPengguna,
        RIWAYAT_PENGGUNA_KOLOM,
        "Nama User",
        ranges.rangePengguna,
        totalBarisValidasiPengguna,
        "User tidak dikenali",
        "User ini tidak ada di daftar user aktif.",
      );
      terapkanValidasiList(
        sheetRiwayatPenempatan,
        RIWAYAT_PENEMPATAN_KOLOM,
        "Perusahaan",
        ranges.rangePerusahaan,
        totalBarisValidasiPenempatan,
        "Perusahaan tidak dikenali",
        "Perusahaan ini tidak ada di daftar database.",
      );
      terapkanValidasiCabangDependen(
        sheetRiwayatPenempatan,
        RIWAYAT_PENEMPATAN_KOLOM,
        adaRelasiCabang,
        totalBarisValidasiPenempatan,
      );
      terapkanValidasiList(
        sheetRiwayatStatus,
        RIWAYAT_STATUS_KOLOM,
        "Status Sebelumnya",
        formulaStatus,
        totalBarisValidasiStatus,
        "Status tidak dikenali",
        "Pilih status perangkat yang valid atau kosongkan agar diisi otomatis secara kronologis.",
      );
      terapkanValidasiList(
        sheetRiwayatStatus,
        RIWAYAT_STATUS_KOLOM,
        "Status Baru",
        formulaStatus,
        totalBarisValidasiStatus,
        "Status tidak dikenali",
        "Pilih status perangkat yang valid dari daftar.",
      );

      // Unduh file .xlsx
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const today = DATE_FORMATTER_WIB.format(new Date());
      const suffix = hasActiveFilter ? "filter-" : "";

      link.href = url;
      link.download = `export-devices-${suffix}${today}.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      onNotify?.(
        "success",
        `Berhasil mengekspor ${filteredDevices.length} perangkat beserta riwayat pengguna, penempatan, & status.`,
      );
    } catch (err) {
      console.error("Gagal export devices:", err);
      onNotify?.(
        "error",
        "Gagal mengekspor data perangkat. Silakan coba lagi.",
      );
    } finally {
      setExporting(false);
    }
  }

  return (
    <button
      type="button"
      disabled={exporting || filteredDevices.length === 0}
      onClick={jalankanExport}
      className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 shadow-2xs transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
    >
      {exporting ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : (
        <FileSpreadsheet className="h-3.5 w-3.5" />
      )}
      <span>{exporting ? "Mengekspor..." : "Export Excel"}</span>
    </button>
  );
}
