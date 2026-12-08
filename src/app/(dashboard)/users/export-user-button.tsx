// src/app/(dashboard)/users/export-user-button.tsx
"use client";

import { useState } from "react";
import ExcelJS from "exceljs";
import { FileSpreadsheet, Loader2 } from "lucide-react";
import { DEFAULT_DIVISI } from "@/config/ticket-fields";
import { normalizeRole } from "@/lib/role";
import type { UserRow } from "./tabel-user";

type CompanyOption = { id: number; nama: string };
type BranchOption = { id: number; nama: string; companyId: number | null };

type KolomTemplate = {
  header: string;
  width: number;
  numFmt?: string;
};

const BIRU_HEADER = "FF2563EB";
const BORDER_ABU = "FFD1D5DB";
const MIN_ROWS_VALIDASI = 999;

const USER_ROLE_LIST = ["User", "Admin"];
const USER_STATUS_LIST = ["Aktif", "Non-Aktif"];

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

const DATE_FORMATTER_WIB = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function formatStatusUser(status: string | null | undefined): string {
  const s = (status ?? "").trim().toLowerCase();
  if (s === "non-aktif" || s === "nonaktif") return "Non-Aktif";
  return "Aktif";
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
  perusahaan: string[],
  divisi: string[],
): {
  rangePerusahaan: string | null;
  formulaDivisi: string | null;
} {
  const sheet = workbook.addWorksheet("Referensi", { state: "hidden" });
  let nextCol = 1;

  const daftarkanRange = (
    header: string,
    definedName: string,
    items: string[],
  ): string | null => {
    if (items.length === 0) return null;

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
  if (divisi.length > 0) {
    const adaKoma = divisi.some((d) => d.includes(","));
    const inline = divisi.join(",");
    if (!adaKoma && inline.length <= 240) {
      formulaDivisi = `"${inline}"`;
    } else {
      formulaDivisi = daftarkanRange("Divisi", "Ref_Divisi", divisi);
    }
  }

  return {
    rangePerusahaan: daftarkanRange("Perusahaan", "Ref_Perusahaan", perusahaan),
    formulaDivisi,
  };
}

function terapkanValidasiList(
  sheet: ExcelJS.Worksheet,
  namaHeader: string,
  formula: string | null,
  totalBarisValidasi: number,
  warningTitle: string,
  warningMsg: string,
) {
  if (!formula) return;
  const idx = USER_KOLOM.findIndex((k) => k.header === namaHeader) + 1;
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
  adaRelasiCabang: boolean,
  totalBarisValidasi: number,
) {
  if (!adaRelasiCabang) return;

  const idxPerusahaan =
    USER_KOLOM.findIndex((k) => k.header === "Perusahaan") + 1;
  const idxCabang = USER_KOLOM.findIndex((k) => k.header === "Cabang") + 1;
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

export function ExportUserButton({
  allUsers,
  filteredUsers,
  companies,
  branches,
  hasActiveFilter,
  onNotify,
}: {
  allUsers: UserRow[];
  filteredUsers: UserRow[];
  companies: CompanyOption[];
  branches: BranchOption[];
  hasActiveFilter: boolean;
  onNotify?: (type: "success" | "error", message: string) => void;
}) {
  const [exporting, setExporting] = useState(false);

  async function jalankanExport() {
    if (filteredUsers.length === 0) {
      onNotify?.("error", "Tidak ada data user untuk diexport.");
      return;
    }

    setExporting(true);

    try {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet("Data");

      sheet.columns = USER_KOLOM.map((k) => ({
        header: k.header,
        width: k.width,
      }));

      USER_KOLOM.forEach((k, idx) => {
        if (k.numFmt) {
          sheet.getColumn(idx + 1).numFmt = k.numFmt;
        }
      });

      // Styling Header agar identik dengan template Import User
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

      // Isi Data User sesuai hasil filter aktif (Password sengaja dikosongkan demi keamanan)
      filteredUsers.forEach((u) => {
        const row = sheet.addRow([
          u.nama ?? "",
          u.email ?? "",
          "",
          u.noTelp ?? "",
          u.jabatan ?? "",
          u.divisi ?? "",
          normalizeRole(u.role),
          formatStatusUser(u.status),
          u.company?.nama ?? "",
          u.branch?.nama ?? "",
        ]);

        row.getCell(3).numFmt = "@";
        row.getCell(4).numFmt = "@";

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

      sheet.views = [{ state: "frozen", ySplit: 1 }];

      // Dropdown validasi agar file hasil export siap dijadikan backup & di-import kembali
      const daftarPerusahaan = companies.map((c) => c.nama);
      const cabangPerPerusahaan: Record<string, string[]> = {};
      for (const comp of companies) {
        cabangPerPerusahaan[comp.nama] = branches
          .filter((b) => b.companyId === comp.id)
          .map((b) => b.nama);
      }

      const divisiSet = new Set<string>(DEFAULT_DIVISI);
      allUsers.forEach((u) => {
        if (u.divisi?.trim()) divisiSet.add(u.divisi.trim());
      });
      const daftarDivisi = Array.from(divisiSet);

      const totalBarisValidasi = Math.max(
        MIN_ROWS_VALIDASI,
        filteredUsers.length + 200,
      );
      const adaRelasiCabang = tambahSheetRelasiCabang(
        workbook,
        cabangPerPerusahaan,
      );
      const ranges = tambahSheetReferensiMaster(
        workbook,
        daftarPerusahaan,
        daftarDivisi,
      );

      const formulaRole = `"${USER_ROLE_LIST.join(",")}"`;
      const formulaStatus = `"${USER_STATUS_LIST.join(",")}"`;

      terapkanValidasiList(
        sheet,
        "Divisi",
        ranges.formulaDivisi,
        totalBarisValidasi,
        "Divisi tidak dikenali",
        "Divisi ini tidak ada di daftar standar. Anda tetap bisa melanjutkan bila memang sengaja.",
      );
      terapkanValidasiList(
        sheet,
        "Role",
        formulaRole,
        totalBarisValidasi,
        "Role tidak valid",
        "Pilih User atau Admin. Kosongkan bila ingin memakai default User.",
      );
      terapkanValidasiList(
        sheet,
        "Status",
        formulaStatus,
        totalBarisValidasi,
        "Status tidak valid",
        "Pilih Aktif atau Non-Aktif. Kosongkan bila ingin memakai default Aktif.",
      );
      terapkanValidasiList(
        sheet,
        "Perusahaan",
        ranges.rangePerusahaan,
        totalBarisValidasi,
        "Perusahaan tidak dikenali",
        "Perusahaan ini tidak ada di daftar database. Pastikan penulisannya sesuai.",
      );
      terapkanValidasiCabangDependen(
        sheet,
        adaRelasiCabang,
        totalBarisValidasi,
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
      link.download = `export-user-${suffix}${today}.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      onNotify?.(
        "success",
        `Berhasil mengekspor ${filteredUsers.length} data user ke Excel.`,
      );
    } catch (err) {
      console.error("Gagal export user:", err);
      onNotify?.("error", "Gagal mengekspor data user. Silakan coba lagi.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <button
      type="button"
      disabled={exporting || filteredUsers.length === 0}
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
