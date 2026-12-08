// src/app/(dashboard)/troubleshooting/export-troubleshooting-button.tsx
"use client";

import { useState } from "react";
import ExcelJS from "exceljs";
import { FileSpreadsheet, Loader2 } from "lucide-react";
import {
  DEFAULT_DIVISI,
  KATEGORI_MASALAH,
  URGENCY_OPTIONS,
  STATUS_OPTIONS,
} from "@/config/ticket-fields";

type CompanyOption = { id: number; nama: string };
type BranchOption = { id: number; nama: string; companyId: number | null };
type UserOption = {
  id: number;
  nama: string;
  divisi?: string | null;
  status?: string;
};
type DeviceOption = {
  id: number;
  nama: string;
  kodeInventaris?: string | null;
  serialNumber?: string | null;
};

export type TroubleshootingExportItem = {
  id: number;
  noTiket?: string | null;
  judul: string;
  kategori?: string | null;
  prioritas?: string | null;
  status: string;
  tglLapor?: Date | string | null;
  tglSelesai?: Date | string | null;
  divisi?: string | null;
  kendala?: string | null;
  diagnosa?: string | null;
  solusi?: string | null;
  catatanTeknisi?: string | null;
  user?: { nama: string } | null;
  userTerkendala?: { nama: string } | null;
  teknisi?: { nama: string } | null;
  device?: {
    nama: string;
    serialNumber?: string | null;
    kodeInventaris?: string | null;
  } | null;
  company?: { nama: string } | null;
  branch?: { nama: string } | null;
};

type KolomTemplate = {
  header: string;
  width: number;
  numFmt?: string;
};

const BIRU_HEADER = "FF2563EB";
const BORDER_ABU = "FFD1D5DB";
const MIN_ROWS_VALIDASI = 999;
const BATAS_MAKSIMAL_USER_DROPDOWN = 1000;
const BATAS_MAKSIMAL_PERANGKAT_DROPDOWN = 1000;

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

const DATE_FORMATTER_WIB = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function formatTanggalWib(val: Date | string | null | undefined): string {
  if (!val) return "";
  const date = val instanceof Date ? val : new Date(val);
  if (Number.isNaN(date.getTime())) return "";
  return DATE_FORMATTER_WIB.format(date);
}

function formatLabelPerangkat(
  device:
    | {
        nama: string;
        kodeInventaris?: string | null;
        serialNumber?: string | null;
      }
    | null
    | undefined,
): string {
  if (!device) return "";
  const kode = device.kodeInventaris?.trim() || device.serialNumber?.trim();
  return kode ? `${device.nama} [${kode}]` : device.nama;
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
    perusahaan?: string[];
    divisi?: string[];
    pengguna?: string[];
    teknisi?: string[];
    perangkat?: string[];
    kategori?: readonly string[];
  },
): {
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

export function ExportTroubleshootingButton({
  filteredTickets,
  companies,
  branches,
  users,
  devices = [],
  hasActiveFilter = false,
  onNotify,
}: {
  filteredTickets: TroubleshootingExportItem[];
  companies: CompanyOption[];
  branches: BranchOption[];
  users: UserOption[];
  devices?: DeviceOption[];
  hasActiveFilter?: boolean;
  onNotify?: (type: "success" | "error", message: string) => void;
}) {
  const [exporting, setExporting] = useState(false);

  async function jalankanExport() {
    if (filteredTickets.length === 0) {
      onNotify?.("error", "Tidak ada data tiket untuk diexport.");
      return;
    }

    setExporting(true);

    try {
      const workbook = new ExcelJS.Workbook();
      const sheetData = buatSheetDenganHeader(
        workbook,
        "Data",
        TROUBLESHOOT_KOLOM,
      );

      // Isi baris data tiket sesuai filter aktif (format identik dengan template Import Troubleshoot)
      filteredTickets.forEach((t) => {
        const perangkatIdentifier = formatLabelPerangkat(t.device);

        const row = sheetData.addRow([
          t.noTiket ?? "",
          t.judul ?? "",
          t.kategori ?? "",
          t.prioritas ?? "",
          t.status ?? "",
          formatTanggalWib(t.tglLapor),
          formatTanggalWib(t.tglSelesai),
          t.user?.nama ?? "",
          t.userTerkendala?.nama ?? "",
          perangkatIdentifier,
          t.divisi ?? "",
          t.company?.nama ?? "",
          t.branch?.nama ?? "",
          t.kendala ?? "",
          t.teknisi?.nama ?? "",
          t.diagnosa ?? "",
          t.solusi ?? "",
          t.catatanTeknisi ?? "",
        ]);

        // Simpan No. Tiket & identitas Perangkat sebagai teks agar format tidak berubah di Excel
        row.getCell(1).numFmt = "@";
        row.getCell(10).numFmt = "@";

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
      });

      // Siapkan data referensi dropdown (identik dengan template Import Troubleshoot)
      const daftarPerusahaan = companies.map((c) => c.nama);
      const cabangPerPerusahaan: Record<string, string[]> = {};
      for (const comp of companies) {
        cabangPerPerusahaan[comp.nama] = branches
          .filter((b) => b.companyId === comp.id)
          .map((b) => b.nama);
      }

      const activeUsers = users.filter(
        (u) => (u.status ?? "Aktif").trim().toLowerCase() === "aktif",
      );

      const daftarPengguna =
        activeUsers.length <= BATAS_MAKSIMAL_USER_DROPDOWN
          ? activeUsers.map((u) => u.nama)
          : [];

      const daftarTeknisi = activeUsers
        .filter((u) => (u.divisi ?? "").trim().toUpperCase() === "IT-CI-BD")
        .map((u) => u.nama);

      const daftarPerangkat =
        devices.length <= BATAS_MAKSIMAL_PERANGKAT_DROPDOWN
          ? devices.map((d) => formatLabelPerangkat(d))
          : [];

      const divisiSet = new Set<string>(DEFAULT_DIVISI);
      for (const u of users) {
        const d = u.divisi?.trim();
        if (d) divisiSet.add(d);
      }
      for (const t of filteredTickets) {
        const d = t.divisi?.trim();
        if (d) divisiSet.add(d);
      }

      const totalBarisValidasi = Math.max(
        MIN_ROWS_VALIDASI,
        filteredTickets.length + 200,
      );

      const adaRelasiCabang = tambahSheetRelasiCabang(
        workbook,
        cabangPerPerusahaan,
      );
      const ranges = tambahSheetReferensiMaster(workbook, {
        perusahaan: daftarPerusahaan,
        divisi: Array.from(divisiSet),
        pengguna: daftarPengguna,
        teknisi: daftarTeknisi,
        perangkat: daftarPerangkat,
        kategori: KATEGORI_MASALAH,
      });

      const formulaUrgency = `"${URGENCY_OPTIONS.join(",")}"`;
      const formulaStatus = `"${STATUS_OPTIONS.join(",")}"`;

      terapkanValidasiList(
        sheetData,
        TROUBLESHOOT_KOLOM,
        "Kategori",
        ranges.formulaKategori,
        totalBarisValidasi,
        "Kategori tidak dikenali",
        "Pilih kategori masalah dari daftar standar.",
      );
      terapkanValidasiList(
        sheetData,
        TROUBLESHOOT_KOLOM,
        "Urgency",
        formulaUrgency,
        totalBarisValidasi,
        "Urgency tidak dikenali",
        "Pilih tingkat urgency dari daftar yang tersedia.",
      );
      terapkanValidasiList(
        sheetData,
        TROUBLESHOOT_KOLOM,
        "Status",
        formulaStatus,
        totalBarisValidasi,
        "Status tidak dikenali",
        "Pilih status tiket dari daftar yang tersedia.",
      );
      terapkanValidasiList(
        sheetData,
        TROUBLESHOOT_KOLOM,
        "Pelapor",
        ranges.rangePengguna,
        totalBarisValidasi,
        "Pelapor tidak dikenali",
        "Pelapor ini tidak ada di daftar user aktif.",
      );
      terapkanValidasiList(
        sheetData,
        TROUBLESHOOT_KOLOM,
        "User Terkendala",
        ranges.rangePengguna,
        totalBarisValidasi,
        "User tidak dikenali",
        "User ini tidak ada di daftar user aktif.",
      );
      terapkanValidasiList(
        sheetData,
        TROUBLESHOOT_KOLOM,
        "Perangkat",
        ranges.rangePerangkat,
        totalBarisValidasi,
        "Perangkat tidak ada di dropdown",
        "Pilih perangkat dari daftar, atau ketik No. Seri / Kode Inventaris / Nama Perangkat secara manual.",
      );
      terapkanValidasiList(
        sheetData,
        TROUBLESHOOT_KOLOM,
        "Divisi",
        ranges.formulaDivisi,
        totalBarisValidasi,
        "Divisi tidak dikenali",
        "Divisi ini tidak ada di daftar standar.",
      );
      terapkanValidasiList(
        sheetData,
        TROUBLESHOOT_KOLOM,
        "Perusahaan",
        ranges.rangePerusahaan,
        totalBarisValidasi,
        "Perusahaan tidak dikenali",
        "Perusahaan ini tidak ada di daftar database.",
      );
      terapkanValidasiCabangDependen(
        sheetData,
        TROUBLESHOOT_KOLOM,
        adaRelasiCabang,
        totalBarisValidasi,
      );
      terapkanValidasiList(
        sheetData,
        TROUBLESHOOT_KOLOM,
        "Teknisi",
        ranges.rangeTeknisi,
        totalBarisValidasi,
        "Teknisi tidak dikenali",
        "Teknisi harus berasal dari user aktif divisi IT-CI-BD.",
      );

      // Unduh file .xlsx
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const today = formatTanggalWib(new Date());
      const suffix = hasActiveFilter ? "filter-" : "";

      link.href = url;
      link.download = `export-troubleshoot-${suffix}${today}.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      onNotify?.(
        "success",
        `Berhasil mengekspor ${filteredTickets.length} data tiket troubleshooting ke Excel.`,
      );
    } catch (err) {
      console.error("Gagal export troubleshooting:", err);
      onNotify?.(
        "error",
        "Gagal mengekspor data troubleshooting. Silakan coba lagi.",
      );
    } finally {
      setExporting(false);
    }
  }

  return (
    <button
      type="button"
      disabled={exporting || filteredTickets.length === 0}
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
