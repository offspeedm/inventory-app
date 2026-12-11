// src/app/(dashboard)/import/import-data-view.tsx
"use client";

import { useRef, useState } from "react";
import ExcelJS from "exceljs";
import {
  CheckCircle2,
  Cloud,
  FileSpreadsheet,
  Upload,
  Users,
  Wrench,
  XCircle,
} from "lucide-react";
import {
  importUsers,
  importDevices,
  importTroubleshoot,
  type HasilImport,
} from "./actions";
import { deviceFields } from "@/config/device-fields";
import { JENIS_GARANSI_OPTIONS } from "@/lib/garansi";
import {
  DEFAULT_DIVISI,
  KATEGORI_MASALAH,
  URGENCY_OPTIONS,
  STATUS_OPTIONS,
} from "@/config/ticket-fields";

type Tab = "user" | "device" | "troubleshoot";

type UserTemplateReferensi = {
  daftarPerusahaan: string[];
  cabangPerPerusahaan: Record<string, string[]>;
  daftarDivisi: string[];
};

type DeviceTemplateReferensi = {
  jenisSpesifikasiMap: Record<string, string[]>;
  daftarPerusahaan: string[];
  cabangPerPerusahaan: Record<string, string[]>;
  daftarPengguna: string[];
};

type TroubleshootTemplateReferensi = {
  daftarPerusahaan: string[];
  cabangPerPerusahaan: Record<string, string[]>;
  daftarDivisi: string[];
  daftarPengguna: string[];
  daftarTeknisi: string[];
  daftarPerangkat: string[];
};

const BIRU_HEADER = "FF2563EB";
const BORDER_ABU = "FFD1D5DB";

const MIN_SLOT_SPESIFIKASI = 4;
const MAX_SLOT_SPESIFIKASI = 12;
const USER_ROLE_LIST = ["User", "Admin"];
const USER_STATUS_LIST = ["Aktif", "Non-Aktif"];
const DEVICE_STATUS_LIST = [
  "Aktif",
  "Available",
  "Rusak",
  "Perbaikan",
  "Tidak dipakai",
  "Hilang",
  "Dihibahkan",
];
const ROWS_VALIDASI = 999;

type KolomTemplate = {
  header: string;
  width: number;
  numFmt?: string;
};

// ===== Sheet "Data" — User =====
const USER_KOLOM: KolomTemplate[] = [
  { header: "Nama Lengkap", width: 24 },
  { header: "Email", width: 28 },
  { header: "Password", width: 18, numFmt: "@" },
  { header: "No. Telepon", width: 16, numFmt: "@" },
  { header: "Jabatan", width: 20 },
  { header: "Divisi", width: 22 },
  { header: "Role", width: 14 },
  { header: "Status", width: 14 },
  { header: "Perusahaan", width: 36 },
  { header: "Cabang", width: 16 },
];

// ===== Sheet "Data" — Device =====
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

function hitungJumlahSlotSpesifikasi(
  jenisSpesifikasiMap: Record<string, string[]>,
): number {
  const sumber =
    Object.keys(jenisSpesifikasiMap).length > 0
      ? jenisSpesifikasiMap
      : deviceFields;
  const maxSpek = Object.values(sumber).reduce(
    (max, list) => Math.max(max, list.length),
    0,
  );
  return Math.max(
    MIN_SLOT_SPESIFIKASI,
    Math.min(maxSpek, MAX_SLOT_SPESIFIKASI),
  );
}

function buatKolomSpesifikasi(jumlahSlot: number): KolomTemplate[] {
  const kolom: KolomTemplate[] = [];
  for (let slot = 1; slot <= jumlahSlot; slot++) {
    kolom.push({ header: `Spesifikasi ${slot} (Nama)`, width: 18 });
    kolom.push({ header: `Spesifikasi ${slot} (Nilai)`, width: 16 });
  }
  return kolom;
}

// ===== Sheet "Riwayat Pengguna" =====
const RIWAYAT_PENGGUNA_KOLOM: KolomTemplate[] = [
  { header: "No. Seri", width: 16, numFmt: "@" },
  { header: "Kode Inventaris", width: 20, numFmt: "@" },
  { header: "Nama Perangkat", width: 24 },
  { header: "Nama User", width: 22 },
  { header: "Tanggal Mulai", width: 16, numFmt: "yyyy-mm-dd" },
  { header: "Tanggal Selesai", width: 16, numFmt: "yyyy-mm-dd" },
];

// ===== Sheet "Riwayat Penempatan" =====
const RIWAYAT_PENEMPATAN_KOLOM: KolomTemplate[] = [
  { header: "No. Seri", width: 16, numFmt: "@" },
  { header: "Kode Inventaris", width: 20, numFmt: "@" },
  { header: "Nama Perangkat", width: 24 },
  { header: "Perusahaan", width: 36 },
  { header: "Cabang", width: 16 },
  { header: "Tanggal Mulai", width: 16, numFmt: "yyyy-mm-dd" },
  { header: "Tanggal Selesai", width: 16, numFmt: "yyyy-mm-dd" },
];

// ===== Sheet "Riwayat Status" =====
const RIWAYAT_STATUS_KOLOM: KolomTemplate[] = [
  { header: "No. Seri", width: 16, numFmt: "@" },
  { header: "Kode Inventaris", width: 20, numFmt: "@" },
  { header: "Nama Perangkat", width: 24 },
  { header: "Status Sebelumnya", width: 18 },
  { header: "Status Baru", width: 18 },
  { header: "Tanggal Efektif", width: 16, numFmt: "yyyy-mm-dd" },
  { header: "Catatan", width: 30 },
];

// ===== Sheet "Update Garansi" (Bulk update perangkat terdaftar) =====
const UPDATE_GARANSI_KOLOM: KolomTemplate[] = [
  { header: "No. Seri", width: 16, numFmt: "@" },
  { header: "Kode Inventaris", width: 20, numFmt: "@" },
  { header: "Nama Perangkat", width: 24 },
  { header: "Tgl Akhir Garansi", width: 18, numFmt: "yyyy-mm-dd" },
  { header: "Jenis Garansi", width: 20 },
  { header: "Vendor Garansi", width: 22 },
];

// ===== Sheet "Data" — Troubleshoot =====
const TROUBLESHOOT_KOLOM: KolomTemplate[] = [
  { header: "No. Tiket", width: 18, numFmt: "@" },
  { header: "Judul", width: 28 },
  { header: "Kategori", width: 18 },
  { header: "Urgency", width: 24 },
  { header: "Status", width: 16 },
  { header: "Tanggal Lapor", width: 15, numFmt: "yyyy-mm-dd" },
  { header: "Tanggal Selesai", width: 15, numFmt: "yyyy-mm-dd" },
  { header: "Pelapor", width: 20 },
  { header: "User Terkendala", width: 20 },
  { header: "Perangkat", width: 30, numFmt: "@" },
  { header: "Divisi", width: 20 },
  { header: "Perusahaan", width: 36 },
  { header: "Cabang", width: 16 },
  { header: "Kendala", width: 30 },
  { header: "Teknisi", width: 20 },
  { header: "Diagnosa", width: 26 },
  { header: "Solusi", width: 28 },
  { header: "Catatan Teknisi", width: 26 },
];

function tambahSheet(
  workbook: ExcelJS.Workbook,
  namaSheet: string,
  kolom: KolomTemplate[],
) {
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
    divisi?: string[];
    pengguna?: string[];
    teknisi?: string[];
    perangkat?: string[];
    kategori?: readonly string[];
  },
): {
  rangeJenis: string | null;
  rangePerusahaan: string | null;
  formulaDivisi: string | null;
  rangePengguna: string | null;
  rangeTeknisi: string | null;
  rangePerangkat: string | null;
  formulaKategori: string | null;
} {
  const sheet = workbook.addWorksheet("Referensi", { state: "hidden" });
  let nextCol = 1;

  const daftarkanRange = (
    header: string,
    definedName: string,
    items?: readonly string[],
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

  let formulaDivisi: string | null = null;
  if (data.divisi && data.divisi.length > 0) {
    const adaKoma = data.divisi.some((d) => d.includes(","));
    const inline = data.divisi.join(",");
    if (!adaKoma && inline.length <= 240) {
      formulaDivisi = `"${inline}"`;
    } else {
      formulaDivisi = daftarkanRange("Divisi", "Ref_Divisi", data.divisi);
    }
  }

  let formulaKategori: string | null = null;
  if (data.kategori && data.kategori.length > 0) {
    const adaKoma = data.kategori.some((k) => k.includes(","));
    const inline = data.kategori.join(",");
    if (!adaKoma && inline.length <= 240) {
      formulaKategori = `"${inline}"`;
    } else {
      formulaKategori = daftarkanRange(
        "Kategori",
        "Ref_Kategori",
        data.kategori,
      );
    }
  }

  return {
    rangeJenis: daftarkanRange("Jenis", "Ref_Jenis", data.jenis),
    rangePerusahaan: daftarkanRange(
      "Perusahaan",
      "Ref_Perusahaan",
      data.perusahaan,
    ),
    formulaDivisi,
    rangePengguna: daftarkanRange("Pengguna", "Ref_Pengguna", data.pengguna),
    rangeTeknisi: daftarkanRange("Teknisi", "Ref_Teknisi", data.teknisi),
    rangePerangkat: daftarkanRange(
      "Perangkat",
      "Ref_Perangkat",
      data.perangkat,
    ),
    formulaKategori,
  };
}

function terapkanValidasiList(
  sheet: ExcelJS.Worksheet,
  kolomHeaderList: KolomTemplate[],
  namaHeader: string,
  formula: string | null,
  warningTitle: string,
  warningMsg: string,
) {
  if (!formula) return;
  const idx = kolomHeaderList.findIndex((k) => k.header === namaHeader) + 1;
  if (idx <= 0) return;

  const huruf = kolomHuruf(idx);
  for (let baris = 2; baris <= 1 + ROWS_VALIDASI; baris++) {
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
) {
  if (!adaRelasiCabang) return;

  const idxPerusahaan =
    kolomHeaderList.findIndex((k) => k.header === "Perusahaan") + 1;
  const idxCabang = kolomHeaderList.findIndex((k) => k.header === "Cabang") + 1;
  if (idxPerusahaan <= 0 || idxCabang <= 0) return;

  const kolomPerusahaan = kolomHuruf(idxPerusahaan);
  const kolomCabang = kolomHuruf(idxCabang);

  for (let baris = 2; baris <= 1 + ROWS_VALIDASI; baris++) {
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

function tambahDropdownUser(
  sheetData: ExcelJS.Worksheet,
  ranges: {
    formulaDivisi: string | null;
    rangePerusahaan: string | null;
  },
  adaRelasiCabang: boolean,
) {
  const formulaRole = `"${USER_ROLE_LIST.join(",")}"`;
  const formulaStatus = `"${USER_STATUS_LIST.join(",")}"`;

  terapkanValidasiList(
    sheetData,
    USER_KOLOM,
    "Divisi",
    ranges.formulaDivisi,
    "Divisi tidak dikenali",
    "Divisi ini tidak ada di daftar standar. Anda tetap bisa melanjutkan bila memang sengaja.",
  );

  terapkanValidasiList(
    sheetData,
    USER_KOLOM,
    "Role",
    formulaRole,
    "Role tidak valid",
    "Pilih User atau Admin. Kosongkan bila ingin memakai default User.",
  );

  terapkanValidasiList(
    sheetData,
    USER_KOLOM,
    "Status",
    formulaStatus,
    "Status tidak valid",
    "Pilih Aktif atau Non-Aktif. Kosongkan bila ingin memakai default Aktif.",
  );

  terapkanValidasiList(
    sheetData,
    USER_KOLOM,
    "Perusahaan",
    ranges.rangePerusahaan,
    "Perusahaan tidak dikenali",
    "Perusahaan ini tidak ada di daftar database. Pastikan penulisannya sesuai.",
  );

  terapkanValidasiCabangDependen(sheetData, USER_KOLOM, adaRelasiCabang);
}

function tambahDropdownDevice(
  sheetData: ExcelJS.Worksheet,
  sheetRiwayatPengguna: ExcelJS.Worksheet,
  sheetRiwayatPenempatan: ExcelJS.Worksheet,
  sheetRiwayatStatus: ExcelJS.Worksheet,
  sheetUpdateGaransi: ExcelJS.Worksheet,
  jumlahSlotSpek: number,
  ranges: {
    rangeJenis: string | null;
    rangePerusahaan: string | null;
    rangePengguna: string | null;
  },
  adaRelasiCabang: boolean,
  adaMapJenis: boolean,
) {
  const idxJenis =
    DEVICE_KOLOM_DASAR.findIndex((k) => k.header === "Jenis") + 1;
  const kolomJenis = kolomHuruf(idxJenis);
  const formulaStatus = `"${DEVICE_STATUS_LIST.join(",")}"`;
  const formulaJenisGaransi = `"${JENIS_GARANSI_OPTIONS.join(",")}"`;

  terapkanValidasiList(
    sheetData,
    DEVICE_KOLOM_DASAR,
    "Jenis",
    ranges.rangeJenis,
    "Jenis tidak dikenali",
    "Jenis ini tidak ada di daftar database. Pastikan sesuai dengan Master Jenis Device.",
  );

  terapkanValidasiList(
    sheetData,
    DEVICE_KOLOM_DASAR,
    "Status",
    formulaStatus,
    "Status tidak dikenali",
    "Pilih status perangkat yang valid. Kosongkan bila ingin memakai default Aktif.",
  );

  terapkanValidasiList(
    sheetData,
    DEVICE_KOLOM_DASAR,
    "Jenis Garansi",
    formulaJenisGaransi,
    "Jenis Garansi tidak dikenali",
    `Pilih jenis garansi yang tersedia: ${JENIS_GARANSI_OPTIONS.join(", ")}.`,
  );

  terapkanValidasiList(
    sheetData,
    DEVICE_KOLOM_DASAR,
    "Perusahaan",
    ranges.rangePerusahaan,
    "Perusahaan tidak dikenali",
    "Perusahaan ini tidak ada di daftar database. Pastikan penulisannya sesuai.",
  );

  terapkanValidasiCabangDependen(
    sheetData,
    DEVICE_KOLOM_DASAR,
    adaRelasiCabang,
  );

  terapkanValidasiList(
    sheetData,
    DEVICE_KOLOM_DASAR,
    "Pengguna",
    ranges.rangePengguna,
    "Pengguna tidak dikenali",
    "Pengguna ini tidak ada di daftar user aktif. Pastikan penulisannya sesuai.",
  );

  if (adaMapJenis) {
    for (let baris = 2; baris <= 1 + ROWS_VALIDASI; baris++) {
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
    "User tidak dikenali",
    "User ini tidak ada di daftar user aktif.",
  );

  terapkanValidasiList(
    sheetRiwayatPenempatan,
    RIWAYAT_PENEMPATAN_KOLOM,
    "Perusahaan",
    ranges.rangePerusahaan,
    "Perusahaan tidak dikenali",
    "Perusahaan ini tidak ada di daftar database.",
  );

  terapkanValidasiCabangDependen(
    sheetRiwayatPenempatan,
    RIWAYAT_PENEMPATAN_KOLOM,
    adaRelasiCabang,
  );

  terapkanValidasiList(
    sheetRiwayatStatus,
    RIWAYAT_STATUS_KOLOM,
    "Status Sebelumnya",
    formulaStatus,
    "Status tidak dikenali",
    "Pilih status perangkat yang valid atau kosongkan agar diisi otomatis secara kronologis.",
  );

  terapkanValidasiList(
    sheetRiwayatStatus,
    RIWAYAT_STATUS_KOLOM,
    "Status Baru",
    formulaStatus,
    "Status tidak dikenali",
    "Pilih status perangkat yang valid dari daftar.",
  );

  terapkanValidasiList(
    sheetUpdateGaransi,
    UPDATE_GARANSI_KOLOM,
    "Jenis Garansi",
    formulaJenisGaransi,
    "Jenis Garansi tidak dikenali",
    `Pilih jenis garansi yang tersedia: ${JENIS_GARANSI_OPTIONS.join(", ")}.`,
  );
}

function tambahDropdownTroubleshoot(
  sheetData: ExcelJS.Worksheet,
  ranges: {
    formulaKategori: string | null;
    formulaDivisi: string | null;
    rangePerusahaan: string | null;
    rangePengguna: string | null;
    rangeTeknisi: string | null;
    rangePerangkat: string | null;
  },
  adaRelasiCabang: boolean,
) {
  const formulaUrgency = `"${URGENCY_OPTIONS.join(",")}"`;
  const formulaStatus = `"${STATUS_OPTIONS.join(",")}"`;

  terapkanValidasiList(
    sheetData,
    TROUBLESHOOT_KOLOM,
    "Kategori",
    ranges.formulaKategori,
    "Kategori tidak dikenali",
    "Pilih kategori masalah dari daftar standar.",
  );

  terapkanValidasiList(
    sheetData,
    TROUBLESHOOT_KOLOM,
    "Urgency",
    formulaUrgency,
    "Urgency tidak dikenali",
    "Pilih tingkat urgency dari daftar yang tersedia.",
  );

  terapkanValidasiList(
    sheetData,
    TROUBLESHOOT_KOLOM,
    "Status",
    formulaStatus,
    "Status tidak dikenali",
    "Pilih status tiket dari daftar yang tersedia.",
  );

  terapkanValidasiList(
    sheetData,
    TROUBLESHOOT_KOLOM,
    "Pelapor",
    ranges.rangePengguna,
    "Pelapor tidak dikenali",
    "Pelapor ini tidak ada di daftar user aktif.",
  );

  terapkanValidasiList(
    sheetData,
    TROUBLESHOOT_KOLOM,
    "User Terkendala",
    ranges.rangePengguna,
    "User tidak dikenali",
    "User ini tidak ada di daftar user aktif.",
  );

  terapkanValidasiList(
    sheetData,
    TROUBLESHOOT_KOLOM,
    "Perangkat",
    ranges.rangePerangkat,
    "Perangkat tidak ada di dropdown",
    "Pilih perangkat dari daftar, atau ketik No. Seri / Kode Inventaris / Nama Perangkat secara manual.",
  );

  terapkanValidasiList(
    sheetData,
    TROUBLESHOOT_KOLOM,
    "Divisi",
    ranges.formulaDivisi,
    "Divisi tidak dikenali",
    "Divisi ini tidak ada di daftar standar.",
  );

  terapkanValidasiList(
    sheetData,
    TROUBLESHOOT_KOLOM,
    "Perusahaan",
    ranges.rangePerusahaan,
    "Perusahaan tidak dikenali",
    "Perusahaan ini tidak ada di daftar database.",
  );

  terapkanValidasiCabangDependen(
    sheetData,
    TROUBLESHOOT_KOLOM,
    adaRelasiCabang,
  );

  terapkanValidasiList(
    sheetData,
    TROUBLESHOOT_KOLOM,
    "Teknisi",
    ranges.rangeTeknisi,
    "Teknisi tidak dikenali",
    "Teknisi harus berasal dari user aktif divisi IT-CI-BD.",
  );
}

async function unduhWorkbook(workbook: ExcelJS.Workbook, fileName: string) {
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

async function unduhTemplateUser(ref: UserTemplateReferensi) {
  const workbook = new ExcelJS.Workbook();
  const sheetData = tambahSheet(workbook, "Data", USER_KOLOM);

  const adaRelasiCabang = tambahSheetRelasiCabang(
    workbook,
    ref.cabangPerPerusahaan,
  );
  const ranges = tambahSheetReferensiMaster(workbook, {
    perusahaan: ref.daftarPerusahaan,
    divisi:
      ref.daftarDivisi.length > 0 ? ref.daftarDivisi : [...DEFAULT_DIVISI],
  });

  tambahDropdownUser(sheetData, ranges, adaRelasiCabang);

  await unduhWorkbook(workbook, "template-import-user.xlsx");
}

async function unduhTemplateDevice(ref: DeviceTemplateReferensi) {
  const workbook = new ExcelJS.Workbook();
  const jumlahSlotSpek = hitungJumlahSlotSpesifikasi(ref.jenisSpesifikasiMap);
  const kolomDevice: KolomTemplate[] = [
    ...DEVICE_KOLOM_DASAR,
    ...buatKolomSpesifikasi(jumlahSlotSpek),
  ];

  const sheetData = tambahSheet(workbook, "Data", kolomDevice);
  const sheetRiwayatPengguna = tambahSheet(
    workbook,
    "Riwayat Pengguna",
    RIWAYAT_PENGGUNA_KOLOM,
  );
  const sheetRiwayatPenempatan = tambahSheet(
    workbook,
    "Riwayat Penempatan",
    RIWAYAT_PENEMPATAN_KOLOM,
  );
  const sheetRiwayatStatus = tambahSheet(
    workbook,
    "Riwayat Status",
    RIWAYAT_STATUS_KOLOM,
  );
  const sheetUpdateGaransi = tambahSheet(
    workbook,
    "Update Garansi",
    UPDATE_GARANSI_KOLOM,
  );

  const { daftarJenis, adaMapJenis } = tambahSheetDaftarSpesifikasi(
    workbook,
    ref.jenisSpesifikasiMap,
  );
  const adaRelasiCabang = tambahSheetRelasiCabang(
    workbook,
    ref.cabangPerPerusahaan,
  );
  const ranges = tambahSheetReferensiMaster(workbook, {
    jenis: daftarJenis,
    perusahaan: ref.daftarPerusahaan,
    pengguna: ref.daftarPengguna,
  });

  tambahDropdownDevice(
    sheetData,
    sheetRiwayatPengguna,
    sheetRiwayatPenempatan,
    sheetRiwayatStatus,
    sheetUpdateGaransi,
    jumlahSlotSpek,
    ranges,
    adaRelasiCabang,
    adaMapJenis,
  );

  await unduhWorkbook(workbook, "template-import-devices.xlsx");
}

async function unduhTemplateTroubleshoot(ref: TroubleshootTemplateReferensi) {
  const workbook = new ExcelJS.Workbook();
  const sheetData = tambahSheet(workbook, "Data", TROUBLESHOOT_KOLOM);

  const adaRelasiCabang = tambahSheetRelasiCabang(
    workbook,
    ref.cabangPerPerusahaan,
  );
  const ranges = tambahSheetReferensiMaster(workbook, {
    perusahaan: ref.daftarPerusahaan,
    divisi:
      ref.daftarDivisi.length > 0 ? ref.daftarDivisi : [...DEFAULT_DIVISI],
    pengguna: ref.daftarPengguna,
    teknisi: ref.daftarTeknisi,
    perangkat: ref.daftarPerangkat,
    kategori: KATEGORI_MASALAH,
  });

  tambahDropdownTroubleshoot(sheetData, ranges, adaRelasiCabang);

  await unduhWorkbook(workbook, "template-import-troubleshoot.xlsx");
}

function nilaiSelKeString(nilai: unknown): string {
  if (nilai === null || nilai === undefined) return "";

  if (nilai instanceof Date) {
    return nilai.toISOString().slice(0, 10);
  }

  if (typeof nilai === "object") {
    const obj = nilai as Record<string, unknown>;

    if (Array.isArray(obj.richText)) {
      return obj.richText
        .map((segment) => (segment as { text?: unknown })?.text ?? "")
        .join("")
        .trim();
    }
    if ("result" in obj) return nilaiSelKeString(obj.result);
    if ("text" in obj) return nilaiSelKeString(obj.text);

    return "";
  }

  return String(nilai).trim();
}

async function bacaWorkbook(file: File): Promise<ExcelJS.Workbook> {
  const buffer = await file.arrayBuffer();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  return workbook;
}

function bacaSheetRows(
  sheet: ExcelJS.Worksheet | undefined,
): Record<string, unknown>[] {
  if (!sheet) return [];

  const headerRow = sheet.getRow(1);
  const headers: string[] = [];
  headerRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
    headers[colNumber] = nilaiSelKeString(cell.value);
  });

  const jumlahKolom = headers.length - 1;
  const rows: Record<string, unknown>[] = [];

  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;

    const obj: Record<string, unknown> = {};
    let adaIsi = false;

    for (let col = 1; col <= jumlahKolom; col++) {
      const header = headers[col];
      if (!header) continue;

      const cell = row.getCell(col);
      const teks = nilaiSelKeString(cell.value);
      obj[header] = teks;
      if (teks !== "") adaIsi = true;
    }

    if (adaIsi) rows.push(obj);
  });

  return rows;
}

export function ImportDataView({
  jenisSpesifikasiMap = {},
  daftarPerusahaan = [],
  cabangPerPerusahaan = {},
  daftarDivisi = [...DEFAULT_DIVISI],
  daftarPengguna = [],
  daftarTeknisi = [],
  daftarPerangkat = [],
  userDropdownDibatalkan = false,
  batasMaksimalUser = 1000,
  perangkatDropdownDibatalkan = false,
  batasMaksimalPerangkat = 1000,
}: {
  jenisSpesifikasiMap?: Record<string, string[]>;
  daftarPerusahaan?: string[];
  cabangPerPerusahaan?: Record<string, string[]>;
  daftarDivisi?: string[];
  daftarPengguna?: string[];
  daftarTeknisi?: string[];
  daftarPerangkat?: string[];
  userDropdownDibatalkan?: boolean;
  batasMaksimalUser?: number;
  perangkatDropdownDibatalkan?: boolean;
  batasMaksimalPerangkat?: number;
}) {
  const [tab, setTab] = useState<Tab>("user");
  const [file, setFile] = useState<File | null>(null);
  const [processing, setProcessing] = useState(false);
  const [hasil, setHasil] = useState<HasilImport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const jumlahSlotSpek = hitungJumlahSlotSpesifikasi(jenisSpesifikasiMap);

  function gantiTab(next: Tab) {
    setTab(next);
    setFile(null);
    setHasil(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    setFile(e.target.files?.[0] ?? null);
    setHasil(null);
    setError(null);
  }

  async function mulaiImport() {
    if (!file) return;
    setProcessing(true);
    setError(null);
    setHasil(null);

    let workbook: ExcelJS.Workbook;
    try {
      workbook = await bacaWorkbook(file);
    } catch (err) {
      console.error("Gagal membaca file Excel:", err);
      setError(
        "Gagal membaca file. Pastikan file berformat .xlsx dan tidak rusak. " +
          "Jika masalah berlanjut, unduh ulang template dan coba lagi.",
      );
      setProcessing(false);
      return;
    }

    try {
      if (tab === "user") {
        const sheetData =
          workbook.getWorksheet("Data") ?? workbook.worksheets[0];
        const rows = bacaSheetRows(sheetData);

        if (rows.length === 0) {
          setError(
            "File tidak berisi data. Pastikan data diisi pada sheet Data.",
          );
          setProcessing(false);
          return;
        }

        const result = await importUsers(rows as never);
        setHasil(result);
      } else if (tab === "device") {
        const sheetData =
          workbook.getWorksheet("Data") ?? workbook.worksheets[0];
        const rowsDevice = bacaSheetRows(sheetData);
        const rowsRiwayatPengguna = bacaSheetRows(
          workbook.getWorksheet("Riwayat Pengguna"),
        );
        const rowsRiwayatPenempatan = bacaSheetRows(
          workbook.getWorksheet("Riwayat Penempatan"),
        );
        const rowsRiwayatStatus = bacaSheetRows(
          workbook.getWorksheet("Riwayat Status"),
        );
        const rowsUpdateGaransi = bacaSheetRows(
          workbook.getWorksheet("Update Garansi"),
        );

        if (
          rowsDevice.length === 0 &&
          rowsRiwayatPengguna.length === 0 &&
          rowsRiwayatPenempatan.length === 0 &&
          rowsRiwayatStatus.length === 0 &&
          rowsUpdateGaransi.length === 0
        ) {
          setError(
            "File tidak berisi data. Isi data pada sheet Data, sheet Riwayat, atau sheet Update Garansi.",
          );
          setProcessing(false);
          return;
        }

        const result = await importDevices({
          devices: rowsDevice as never,
          riwayatPengguna: rowsRiwayatPengguna as never,
          riwayatPenempatan: rowsRiwayatPenempatan as never,
          riwayatStatus: rowsRiwayatStatus as never,
          updateGaransi: rowsUpdateGaransi as never,
        });
        setHasil(result);
      } else {
        const sheetData =
          workbook.getWorksheet("Data") ?? workbook.worksheets[0];
        const rowsTroubleshoot = bacaSheetRows(sheetData);

        if (rowsTroubleshoot.length === 0) {
          setError(
            "File tidak berisi data. Pastikan data diisi pada sheet Data.",
          );
          setProcessing(false);
          return;
        }

        const result = await importTroubleshoot(rowsTroubleshoot as never);
        setHasil(result);
      }

      setFile(null);
      if (inputRef.current) inputRef.current.value = "";
    } catch (err) {
      console.error("Gagal memproses import:", err);
      setError(
        "Gagal menyimpan data ke server. Silakan coba lagi, atau periksa apakah data pada file " +
          "sudah sesuai format kolom yang diminta.",
      );
    } finally {
      setProcessing(false);
    }
  }

  return (
    <div className="max-w-3xl">
      {/* Header */}
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 text-white shadow-sm">
          <Cloud className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Import Data</h1>
          <p className="text-sm text-slate-500">
            Impor banyak data User, Devices, atau Troubleshoot sekaligus dari
            file Excel.
          </p>
        </div>
      </div>

      {/* Tab pemilih */}
      <div className="mb-6 inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-100 p-1">
        <button
          type="button"
          onClick={() => gantiTab("user")}
          className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition cursor-pointer ${
            tab === "user"
              ? "bg-white text-indigo-600 shadow-sm"
              : "text-slate-500 hover:text-slate-700"
          }`}
        >
          <Users className="h-4 w-4" /> Import User
        </button>
        <button
          type="button"
          onClick={() => gantiTab("device")}
          className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition cursor-pointer ${
            tab === "device"
              ? "bg-white text-indigo-600 shadow-sm"
              : "text-slate-500 hover:text-slate-700"
          }`}
        >
          <FileSpreadsheet className="h-4 w-4" /> Import Devices
        </button>
        <button
          type="button"
          onClick={() => gantiTab("troubleshoot")}
          className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition cursor-pointer ${
            tab === "troubleshoot"
              ? "bg-white text-indigo-600 shadow-sm"
              : "text-slate-500 hover:text-slate-700"
          }`}
        >
          <Wrench className="h-4 w-4" /> Import Troubleshoot
        </button>
      </div>

      {/* Langkah 1 — Unggah File */}
      <div className="mb-6 border-b border-slate-100 pb-6">
        <div className="mb-4">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-[11px] text-white">
              1
            </span>
            Unggah File
          </h2>

          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 py-10 hover:border-indigo-400 hover:bg-indigo-50/40">
            <Upload className="h-6 w-6 text-slate-400" />
            <span className="text-sm text-slate-500">
              {file ? file.name : "Klik untuk pilih file .xlsx hasil isian"}
            </span>
            <input
              ref={inputRef}
              type="file"
              accept=".xlsx"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
        </div>

        {/* Tombol Mulai Import */}
        <button
          type="button"
          onClick={mulaiImport}
          disabled={!file || processing}
          className="w-full rounded-lg border border-indigo-600 bg-indigo-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-100 disabled:text-slate-500 cursor-pointer"
        >
          {processing
            ? "Memproses..."
            : file
              ? "Mulai Import"
              : "Pilih file terlebih dahulu"}
        </button>

        {/* Pesan error umum */}
        {error && (
          <p className="mt-3 flex items-start gap-2 text-sm text-red-600">
            <XCircle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
          </p>
        )}

        {/* Hasil import */}
        {hasil && (
          <div className="mt-6">
            <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-800">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              {hasil.berhasil} data berhasil diimpor
              {(hasil.dilewati ?? 0) > 0 && (
                <span className="text-amber-600">
                  , {hasil.dilewati} duplikat dilewati
                </span>
              )}
              {hasil.gagal > 0 && (
                <span className="text-red-600">, {hasil.gagal} gagal</span>
              )}
            </p>

            {hasil.skipped && hasil.skipped.length > 0 && (
              <div className="mb-2 max-h-56 overflow-y-auto rounded-lg border border-amber-200 bg-amber-50 p-3">
                <ul className="space-y-1 text-xs text-amber-800">
                  {hasil.skipped.map((item, idx) => (
                    <li key={idx}>
                      Baris {item.baris}: {item.pesan}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {hasil.errors.length > 0 && (
              <div className="max-h-56 overflow-y-auto rounded-lg border border-red-100 bg-red-50 p-3">
                <ul className="space-y-1 text-xs text-red-700">
                  {hasil.errors.map((err, idx) => (
                    <li key={idx}>
                      Baris {err.baris}: {err.pesan}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Langkah 2 — Unduh Template */}
      <div className="mb-6 border-b border-slate-100 pb-6">
        <h2 className="mb-1 flex items-center gap-2 text-sm font-semibold text-slate-800">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-[11px] text-white">
            2
          </span>
          Unduh Template
        </h2>

        {tab === "user" && (
          <p className="mb-3 text-sm text-slate-500">
            Unduh template Excel, lalu isi data user pada sheet{" "}
            <span className="font-medium text-slate-700">Data</span> sebelum
            diunggah. Kolom{" "}
            <span className="font-medium text-slate-700">Divisi</span>,{" "}
            <span className="font-medium text-slate-700">Role</span>,{" "}
            <span className="font-medium text-slate-700">Status</span>,{" "}
            <span className="font-medium text-slate-700">Perusahaan</span>, dan{" "}
            <span className="font-medium text-slate-700">Cabang</span> sudah
            berbentuk dropdown (pilihan Cabang otomatis mengikuti Perusahaan
            yang dipilih pada baris yang sama).
          </p>
        )}

        {tab === "device" && (
          <div className="mb-3 space-y-2 text-sm text-slate-500">
            <p>
              Template berisi 5 sheet:{" "}
              <span className="font-medium text-slate-700">Data</span> (kondisi
              perangkat saat ini + garansi + spesifikasi),{" "}
              <span className="font-medium text-slate-700">
                Riwayat Pengguna
              </span>{" "}
              (histori pengguna sebelumnya),{" "}
              <span className="font-medium text-slate-700">
                Riwayat Penempatan
              </span>{" "}
              (histori lokasi sebelumnya),{" "}
              <span className="font-medium text-slate-700">Riwayat Status</span>{" "}
              (histori perubahan status perangkat untuk Rekonsiliasi Tahunan),
              dan{" "}
              <span className="font-medium text-slate-700">Update Garansi</span>{" "}
              (untuk melengkapi/memperbarui data garansi perangkat lama secara
              massal). Sheet tambahan bersifat opsional dan dapat dipakai
              sendiri tanpa mengisi sheet Data. Data duplikat pada sheet{" "}
              <span className="font-medium text-slate-700">
                Riwayat Pengguna
              </span>
              ,{" "}
              <span className="font-medium text-slate-700">
                Riwayat Penempatan
              </span>
              , dan{" "}
              <span className="font-medium text-slate-700">Riwayat Status</span>{" "}
              (baik yang tumpang tindih dengan sheet{" "}
              <span className="font-medium text-slate-700">Data</span>, ganda di
              dalam file, maupun sudah tercatat di database) akan dilewati
              otomatis agar tidak menjadi data ganda.
            </p>
            <p>
              Kolom <span className="font-medium text-slate-700">Jenis</span>,{" "}
              <span className="font-medium text-slate-700">Status</span> (7
              status aktif/non-aktif terbaru),{" "}
              <span className="font-medium text-slate-700">Jenis Garansi</span>,{" "}
              <span className="font-medium text-slate-700">Perusahaan</span>,{" "}
              <span className="font-medium text-slate-700">Cabang</span>
              {!userDropdownDibatalkan && (
                <>
                  , dan{" "}
                  <span className="font-medium text-slate-700">Pengguna</span>
                </>
              )}{" "}
              sudah berbentuk dropdown dari database. Kolom{" "}
              <span className="font-medium text-slate-700">Cabang</span>{" "}
              otomatis menyesuaikan Perusahaan, dan{" "}
              <span className="font-medium text-slate-700">
                Spesifikasi (Nama)
              </span>{" "}
              otomatis menyesuaikan Jenis perangkat sesuai konfigurasi Master
              Jenis Device di database. Dropdown tersedia untuk 999 baris
              pertama.
            </p>
            {userDropdownDibatalkan && (
              <p className="text-xs text-amber-700">
                Catatan: Dropdown kolom Pengguna dibatalkan otomatis karena
                jumlah user aktif melebihi {batasMaksimalUser} data agar
                aplikasi dan file Excel tetap ringan. Silakan ketik nama
                pengguna secara manual sesuai data terdaftar.
              </p>
            )}
          </div>
        )}

        {tab === "troubleshoot" && (
          <div className="mb-3 space-y-2 text-sm text-slate-500">
            <p>
              Unduh template Excel, lalu isi laporan atau riwayat tiket pada
              sheet <span className="font-medium text-slate-700">Data</span>{" "}
              sebelum diunggah. Jika{" "}
              <span className="font-medium text-slate-700">No. Tiket</span>{" "}
              dikosongkan, sistem akan membuatkannya otomatis dengan format{" "}
              <span className="font-medium text-slate-700">
                TKT-YYYYMMDD-URUT
              </span>
              .
            </p>
            <p>
              Kolom <span className="font-medium text-slate-700">Kategori</span>
              , <span className="font-medium text-slate-700">Urgency</span>,{" "}
              <span className="font-medium text-slate-700">Status</span>,{" "}
              {!userDropdownDibatalkan && (
                <>
                  <span className="font-medium text-slate-700">Pelapor</span>,{" "}
                  <span className="font-medium text-slate-700">
                    User Terkendala
                  </span>
                  ,{" "}
                </>
              )}
              {!perangkatDropdownDibatalkan && (
                <>
                  <span className="font-medium text-slate-700">Perangkat</span>
                  ,{" "}
                </>
              )}
              <span className="font-medium text-slate-700">Divisi</span>,{" "}
              <span className="font-medium text-slate-700">Perusahaan</span>,{" "}
              <span className="font-medium text-slate-700">Cabang</span>, dan{" "}
              <span className="font-medium text-slate-700">Teknisi</span> sudah
              berbentuk dropdown dari database.
            </p>
            {perangkatDropdownDibatalkan && (
              <p className="text-xs text-amber-700">
                Catatan: Dropdown kolom Perangkat dibatalkan otomatis karena
                jumlah perangkat melebihi {batasMaksimalPerangkat} data. Silakan
                ketik No. Seri, Kode Inventaris, atau Nama Perangkat secara
                manual.
              </p>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            if (tab === "user") {
              unduhTemplateUser({
                daftarPerusahaan,
                cabangPerPerusahaan,
                daftarDivisi,
              });
            } else if (tab === "device") {
              unduhTemplateDevice({
                jenisSpesifikasiMap,
                daftarPerusahaan,
                cabangPerPerusahaan,
                daftarPengguna,
              });
            } else {
              unduhTemplateTroubleshoot({
                daftarPerusahaan,
                cabangPerPerusahaan,
                daftarDivisi,
                daftarPengguna,
                daftarTeknisi,
                daftarPerangkat,
              });
            }
          }}
          className="inline-flex items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-100 cursor-pointer"
        >
          <FileSpreadsheet className="h-4 w-4" /> Unduh Template{" "}
          {tab === "user"
            ? "User"
            : tab === "device"
              ? "Devices"
              : "Troubleshoot"}
        </button>
      </div>

      {/* Format Kolom */}
      <div className="pb-2">
        <p className="mb-2 text-sm font-semibold text-slate-800">
          Format Kolom
        </p>

        {tab === "user" && (
          <ul className="space-y-1.5 text-sm text-slate-500">
            <li>
              <span className="font-medium text-slate-700">Nama Lengkap</span> —
              wajib diisi, harus unik
            </li>
            <li>
              <span className="font-medium text-slate-700">Email</span> —
              opsional, format email valid &amp; unik (disimpan huruf kecil)
            </li>
            <li>
              <span className="font-medium text-slate-700">Password</span> —
              opsional, minimal 6 karakter (di-enkripsi otomatis saat disimpan;
              kosongkan bila user tidak butuh akses login)
            </li>
            <li>
              <span className="font-medium text-slate-700">
                No. Telepon, Jabatan
              </span>{" "}
              — opsional, teks bebas
            </li>
            <li>
              <span className="font-medium text-slate-700">Divisi</span> —
              opsional, dropdown dari daftar divisi
            </li>
            <li>
              <span className="font-medium text-slate-700">Role, Status</span> —
              opsional, dropdown (Role default &quot;User&quot;, pilihan: User /
              Admin; Status default &quot;Aktif&quot;, pilihan: Aktif /
              Non-Aktif)
            </li>
            <li>
              <span className="font-medium text-slate-700">
                Perusahaan, Cabang
              </span>{" "}
              — opsional, dropdown dari database; pilih Perusahaan terlebih
              dahulu agar pilihan Cabang menyesuaikan
            </li>
          </ul>
        )}

        {tab === "device" && (
          <div className="space-y-4 text-sm text-slate-500">
            <div>
              <p className="mb-1 font-semibold text-slate-700">
                Sheet &quot;Data&quot;
              </p>
              <ul className="space-y-1.5">
                <li>
                  <span className="font-medium text-slate-700">
                    Kode Inventaris
                  </span>{" "}
                  — opsional, unik; jika dikosongkan otomatis dibuat sistem
                  sesuai Jenis, Perusahaan, dan Tahun Beli
                </li>
                <li>
                  <span className="font-medium text-slate-700">
                    Nama Perangkat
                  </span>{" "}
                  — wajib diisi, harus unik
                </li>
                <li>
                  <span className="font-medium text-slate-700">
                    Jenis, Status
                  </span>{" "}
                  — opsional, dropdown (Status default &quot;Aktif&quot;;
                  pilihan: {DEVICE_STATUS_LIST.join(", ")})
                </li>
                <li>
                  <span className="font-medium text-slate-700">
                    Merk, Tipe/Model, No. Seri, Keterangan
                  </span>{" "}
                  — opsional, teks bebas (No. Seri harus unik bila diisi)
                </li>
                <li>
                  <span className="font-medium text-slate-700">
                    Tgl Efektif Status
                  </span>{" "}
                  — opsional, format YYYY-MM-DD (tanggal mulai berlakunya status
                  saat ini, mis. tanggal rusak/hibah untuk Rekonsiliasi Tahunan;
                  jika kosong mengikuti Tanggal Beli atau hari ini)
                </li>
                <li>
                  <span className="font-medium text-slate-700">
                    Tanggal Beli
                  </span>{" "}
                  — opsional, format YYYY-MM-DD (juga mendukung DD/MM/YYYY)
                </li>
                <li>
                  <span className="font-medium text-slate-700">Harga Beli</span>{" "}
                  — opsional, angka saja (tanpa huruf)
                </li>
                <li>
                  <span className="font-medium text-slate-700">
                    Tgl Akhir Garansi, Jenis Garansi, Vendor Garansi
                  </span>{" "}
                  — opsional; Tgl Akhir Garansi format YYYY-MM-DD, Jenis Garansi
                  berupa dropdown ({JENIS_GARANSI_OPTIONS.join(" / ")}; memilih
                  &quot;Tanpa Garansi&quot; menandai unit Tidak Bergaransi, dan
                  memilih &quot;Expired&quot; menandai garansi perangkat lama
                  sudah habis tanpa perlu mengisi tanggal), dan Vendor Garansi
                  berupa teks bebas
                </li>
                <li>
                  <span className="font-medium text-slate-700">
                    Perusahaan, Cabang, Pengguna
                  </span>{" "}
                  — opsional, kondisi <span className="italic">saat ini</span>;
                  pilih Perusahaan terlebih dahulu agar pilihan Cabang otomatis
                  menyesuaikan
                  {userDropdownDibatalkan
                    ? ", sedangkan Pengguna diisi manual sesuai nama terdaftar"
                    : ""}
                </li>
                <li>
                  <span className="font-medium text-slate-700">
                    Tgl Mulai Penempatan, Tgl Mulai Pengguna
                  </span>{" "}
                  — opsional, format YYYY-MM-DD; jika kosong ikut Tanggal Beli,
                  jika itu pun kosong memakai tanggal hari ini
                </li>
                <li>
                  <span className="font-medium text-slate-700">
                    Spesifikasi 1-{jumlahSlotSpek} (Nama) &amp; (Nilai)
                  </span>{" "}
                  — opsional, {jumlahSlotSpek} pasang kolom untuk spesifikasi
                  teknis. Kolom{" "}
                  <span className="font-medium text-slate-700">(Nama)</span>{" "}
                  berupa dropdown yang{" "}
                  <span className="italic">otomatis menyesuaikan</span> pilihan
                  Jenis pada baris yang sama; kolom{" "}
                  <span className="font-medium text-slate-700">(Nilai)</span>{" "}
                  tetap bebas diisi teks. Kosongkan pasangan yang tidak dipakai
                </li>
              </ul>
            </div>
            <div>
              <p className="mb-1 font-semibold text-slate-700">
                Sheet &quot;Riwayat Pengguna&quot; (opsional)
              </p>
              <ul className="space-y-1.5">
                <li>
                  <span className="font-medium text-slate-700">
                    No. Seri, Kode Inventaris, atau Nama Perangkat
                  </span>{" "}
                  — salah satu wajib diisi untuk mencocokkan perangkat pada
                  sheet Data atau database
                </li>
                <li>
                  <span className="font-medium text-slate-700">Nama User</span>{" "}
                  — wajib diisi, harus user yang sudah terdaftar
                </li>
                <li>
                  <span className="font-medium text-slate-700">
                    Tanggal Mulai, Tanggal Selesai
                  </span>{" "}
                  — Tanggal Mulai wajib (YYYY-MM-DD), Tanggal Selesai opsional
                </li>
              </ul>
            </div>
            <div>
              <p className="mb-1 font-semibold text-slate-700">
                Sheet &quot;Riwayat Penempatan&quot; (opsional)
              </p>
              <ul className="space-y-1.5">
                <li>
                  <span className="font-medium text-slate-700">
                    No. Seri, Kode Inventaris, atau Nama Perangkat
                  </span>{" "}
                  — salah satu wajib diisi
                </li>
                <li>
                  <span className="font-medium text-slate-700">
                    Perusahaan, Cabang
                  </span>{" "}
                  — Perusahaan wajib diisi; Cabang opsional (dropdown
                  menyesuaikan Perusahaan)
                </li>
                <li>
                  <span className="font-medium text-slate-700">
                    Tanggal Mulai, Tanggal Selesai
                  </span>{" "}
                  — Tanggal Mulai wajib (YYYY-MM-DD), Tanggal Selesai opsional
                </li>
              </ul>
            </div>
            <div>
              <p className="mb-1 font-semibold text-slate-700">
                Sheet &quot;Riwayat Status&quot; (opsional)
              </p>
              <ul className="space-y-1.5">
                <li>
                  <span className="font-medium text-slate-700">
                    No. Seri, Kode Inventaris, atau Nama Perangkat
                  </span>{" "}
                  — salah satu wajib diisi untuk mencocokkan perangkat
                </li>
                <li>
                  <span className="font-medium text-slate-700">
                    Status Sebelumnya, Status Baru
                  </span>{" "}
                  — Status Baru wajib (dropdown 7 status); Status Sebelumnya
                  opsional (otomatis menyambung kronologis bila dikosongkan)
                </li>
                <li>
                  <span className="font-medium text-slate-700">
                    Tanggal Efektif, Catatan
                  </span>{" "}
                  — Tanggal Efektif wajib (YYYY-MM-DD); Catatan opsional
                </li>
              </ul>
            </div>
            <div>
              <p className="mb-1 font-semibold text-slate-700">
                Sheet &quot;Update Garansi&quot; (opsional — bulk update perangkat
                lama)
              </p>
              <ul className="space-y-1.5">
                <li>
                  <span className="font-medium text-slate-700">
                    No. Seri, Kode Inventaris, atau Nama Perangkat
                  </span>{" "}
                  — salah satu wajib diisi untuk mencocokkan perangkat yang
                  sudah terdaftar di database
                </li>
                <li>
                  <span className="font-medium text-slate-700">
                    Tgl Akhir Garansi, Jenis Garansi, Vendor Garansi
                  </span>{" "}
                  — isi minimal salah satu; memilih &quot;Expired&quot; atau
                  &quot;Tanpa Garansi&quot; pada Jenis Garansi dapat langsung
                  dipakai tanpa mengisi Tgl Akhir Garansi untuk melengkapi
                  garansi perangkat lama secara massal
                </li>
              </ul>
            </div>
          </div>
        )}

        {tab === "troubleshoot" && (
          <ul className="space-y-1.5 text-sm text-slate-500">
            <li>
              <span className="font-medium text-slate-700">No. Tiket</span> —
              opsional, harus unik; jika dikosongkan otomatis dibuat dengan
              format <span className="font-medium">TKT-YYYYMMDD-URUT</span>
            </li>
            <li>
              <span className="font-medium text-slate-700">Judul</span> — wajib
              diisi
            </li>
            <li>
              <span className="font-medium text-slate-700">
                Kategori, Urgency, Status
              </span>{" "}
              — opsional, sudah berbentuk dropdown (Urgency default
              &quot;Mengganggu pekerjaan&quot;, Status default &quot;Baru&quot;;
              jika Tanggal Selesai diisi, Status otomatis menjadi
              &quot;Selesai&quot;)
            </li>
            <li>
              <span className="font-medium text-slate-700">
                Tanggal Lapor, Tanggal Selesai
              </span>{" "}
              — opsional, format tanggal saja YYYY-MM-DD (WIB; Tanggal Lapor
              default hari ini)
            </li>
            <li>
              <span className="font-medium text-slate-700">
                Pelapor, User Terkendala
              </span>{" "}
              — opsional, dropdown nama user aktif; jika
              Divisi/Perusahaan/Cabang dikosongkan, otomatis mengikuti Perangkat
              / User Terkendala / Pelapor
            </li>
            <li>
              <span className="font-medium text-slate-700">Perangkat</span> —
              opsional, pilih dari dropdown (format{" "}
              <span className="font-medium text-slate-700">
                Nama Perangkat [Kode]
              </span>
              ) atau ketik{" "}
              <span className="font-medium text-slate-700">No. Seri</span>,{" "}
              <span className="font-medium text-slate-700">
                Kode Inventaris
              </span>
              , atau{" "}
              <span className="font-medium text-slate-700">Nama Perangkat</span>
            </li>
            <li>
              <span className="font-medium text-slate-700">
                Divisi, Perusahaan, Cabang
              </span>{" "}
              — opsional, dropdown; Cabang otomatis menyesuaikan Perusahaan
            </li>
            <li>
              <span className="font-medium text-slate-700">
                Kendala, Teknisi, Diagnosa, Solusi, Catatan Teknisi
              </span>{" "}
              — opsional; Teknisi berupa dropdown user aktif divisi IT-CI-BD
            </li>
          </ul>
        )}
      </div>
    </div>
  );
}
