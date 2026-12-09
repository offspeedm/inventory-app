"use client";

import { useEffect, useMemo, useState } from "react";
import ExcelJS from "exceljs";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  ArrowUpDown,
  FileSpreadsheet,
  FileText,
  History,
  Laptop,
  Loader2,
  Search,
} from "lucide-react";
import {
  getDetailDevices,
  getRiwayatPerubahan,
  type DetailDeviceRow,
  type RiwayatPerubahanRow,
} from "./actions";
import { DeviceReportLink } from "./device-report-link";
import { TablePagination } from "./table-pagination";

type SortField =
  | "nama"
  | "jenis"
  | "perusahaan"
  | "pengguna"
  | "jumlahPerubahanUser"
  | "jumlahPerubahanPerusahaan"
  | "jumlahPerubahanCabang"
  | "jumlahPerubahanStatus"
  | "status";
type SortDir = "asc" | "desc";

const BIRU_HEADER: [number, number, number] = [37, 99, 235];
const BIRU_HEX = "FF2563EB";

function fmtTanggal(value: Date | string | null): string {
  if (!value) return "-";
  const d =
    typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())
      ? new Date(`${value.trim()}T00:00:00+07:00`)
      : new Date(value);
  return d.toLocaleDateString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function statusBadge(status: string): string {
  switch (status) {
    case "Aktif":
      return "bg-emerald-100 text-emerald-700";
    case "Available":
      return "bg-sky-100 text-sky-700";
    case "Rusak":
      return "bg-orange-100 text-orange-700";
    case "Perbaikan":
      return "bg-amber-100 text-amber-700";
    case "Hilang":
      return "bg-red-100 text-red-700";
    case "Dihibahkan":
      return "bg-purple-100 text-purple-700";
    case "Tidak dipakai":
      return "bg-slate-200 text-slate-700";
    default:
      return "bg-slate-100 text-slate-600";
  }
}

function jenisBadge(jenis: string): string {
  if (jenis.toLowerCase() === "laptop") {
    return "bg-indigo-100 text-indigo-700";
  }
  return "bg-slate-100 text-slate-700";
}

function perubahanBadge(jenis: RiwayatPerubahanRow["jenisPerubahan"]): string {
  switch (jenis) {
    case "User":
      return "bg-indigo-100 text-indigo-700";
    case "Perusahaan":
      return "bg-emerald-100 text-emerald-700";
    case "Cabang":
      return "bg-amber-100 text-amber-700";
    case "Status":
      return "bg-violet-100 text-violet-700";
  }
}

function SortButton({
  label,
  field,
  sortField,
  sortDir,
  onClick,
}: {
  label: string;
  field: SortField;
  sortField: SortField;
  sortDir: SortDir;
  onClick: (f: SortField) => void;
}) {
  const active = sortField === field;
  return (
    <button
      type="button"
      onClick={() => onClick(field)}
      className="inline-flex items-center gap-1 hover:text-slate-800"
    >
      {label}
      {active ? (
        sortDir === "asc" ? (
          <ArrowUp className="h-3.5 w-3.5 text-indigo-600" />
        ) : (
          <ArrowDown className="h-3.5 w-3.5 text-indigo-600" />
        )
      ) : (
        <ArrowUpDown className="h-3.5 w-3.5 text-slate-300" />
      )}
    </button>
  );
}

export function DevicesDetailSection({
  startDate,
  endDate,
  companyId,
  branchId,
}: {
  startDate: string;
  endDate: string;
  companyId: number | null;
  branchId: number | null;
}) {
  const [detailRows, setDetailRows] = useState<DetailDeviceRow[]>([]);
  const [riwayatRows, setRiwayatRows] = useState<RiwayatPerubahanRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Filter & Paginasi Riwayat Mutasi
  const [jenisPerubahanFilter, setJenisPerubahanFilter] =
    useState<string>("ALL");
  const [searchRiwayat, setSearchRiwayat] = useState("");
  const [pageRiwayat, setPageRiwayat] = useState(1);
  const [pageSizeRiwayat, setPageSizeRiwayat] = useState(10);

  // Filter, Sort & Paginasi Rekap Detail Perangkat
  const [jenisFilter, setJenisFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [hanyaBermutasi, setHanyaBermutasi] = useState(false);
  const [searchDetail, setSearchDetail] = useState("");
  const [sortField, setSortField] = useState<SortField>("nama");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [pageDetail, setPageDetail] = useState(1);
  const [pageSizeDetail, setPageSizeDetail] = useState(10);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    Promise.all([
      getDetailDevices(startDate, endDate, companyId, branchId),
      getRiwayatPerubahan(startDate, endDate, companyId, branchId),
    ])
      .then(([detail, riwayat]) => {
        if (!active) return;
        setDetailRows(detail);
        setRiwayatRows(riwayat);
      })
      .catch((err) => {
        console.error("Gagal memuat mutasi & detail perangkat:", err);
        if (active) {
          setError("Gagal memuat data mutasi & riwayat perubahan perangkat.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [startDate, endDate, companyId, branchId, reloadKey]);

  const triggerReload = () => setReloadKey((k) => k + 1);

  // ==================== DATA & FILTER RIWAYAT MUTASI ====================
  const riwayatPills = useMemo(() => {
    const counts = { User: 0, Perusahaan: 0, Cabang: 0, Status: 0 };
    for (const r of riwayatRows) {
      counts[r.jenisPerubahan] += 1;
    }
    return [
      { key: "ALL", label: "Semua Perubahan", jumlah: riwayatRows.length },
      { key: "User", label: "Perubahan User", jumlah: counts.User },
      {
        key: "Perusahaan",
        label: "Perubahan Perusahaan",
        jumlah: counts.Perusahaan,
      },
      { key: "Cabang", label: "Perubahan Cabang", jumlah: counts.Cabang },
      { key: "Status", label: "Perubahan Status", jumlah: counts.Status },
    ];
  }, [riwayatRows]);

  const riwayatTersaring = useMemo(() => {
    const q = searchRiwayat.trim().toLowerCase();
    return riwayatRows.filter((r) => {
      if (
        jenisPerubahanFilter !== "ALL" &&
        r.jenisPerubahan !== jenisPerubahanFilter
      ) {
        return false;
      }
      if (!q) return true;
      return [r.deviceNama, r.jenisPerubahan, r.dari, r.ke, r.catatan]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [riwayatRows, jenisPerubahanFilter, searchRiwayat]);

  const totalPagesRiwayat = Math.max(
    1,
    Math.ceil(riwayatTersaring.length / pageSizeRiwayat),
  );
  const currentPageRiwayat = Math.min(pageRiwayat, totalPagesRiwayat);
  const paginatedRiwayat = useMemo(() => {
    const start = (currentPageRiwayat - 1) * pageSizeRiwayat;
    return riwayatTersaring.slice(start, start + pageSizeRiwayat);
  }, [riwayatTersaring, currentPageRiwayat, pageSizeRiwayat]);

  // ==================== DATA & FILTER REKAP PERANGKAT ====================
  const daftarJenisPill = useMemo(() => {
    const countMap = new Map<string, number>();
    for (const d of detailRows) {
      countMap.set(d.jenis, (countMap.get(d.jenis) ?? 0) + 1);
    }

    const laptopCount = countMap.get("Laptop") ?? 0;
    const lainnya = Array.from(countMap.entries())
      .filter(([nama]) => nama !== "Laptop")
      .sort((a, b) => b[1] - a[1]);

    return [
      { nama: "ALL", label: "Semua Jenis", jumlah: detailRows.length },
      ...(laptopCount > 0 || detailRows.some((d) => d.jenis === "Laptop")
        ? [{ nama: "Laptop", label: "Laptop", jumlah: laptopCount }]
        : []),
      ...lainnya.map(([nama, jumlah]) => ({ nama, label: nama, jumlah })),
    ];
  }, [detailRows]);

  const daftarStatus = useMemo(() => {
    return Array.from(new Set(detailRows.map((d) => d.status))).sort((a, b) =>
      a.localeCompare(b, "id"),
    );
  }, [detailRows]);

  const detailTersaring = useMemo(() => {
    const q = searchDetail.trim().toLowerCase();
    return detailRows.filter((d) => {
      if (jenisFilter !== "ALL" && d.jenis !== jenisFilter) return false;
      if (statusFilter !== "ALL" && d.status !== statusFilter) return false;
      if (hanyaBermutasi) {
        const totalMutasi =
          d.jumlahPerubahanUser +
          d.jumlahPerubahanPerusahaan +
          d.jumlahPerubahanCabang +
          d.jumlahPerubahanStatus;
        if (totalMutasi === 0) return false;
      }
      if (!q) return true;

      return [d.nama, d.jenis, d.perusahaan, d.cabang, d.pengguna, d.status]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [detailRows, jenisFilter, statusFilter, hanyaBermutasi, searchDetail]);

  const detailTersortir = useMemo(() => {
    return [...detailTersaring].sort((a, b) => {
      let cmp = 0;
      if (sortField === "nama") {
        cmp = a.nama.localeCompare(b.nama, "id");
      } else if (sortField === "jenis") {
        cmp = a.jenis.localeCompare(b.jenis, "id");
      } else if (sortField === "perusahaan") {
        cmp =
          a.perusahaan.localeCompare(b.perusahaan, "id") ||
          a.cabang.localeCompare(b.cabang, "id");
      } else if (sortField === "pengguna") {
        const uA = a.pengguna === "-" ? "" : a.pengguna;
        const uB = b.pengguna === "-" ? "" : b.pengguna;
        if (!uA && uB) return 1;
        if (uA && !uB) return -1;
        cmp =
          uA.localeCompare(uB, "id") ||
          a.perusahaan.localeCompare(b.perusahaan, "id") ||
          a.cabang.localeCompare(b.cabang, "id");
      } else if (sortField === "jumlahPerubahanUser") {
        cmp = a.jumlahPerubahanUser - b.jumlahPerubahanUser;
      } else if (sortField === "jumlahPerubahanPerusahaan") {
        cmp = a.jumlahPerubahanPerusahaan - b.jumlahPerubahanPerusahaan;
      } else if (sortField === "jumlahPerubahanCabang") {
        cmp = a.jumlahPerubahanCabang - b.jumlahPerubahanCabang;
      } else if (sortField === "jumlahPerubahanStatus") {
        cmp = a.jumlahPerubahanStatus - b.jumlahPerubahanStatus;
      } else if (sortField === "status") {
        cmp = a.status.localeCompare(b.status, "id");
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [detailTersaring, sortField, sortDir]);

  const totalPagesDetail = Math.max(
    1,
    Math.ceil(detailTersortir.length / pageSizeDetail),
  );
  const currentPageDetail = Math.min(pageDetail, totalPagesDetail);
  const paginatedDetail = useMemo(() => {
    const start = (currentPageDetail - 1) * pageSizeDetail;
    return detailTersortir.slice(start, start + pageSizeDetail);
  }, [detailTersortir, currentPageDetail, pageSizeDetail]);

  function toggleSort(field: SortField) {
    if (sortField === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir(field.startsWith("jumlahPerubahan") ? "desc" : "asc");
    }
    setPageDetail(1);
  }

  // ==================== EXPORT RIWAYAT MUTASI ====================
  async function exportRiwayatExcel() {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Riwayat Mutasi");

    sheet.columns = [
      { header: "Tanggal", key: "tanggal", width: 15 },
      { header: "Nama Perangkat", key: "deviceNama", width: 26 },
      { header: "Jenis Perubahan", key: "jenisPerubahan", width: 20 },
      { header: "Dari", key: "dari", width: 32 },
      { header: "Menjadi / Ke", key: "ke", width: 32 },
    ];

    sheet.getRow(1).eachCell((cell) => {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: BIRU_HEX },
      };
      cell.font = { color: { argb: "FFFFFFFF" }, bold: true };
    });

    riwayatTersaring.forEach((r) => {
      sheet.addRow({
        tanggal: fmtTanggal(r.tanggal),
        deviceNama: r.deviceNama,
        jenisPerubahan: r.jenisPerubahan,
        dari: r.dari,
        ke: r.ke,
      });
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `laporan-riwayat-mutasi-${startDate}_${endDate}.xlsx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function exportRiwayatPdf() {
    const doc = new jsPDF({ orientation: "landscape" });
    doc.setFontSize(14);
    doc.text("Laporan Riwayat Mutasi & Perubahan Perangkat", 14, 15);
    doc.setFontSize(9);
    doc.text(
      `Periode: ${fmtTanggal(startDate)} - ${fmtTanggal(endDate)} · Total: ${riwayatTersaring.length} perubahan`,
      14,
      21,
    );

    autoTable(doc, {
      startY: 26,
      head: [
        [
          "Tanggal",
          "Nama Perangkat",
          "Jenis Perubahan",
          "Dari",
          "Menjadi / Ke",
        ],
      ],
      body: riwayatTersaring.map((r) => [
        fmtTanggal(r.tanggal),
        r.deviceNama,
        r.jenisPerubahan,
        r.dari,
        r.ke,
      ]),
      headStyles: { fillColor: BIRU_HEADER },
      styles: { fontSize: 8 },
    });

    doc.save(`laporan-riwayat-mutasi-${startDate}_${endDate}.pdf`);
  }

  // ==================== EXPORT REKAP DETAIL PERANGKAT ====================
  async function exportDetailExcel() {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Rekap Mutasi Perangkat");

    sheet.columns = [
      { header: "Nama Perangkat", key: "nama", width: 26 },
      { header: "Jenis", key: "jenis", width: 14 },
      { header: "Perusahaan", key: "perusahaan", width: 32 },
      { header: "Cabang", key: "cabang", width: 18 },
      { header: "Pengguna Saat Ini", key: "pengguna", width: 22 },
      { header: "Tanggal Beli", key: "tglBeli", width: 15 },
      { header: "Mutasi User", key: "mutasiUser", width: 14 },
      { header: "Mutasi Perusahaan", key: "mutasiPerusahaan", width: 18 },
      { header: "Mutasi Cabang", key: "mutasiCabang", width: 15 },
      { header: "Mutasi Status", key: "mutasiStatus", width: 15 },
      { header: "Status", key: "status", width: 14 },
    ];

    sheet.getRow(1).eachCell((cell) => {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: BIRU_HEX },
      };
      cell.font = { color: { argb: "FFFFFFFF" }, bold: true };
    });

    detailTersortir.forEach((d) => {
      sheet.addRow({
        nama: d.nama,
        jenis: d.jenis,
        perusahaan: d.perusahaan,
        cabang: d.cabang,
        pengguna: d.pengguna,
        tglBeli: fmtTanggal(d.tglBeli),
        mutasiUser: d.jumlahPerubahanUser,
        mutasiPerusahaan: d.jumlahPerubahanPerusahaan,
        mutasiCabang: d.jumlahPerubahanCabang,
        mutasiStatus: d.jumlahPerubahanStatus,
        status: d.status,
      });
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `laporan-rekap-mutasi-perangkat-${startDate}_${endDate}.xlsx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function exportDetailPdf() {
    const doc = new jsPDF({ orientation: "landscape" });
    doc.setFontSize(14);
    doc.text("Laporan Rekap Mutasi & Detail Perangkat", 14, 15);
    doc.setFontSize(9);
    doc.text(
      `Periode Mutasi: ${fmtTanggal(startDate)} - ${fmtTanggal(endDate)} · Total: ${detailTersortir.length} unit`,
      14,
      21,
    );

    autoTable(doc, {
      startY: 26,
      head: [
        [
          "Nama",
          "Jenis",
          "Perusahaan",
          "Cabang",
          "Pengguna",
          "Tgl Beli",
          "Mutasi User",
          "Mutasi PT",
          "Mutasi Cabang",
          "Mutasi Status",
          "Status",
        ],
      ],
      body: detailTersortir.map((d) => [
        d.nama,
        d.jenis,
        d.perusahaan,
        d.cabang,
        d.pengguna,
        fmtTanggal(d.tglBeli),
        d.jumlahPerubahanUser,
        d.jumlahPerubahanPerusahaan,
        d.jumlahPerubahanCabang,
        d.jumlahPerubahanStatus,
        d.status,
      ]),
      headStyles: { fillColor: BIRU_HEADER },
      styles: { fontSize: 7.5 },
    });

    doc.save(`laporan-rekap-mutasi-perangkat-${startDate}_${endDate}.pdf`);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white py-14 text-sm text-slate-500 shadow-sm">
        <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
        Memuat data mutasi &amp; riwayat perubahan...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* ==================================================================== */}
      {/* 1. LOG RIWAYAT MUTASI & PERUBAHAN                                    */}
      {/* ==================================================================== */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <History className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-slate-800">
                Riwayat Mutasi &amp; Perubahan Perangkat
              </h2>
              <p className="text-xs text-slate-500">
                Menampilkan {riwayatTersaring.length} aktivitas perpindahan
                user, perusahaan, dan cabang pada periode terpilih.
              </p>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={exportRiwayatExcel}
              disabled={riwayatTersaring.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" /> Export Excel
            </button>
            <button
              type="button"
              onClick={exportRiwayatPdf}
              disabled={riwayatTersaring.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FileText className="h-3.5 w-3.5" /> Export PDF
            </button>
          </div>
        </div>

        {/* Pill Jenis Perubahan */}
        <div className="mb-4 flex flex-wrap gap-2">
          {riwayatPills.map((pill) => {
            const aktif = jenisPerubahanFilter === pill.key;
            return (
              <button
                key={pill.key}
                type="button"
                onClick={() => {
                  setJenisPerubahanFilter(pill.key);
                  setPageRiwayat(1);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  aktif
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                <span>{pill.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                    aktif ? "bg-white/20 text-white" : "bg-white text-slate-600"
                  }`}
                >
                  {pill.jumlah}
                </span>
              </button>
            );
          })}
        </div>

        {/* Pencarian Riwayat */}
        <div className="mb-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchRiwayat}
              onChange={(e) => {
                setSearchRiwayat(e.target.value);
                setPageRiwayat(1);
              }}
              placeholder="Cari nama perangkat, pengguna lama/baru, atau perusahaan/cabang asal & tujuan..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        </div>

        {riwayatTersaring.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-400">
            Tidak ada riwayat mutasi perangkat pada periode dan filter ini.
          </p>
        ) : (
          <>
            <div className="overflow-x-auto rounded-xl border border-slate-100">
              <table className="w-full min-w-[780px] text-sm">
                <thead className="bg-slate-50 text-left text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5">Tanggal</th>
                    <th className="px-3 py-2.5">Perangkat</th>
                    <th className="px-3 py-2.5">Jenis Perubahan</th>
                    <th className="px-3 py-2.5">Dari</th>
                    <th className="px-3 py-2.5">Menjadi / Ke</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedRiwayat.map((r, idx) => (
                    <tr
                      key={`${r.deviceId}-${r.jenisPerubahan}-${idx}`}
                      className="border-t border-slate-100 hover:bg-slate-50/70"
                    >
                      <td className="whitespace-nowrap px-3 py-2.5 text-xs text-slate-600">
                        {fmtTanggal(r.tanggal)}
                      </td>
                      <td className="px-3 py-2.5">
                        <DeviceReportLink
                          deviceId={r.deviceId}
                          nama={r.deviceNama}
                          onSaved={triggerReload}
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={
                            "inline-block rounded-full px-2.5 py-0.5 text-xs font-medium " +
                            perubahanBadge(r.jenisPerubahan)
                          }
                        >
                          {r.jenisPerubahan}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">{r.dari}</td>
                      <td className="px-3 py-2.5 font-medium text-slate-800">
                        <div>{r.ke}</div>
                        {r.catatan && (
                          <p className="mt-0.5 text-[11px] font-normal text-slate-400">
                            {r.catatan}
                          </p>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <TablePagination
              totalItems={riwayatTersaring.length}
              currentPage={currentPageRiwayat}
              pageSize={pageSizeRiwayat}
              onPageChange={setPageRiwayat}
              onPageSizeChange={(size) => {
                setPageSizeRiwayat(size);
                setPageRiwayat(1);
              }}
              unitLabel="aktivitas"
            />
          </>
        )}
      </div>

      {/* ==================================================================== */}
      {/* 2. REKAP MUTASI & DETAIL KESELURUHAN PERANGKAT                       */}
      {/* ==================================================================== */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <ArrowLeftRight className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-slate-800">
                Rekap Mutasi per Perangkat
              </h2>
              <p className="text-xs text-slate-500">
                Menampilkan {detailTersortir.length} dari {detailRows.length}{" "}
                unit perangkat aktif beserta frekuensi mutasi pada periode ini.
              </p>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={exportDetailExcel}
              disabled={detailTersortir.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" /> Export Excel
            </button>
            <button
              type="button"
              onClick={exportDetailPdf}
              disabled={detailTersortir.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FileText className="h-3.5 w-3.5" /> Export PDF
            </button>
          </div>
        </div>

        {/* Pill Jenis Perangkat */}
        <div className="mb-4 flex flex-wrap gap-2">
          {daftarJenisPill.map((pill) => {
            const aktif = jenisFilter === pill.nama;
            return (
              <button
                key={pill.nama}
                type="button"
                onClick={() => {
                  setJenisFilter(pill.nama);
                  setPageDetail(1);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  aktif
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {pill.nama === "Laptop" && <Laptop className="h-3.5 w-3.5" />}
                <span>{pill.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                    aktif ? "bg-white/20 text-white" : "bg-white text-slate-600"
                  }`}
                >
                  {pill.jumlah}
                </span>
              </button>
            );
          })}
        </div>

        {/* Pencarian, Filter Status, & Toggle Hanya Bermutasi */}
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchDetail}
              onChange={(e) => {
                setSearchDetail(e.target.value);
                setPageDetail(1);
              }}
              placeholder="Cari nama perangkat, perusahaan, cabang, atau pengguna..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPageDetail(1);
            }}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="ALL">Semua Status</option>
            {daftarStatus.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100">
            <input
              type="checkbox"
              checked={hanyaBermutasi}
              onChange={(e) => {
                setHanyaBermutasi(e.target.checked);
                setPageDetail(1);
              }}
              className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Hanya yang bermutasi
          </label>
        </div>

        {/* Tabel Rekap Mutasi */}
        {detailTersortir.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-400">
            Tidak ada data perangkat yang sesuai dengan filter.
          </p>
        ) : (
          <>
            <div className="overflow-x-auto rounded-xl border border-slate-100">
              <table className="w-full min-w-[940px] text-sm">
                <thead className="bg-slate-50 text-left text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5">
                      <SortButton
                        label="Perangkat"
                        field="nama"
                        sortField={sortField}
                        sortDir={sortDir}
                        onClick={toggleSort}
                      />
                    </th>
                    <th className="px-3 py-2.5">
                      <SortButton
                        label="Jenis"
                        field="jenis"
                        sortField={sortField}
                        sortDir={sortDir}
                        onClick={toggleSort}
                      />
                    </th>
                    <th className="px-3 py-2.5">
                      <SortButton
                        label="Pengguna / Penempatan"
                        field="pengguna"
                        sortField={sortField}
                        sortDir={sortDir}
                        onClick={toggleSort}
                      />
                    </th>
                    <th className="px-3 py-2.5 text-center">
                      <SortButton
                        label="Mutasi User"
                        field="jumlahPerubahanUser"
                        sortField={sortField}
                        sortDir={sortDir}
                        onClick={toggleSort}
                      />
                    </th>
                    <th className="px-3 py-2.5 text-center">
                      <SortButton
                        label="Mutasi PT"
                        field="jumlahPerubahanPerusahaan"
                        sortField={sortField}
                        sortDir={sortDir}
                        onClick={toggleSort}
                      />
                    </th>
                    <th className="px-3 py-2.5 text-center">
                      <SortButton
                        label="Mutasi Cabang"
                        field="jumlahPerubahanCabang"
                        sortField={sortField}
                        sortDir={sortDir}
                        onClick={toggleSort}
                      />
                    </th>
                    <th className="px-3 py-2.5 text-center">
                      <SortButton
                        label="Mutasi Status"
                        field="jumlahPerubahanStatus"
                        sortField={sortField}
                        sortDir={sortDir}
                        onClick={toggleSort}
                      />
                    </th>
                    <th className="px-3 py-2.5">
                      <SortButton
                        label="Status"
                        field="status"
                        sortField={sortField}
                        sortDir={sortDir}
                        onClick={toggleSort}
                      />
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedDetail.map((d) => (
                    <tr
                      key={d.id}
                      className="border-t border-slate-100 hover:bg-slate-50/70"
                    >
                      <td className="px-3 py-2.5">
                        <DeviceReportLink
                          deviceId={d.id}
                          nama={d.nama}
                          onSaved={triggerReload}
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={
                            "inline-block rounded-full px-2.5 py-0.5 text-xs font-medium " +
                            jenisBadge(d.jenis)
                          }
                        >
                          {d.jenis}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">
                        {d.pengguna !== "-" ? (
                          <p className="font-bold text-slate-800">
                            👤 {d.pengguna}
                          </p>
                        ) : (
                          <p className="text-xs italic text-slate-400">
                            Belum ada pengguna
                          </p>
                        )}
                        <p className="mt-0.5 text-xs text-slate-600">
                          {d.perusahaan}
                        </p>
                        {d.cabang !== "-" && (
                          <p className="text-xs text-slate-400">{d.cabang}</p>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <span
                          className={`inline-flex min-w-[26px] justify-center rounded-full px-2 py-0.5 text-xs font-semibold ${
                            d.jumlahPerubahanUser > 0
                              ? "bg-indigo-100 text-indigo-700"
                              : "bg-slate-100 text-slate-400"
                          }`}
                        >
                          {d.jumlahPerubahanUser}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <span
                          className={`inline-flex min-w-[26px] justify-center rounded-full px-2 py-0.5 text-xs font-semibold ${
                            d.jumlahPerubahanPerusahaan > 0
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-slate-100 text-slate-400"
                          }`}
                        >
                          {d.jumlahPerubahanPerusahaan}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <span
                          className={`inline-flex min-w-[26px] justify-center rounded-full px-2 py-0.5 text-xs font-semibold ${
                            d.jumlahPerubahanCabang > 0
                              ? "bg-amber-100 text-amber-700"
                              : "bg-slate-100 text-slate-400"
                          }`}
                        >
                          {d.jumlahPerubahanCabang}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <span
                          className={`inline-flex min-w-[26px] justify-center rounded-full px-2 py-0.5 text-xs font-semibold ${
                            d.jumlahPerubahanStatus > 0
                              ? "bg-violet-100 text-violet-700"
                              : "bg-slate-100 text-slate-400"
                          }`}
                        >
                          {d.jumlahPerubahanStatus}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={
                            "inline-block rounded-full px-2.5 py-0.5 text-xs font-medium " +
                            statusBadge(d.status)
                          }
                        >
                          {d.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <TablePagination
              totalItems={detailTersortir.length}
              currentPage={currentPageDetail}
              pageSize={pageSizeDetail}
              onPageChange={setPageDetail}
              onPageSizeChange={(size) => {
                setPageSizeDetail(size);
                setPageDetail(1);
              }}
              unitLabel="unit"
            />
          </>
        )}
      </div>
    </div>
  );
}
