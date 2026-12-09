// src/app/(dashboard)/report/usia-device-section.tsx
"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import ExcelJS from "exceljs";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  Clock,
  FileSpreadsheet,
  FileText,
  RotateCcw,
  AlertTriangle,
  Layers,
  Wallet,
  Search,
  X,
} from "lucide-react";
import { hitungUsia, usiaBadgeColor } from "@/lib/format-usia";
import type { DeviceBaruItem } from "./actions";
import { TablePagination } from "./table-pagination";

type AgeCategory = "all" | "lt1" | "1to3" | "3to5" | "gt5" | "unknown";

const BIRU_HEADER: [number, number, number] = [37, 99, 235];
const BIRU_HEX = "FF2563EB";

const AGE_CATEGORY_OPTIONS: {
  value: AgeCategory;
  label: string;
  desc: string;
}[] = [
  { value: "all", label: "Semua Usia", desc: "Seluruh perangkat" },
  { value: "lt1", label: "< 1 Tahun", desc: "Perangkat baru" },
  { value: "1to3", label: "1 – 3 Tahun", desc: "Usia produktif optimal" },
  { value: "3to5", label: "> 3 – 5 Tahun", desc: "Evaluasi peremajaan" },
  { value: "gt5", label: "> 5 Tahun", desc: "Prioritas peremajaan" },
  { value: "unknown", label: "Tanpa Tgl Beli", desc: "Data tgl beli kosong" },
];

function hitungUsiaTahunDesimal(tglBeli: Date | string | null): number | null {
  if (!tglBeli) return null;
  const beli = new Date(tglBeli);
  if (Number.isNaN(beli.getTime())) return null;
  const diffMs = Date.now() - beli.getTime();
  if (diffMs < 0) return 0;
  return diffMs / (1000 * 60 * 60 * 24 * 365.25);
}

function formatRupiah(nominal: number | null): string {
  if (nominal === null || nominal === undefined) return "-";
  return "Rp " + nominal.toLocaleString("id-ID");
}

function formatTanggalID(tgl: Date | string | null): string {
  if (!tgl) return "-";
  const d =
    typeof tgl === "string" && /^\d{4}-\d{2}-\d{2}$/.test(tgl.trim())
      ? new Date(`${tgl.trim()}T00:00:00+07:00`)
      : new Date(tgl);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function statusBadgeClass(status: string): string {
  switch (status) {
    case "Aktif":
      return "bg-emerald-100 text-emerald-700";
    case "Available":
      return "bg-sky-100 text-sky-700";
    case "Perbaikan":
      return "bg-amber-100 text-amber-700";
    case "Rusak":
      return "bg-orange-100 text-orange-700";
    case "Hilang":
      return "bg-red-100 text-red-700";
    case "Dihibahkan":
      return "bg-purple-100 text-purple-700";
    case "Tidak dipakai":
      return "bg-slate-200 text-slate-700";
    default:
      return "bg-slate-100 text-slate-700";
  }
}

export function UsiaDeviceSection({ devices }: { devices: DeviceBaruItem[] }) {
  const [ageCategory, setAgeCategory] = useState<AgeCategory>("all");
  const [minYears, setMinYears] = useState<string>("");
  const [maxYears, setMaxYears] = useState<string>("");
  const [search, setSearch] = useState<string>("");
  const [typeFilter, setTypeFilter] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [sortOrder, setSortOrder] = useState<"oldest" | "newest" | "nama">(
    "oldest",
  );
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const typeOptions = useMemo(() => {
    const set = new Set<string>();
    devices.forEach((d) => {
      if (d.jenis) set.add(d.jenis);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, "id"));
  }, [devices]);

  const statusOptions = useMemo(() => {
    const set = new Set<string>();
    devices.forEach((d) => {
      if (d.status) set.add(d.status);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, "id"));
  }, [devices]);

  const enrichedDevices = useMemo(
    () =>
      devices.map((d) => ({
        ...d,
        usiaTahun: hitungUsiaTahunDesimal(d.tglBeli),
      })),
    [devices],
  );

  const filteredDevices = useMemo(() => {
    const q = search.trim().toLowerCase();
    const minVal = minYears.trim() !== "" ? Number(minYears) : null;
    const maxVal = maxYears.trim() !== "" ? Number(maxYears) : null;

    const list = enrichedDevices.filter((d) => {
      if (ageCategory === "unknown" && d.usiaTahun !== null) return false;
      if (ageCategory !== "all" && ageCategory !== "unknown") {
        if (d.usiaTahun === null) return false;
        if (ageCategory === "lt1" && d.usiaTahun >= 1) return false;
        if (ageCategory === "1to3" && (d.usiaTahun < 1 || d.usiaTahun > 3))
          return false;
        if (ageCategory === "3to5" && (d.usiaTahun <= 3 || d.usiaTahun > 5))
          return false;
        if (ageCategory === "gt5" && d.usiaTahun <= 5) return false;
      }

      if (minVal !== null && !Number.isNaN(minVal)) {
        if (d.usiaTahun === null || d.usiaTahun < minVal) return false;
      }
      if (maxVal !== null && !Number.isNaN(maxVal)) {
        if (d.usiaTahun === null || d.usiaTahun > maxVal) return false;
      }

      if (typeFilter && d.jenis !== typeFilter) return false;
      if (statusFilter && d.status !== statusFilter) return false;

      if (q) {
        const hay = [
          d.nama,
          d.merk,
          d.tipe,
          d.serialNumber,
          d.pengguna,
          d.perusahaan,
          d.cabang,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });

    return [...list].sort((a, b) => {
      if (sortOrder === "nama") {
        return a.nama.localeCompare(b.nama, "id");
      }
      if (a.usiaTahun === null && b.usiaTahun === null) return 0;
      if (a.usiaTahun === null) return 1;
      if (b.usiaTahun === null) return -1;
      return sortOrder === "oldest"
        ? b.usiaTahun - a.usiaTahun
        : a.usiaTahun - b.usiaTahun;
    });
  }, [
    enrichedDevices,
    ageCategory,
    minYears,
    maxYears,
    typeFilter,
    statusFilter,
    search,
    sortOrder,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredDevices.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * pageSize;
  const paginatedDevices = useMemo(
    () => filteredDevices.slice(startIndex, startIndex + pageSize),
    [filteredDevices, startIndex, pageSize],
  );

  const summary = useMemo(() => {
    const denganTgl = filteredDevices.filter((d) => d.usiaTahun !== null);
    const totalUsia = denganTgl.reduce((acc, d) => acc + (d.usiaTahun ?? 0), 0);
    const rataRataUsia =
      denganTgl.length > 0 ? totalUsia / denganTgl.length : 0;
    const diAtas3Tahun = denganTgl.filter((d) => (d.usiaTahun ?? 0) > 3).length;
    const diAtas5Tahun = denganTgl.filter((d) => (d.usiaTahun ?? 0) > 5).length;
    const totalNilaiBeli = filteredDevices.reduce(
      (acc, d) => acc + (d.hargaBeli ?? 0),
      0,
    );

    return {
      total: filteredDevices.length,
      rataRataUsia,
      diAtas3Tahun,
      diAtas5Tahun,
      totalNilaiBeli,
    };
  }, [filteredDevices]);

  function resetParameter() {
    setAgeCategory("all");
    setMinYears("");
    setMaxYears("");
    setSearch("");
    setTypeFilter("");
    setStatusFilter("");
    setSortOrder("oldest");
    setPage(1);
  }

  async function exportExcel() {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Usia Perangkat");

    sheet.columns = [
      { header: "No", key: "no", width: 6 },
      { header: "Nama Perangkat", key: "nama", width: 26 },
      { header: "Jenis", key: "jenis", width: 14 },
      { header: "Merk", key: "merk", width: 14 },
      { header: "Tipe/Model", key: "tipe", width: 18 },
      { header: "No. Seri", key: "serialNumber", width: 18 },
      { header: "Tanggal Beli", key: "tglBeli", width: 15 },
      { header: "Usia", key: "usia", width: 18 },
      { header: "Status", key: "status", width: 14 },
      { header: "Perusahaan", key: "perusahaan", width: 30 },
      { header: "Cabang", key: "cabang", width: 16 },
      { header: "Pengguna", key: "pengguna", width: 20 },
      { header: "Harga Beli", key: "hargaBeli", width: 18 },
    ];

    sheet.getRow(1).eachCell((cell) => {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: BIRU_HEX },
      };
      cell.font = { color: { argb: "FFFFFFFF" }, bold: true };
    });

    filteredDevices.forEach((d, idx) => {
      const tglObj = d.tglBeli ? new Date(d.tglBeli) : null;
      sheet.addRow({
        no: idx + 1,
        nama: d.nama,
        jenis: d.jenis,
        merk: d.merk ?? "-",
        tipe: d.tipe ?? "-",
        serialNumber: d.serialNumber ?? "-",
        tglBeli: formatTanggalID(d.tglBeli),
        usia: hitungUsia(tglObj),
        status: d.status,
        perusahaan: d.perusahaan,
        cabang: d.cabang,
        pengguna: d.pengguna,
        hargaBeli: d.hargaBeli ?? 0,
      });
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const today = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `laporan-usia-perangkat-${today}.xlsx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function exportPdf() {
    const doc = new jsPDF({ orientation: "landscape" });
    const kategoriAktif =
      AGE_CATEGORY_OPTIONS.find((o) => o.value === ageCategory)?.label ??
      "Semua Usia";

    doc.setFontSize(14);
    doc.text("Laporan Usia Perangkat", 14, 15);
    doc.setFontSize(9);
    doc.text(
      `Kelompok Usia: ${kategoriAktif} · Total: ${summary.total} unit · Rata-rata Usia: ${summary.rataRataUsia.toFixed(1)} tahun · Total Nilai: ${formatRupiah(summary.totalNilaiBeli)}`,
      14,
      21,
    );

    autoTable(doc, {
      startY: 26,
      head: [
        [
          "No",
          "Perangkat",
          "Jenis",
          "Merk / Tipe",
          "No. Seri",
          "Perusahaan & Cabang",
          "Pengguna",
          "Tgl Beli",
          "Usia",
          "Status",
          "Harga Beli",
        ],
      ],
      body: filteredDevices.map((d, idx) => {
        const tglObj = d.tglBeli ? new Date(d.tglBeli) : null;
        return [
          idx + 1,
          d.nama,
          d.jenis,
          [d.merk, d.tipe].filter(Boolean).join(" ") || "-",
          d.serialNumber ?? "-",
          [d.perusahaan, d.cabang !== "-" ? d.cabang : null]
            .filter(Boolean)
            .join(" - "),
          d.pengguna,
          formatTanggalID(d.tglBeli),
          hitungUsia(tglObj),
          d.status,
          formatRupiah(d.hargaBeli),
        ];
      }),
      headStyles: { fillColor: BIRU_HEADER },
      styles: { fontSize: 7.5 },
    });

    const today = new Date().toISOString().slice(0, 10);
    doc.save(`laporan-usia-perangkat-${today}.pdf`);
  }

  return (
    <div className="space-y-5">
      {/* Panel Parameter Usia Perangkat */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-indigo-600" />
            <h2 className="text-sm font-semibold text-slate-800">
              Parameter Laporan: Usia Perangkat
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={resetParameter}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
            <button
              type="button"
              onClick={exportExcel}
              disabled={filteredDevices.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" /> Export Excel
            </button>
            <button
              type="button"
              onClick={exportPdf}
              disabled={filteredDevices.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FileText className="h-3.5 w-3.5" /> Export PDF
            </button>
          </div>
        </div>

        {/* Pilihan Kategori Usia */}
        <div className="mb-4">
          <label className="mb-2 block text-xs font-medium text-slate-600">
            Kelompok Usia Perangkat
          </label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {AGE_CATEGORY_OPTIONS.map((opt) => {
              const active = ageCategory === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setAgeCategory(opt.value);
                    setMinYears("");
                    setMaxYears("");
                    setPage(1);
                  }}
                  className={
                    "rounded-xl border p-2.5 text-left transition cursor-pointer " +
                    (active
                      ? "border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-600"
                      : "border-slate-200 bg-slate-50/50 hover:border-indigo-300 hover:bg-white")
                  }
                >
                  <p
                    className={
                      "text-xs font-semibold " +
                      (active ? "text-indigo-700" : "text-slate-800")
                    }
                  >
                    {opt.label}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-tight text-slate-500">
                    {opt.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Filter Rentang Tahun & Filter Pendukung */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Usia Minimal (Tahun)
            </label>
            <input
              type="number"
              min="0"
              step="0.5"
              value={minYears}
              onChange={(e) => {
                setMinYears(e.target.value);
                if (e.target.value !== "") setAgeCategory("all");
                setPage(1);
              }}
              placeholder="mis. 3"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Usia Maksimal (Tahun)
            </label>
            <input
              type="number"
              min="0"
              step="0.5"
              value={maxYears}
              onChange={(e) => {
                setMaxYears(e.target.value);
                if (e.target.value !== "") setAgeCategory("all");
                setPage(1);
              }}
              placeholder="mis. 5"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Jenis Perangkat
            </label>
            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
            >
              <option value="">Semua Jenis</option>
              {typeOptions.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Status
            </label>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
            >
              <option value="">Semua Status</option>
              {statusOptions.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Urutkan
            </label>
            <select
              value={sortOrder}
              onChange={(e) => {
                setSortOrder(e.target.value as "oldest" | "newest" | "nama");
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
            >
              <option value="oldest">Usia Tertua → Termuda</option>
              <option value="newest">Usia Termuda → Tertua</option>
              <option value="nama">Nama Perangkat (A–Z)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Cari Perangkat
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Nama, SN, user..."
                className="w-full rounded-lg border border-slate-300 py-2 pr-7 pl-8 text-xs focus:border-indigo-500 focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setPage(1);
                  }}
                  className="absolute top-1/2 right-2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Ringkasan KPI */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Total Perangkat Terfilter</span>
            <Layers className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-1 text-2xl font-bold text-slate-800">
            {summary.total}{" "}
            <span className="text-xs font-normal text-slate-400">unit</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Rata-rata usia:{" "}
            <span className="font-semibold text-slate-700">
              {summary.rataRataUsia.toFixed(1)} tahun
            </span>
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Usia &gt; 3 Tahun</span>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-1 text-2xl font-bold text-amber-600">
            {summary.diAtas3Tahun}{" "}
            <span className="text-xs font-normal text-slate-400">unit</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Kandidat evaluasi peremajaan
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Usia &gt; 5 Tahun</span>
            <Clock className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-1 text-2xl font-bold text-rose-600">
            {summary.diAtas5Tahun}{" "}
            <span className="text-xs font-normal text-slate-400">unit</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Prioritas tinggi penggantian
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Total Nilai Perolehan</span>
            <Wallet className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-1 text-lg font-bold text-slate-800">
            {formatRupiah(summary.totalNilaiBeli)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Akumulasi harga beli terfilter
          </p>
        </div>
      </div>

      {/* Tabel Hasil Laporan */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-left text-xs font-semibold text-slate-600">
              <tr>
                <th className="w-12 px-4 py-3">No</th>
                <th className="px-4 py-3">Perangkat</th>
                <th className="px-4 py-3">Jenis</th>
                <th className="px-4 py-3">Pengguna / Penempatan</th>
                <th className="px-4 py-3">Tgl Beli</th>
                <th className="px-4 py-3">Usia Device</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Harga Beli</th>
              </tr>
            </thead>
            <tbody>
              {filteredDevices.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-12 text-center text-sm text-slate-400"
                  >
                    Tidak ada perangkat pada parameter usia yang dipilih.
                  </td>
                </tr>
              ) : (
                paginatedDevices.map((d, idx) => {
                  const tglObj = d.tglBeli ? new Date(d.tglBeli) : null;
                  return (
                    <tr
                      key={d.id}
                      className="border-t border-slate-100 hover:bg-slate-50/60"
                    >
                      <td className="px-4 py-3 text-slate-500">
                        {startIndex + idx + 1}
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/devices/${d.id}`}
                          className="font-medium text-slate-800 hover:text-indigo-600 hover:underline"
                        >
                          {d.nama}
                        </Link>
                        <p className="text-xs text-slate-400">
                          {[d.merk, d.tipe].filter(Boolean).join(" · ") || "—"}
                          {d.serialNumber ? ` · SN: ${d.serialNumber}` : ""}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{d.jenis}</td>
                      <td className="px-4 py-3 text-slate-600">
                        {d.pengguna !== "-" ? (
                          <div className="font-bold text-slate-800">
                            👤 {d.pengguna}
                          </div>
                        ) : (
                          <div className="text-xs italic text-slate-400">
                            Belum ada pengguna
                          </div>
                        )}
                        <div className="mt-0.5 text-xs text-slate-600">
                          {d.perusahaan}
                        </div>
                        {d.cabang !== "-" && (
                          <div className="text-xs text-slate-400">
                            {d.cabang}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                        {formatTanggalID(d.tglBeli)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={
                            "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium " +
                            usiaBadgeColor(tglObj)
                          }
                        >
                          <Clock className="h-3 w-3" /> {hitungUsia(tglObj)}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${statusBadgeClass(d.status)}`}
                        >
                          {d.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap text-slate-700">
                        {formatRupiah(d.hargaBeli)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {filteredDevices.length > 10 && (
          <div className="px-4 pb-4">
            <TablePagination
              totalItems={filteredDevices.length}
              currentPage={currentPage}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
              unitLabel="unit"
            />
          </div>
        )}
      </div>
    </div>
  );
}
