// src/app/(dashboard)/report/usia-device-section.tsx
"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Clock,
  Download,
  Printer,
  RotateCcw,
  AlertTriangle,
  Layers,
  Wallet,
  Search,
  X,
} from "lucide-react";
import { hitungUsia, usiaBadgeColor } from "@/lib/format-usia";
import type { DeviceBaruItem } from "./actions";

type AgeCategory = "all" | "lt1" | "1to3" | "3to5" | "gt5" | "unknown";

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

function kategoriUsiaLabel(usiaTahun: number | null): string {
  if (usiaTahun === null) return "Tanpa Tgl Beli";
  if (usiaTahun < 1) return "< 1 Tahun";
  if (usiaTahun <= 3) return "1 – 3 Tahun";
  if (usiaTahun <= 5) return "> 3 – 5 Tahun";
  return "> 5 Tahun";
}

function formatRupiah(nominal: number | null): string {
  if (nominal === null || nominal === undefined) return "-";
  return "Rp " + nominal.toLocaleString("id-ID");
}

function formatTanggalID(tgl: Date | string | null): string {
  if (!tgl) return "-";
  const d = new Date(tgl);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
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
          d.kodeInventaris,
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
  }

  function exportCsv() {
    const headers = [
      "No",
      "Kode Inventaris",
      "Nama Perangkat",
      "Jenis",
      "Merk",
      "Tipe/Model",
      "No. Seri",
      "Tanggal Beli",
      "Usia",
      "Kategori Usia",
      "Status",
      "Perusahaan",
      "Cabang",
      "Pengguna",
      "Harga Beli (Rp)",
    ];

    const rows = filteredDevices.map((d, idx) => {
      const tglObj = d.tglBeli ? new Date(d.tglBeli) : null;
      return [
        idx + 1,
        d.kodeInventaris ?? "-",
        d.nama,
        d.jenis,
        d.merk ?? "-",
        d.tipe ?? "-",
        d.serialNumber ?? "-",
        formatTanggalID(d.tglBeli),
        hitungUsia(tglObj),
        kategoriUsiaLabel(d.usiaTahun),
        d.status,
        d.perusahaan,
        d.cabang,
        d.pengguna,
        d.hargaBeli ?? 0,
      ];
    });

    const escapeCsv = (val: unknown) =>
      `"${String(val ?? "").replace(/"/g, '""')}"`;

    const csvContent =
      "\uFEFF" +
      [headers, ...rows]
        .map((row) => row.map(escapeCsv).join(","))
        .join("\r\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const today = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `laporan-usia-perangkat-${today}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      {/* Panel Parameter Usia Perangkat */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs print:hidden">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-indigo-600" />
            <h2 className="text-sm font-semibold text-slate-800">
              Parameter Laporan: Usia Perangkat
            </h2>
          </div>

          <div className="flex items-center gap-2">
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
              onClick={exportCsv}
              disabled={filteredDevices.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-medium text-white shadow-xs hover:bg-emerald-700 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              disabled={filteredDevices.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white shadow-xs hover:bg-indigo-700 disabled:opacity-50"
            >
              <Printer className="h-3.5 w-3.5" />
              Cetak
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
              onChange={(e) => setTypeFilter(e.target.value)}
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
              onChange={(e) => setStatusFilter(e.target.value)}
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
              onChange={(e) =>
                setSortOrder(e.target.value as "oldest" | "newest" | "nama")
              }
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
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Nama, SN, user..."
                className="w-full rounded-lg border border-slate-300 py-2 pr-7 pl-8 text-xs focus:border-indigo-500 focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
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
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-left text-xs font-semibold text-slate-600">
              <tr>
                <th className="w-12 px-4 py-3">No</th>
                <th className="px-4 py-3">Perangkat</th>
                <th className="px-4 py-3">Jenis</th>
                <th className="px-4 py-3">Penempatan / Pengguna</th>
                <th className="px-4 py-3">Tgl Beli</th>
                <th className="px-4 py-3">Usia Device</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Harga Beli</th>
              </tr>
            </thead>
            <tbody>
              {filteredDevices.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-4 py-12 text-center text-sm text-slate-400"
                  >
                    Tidak ada perangkat pada parameter usia yang dipilih.
                  </td>
                </tr>
              ) : (
                filteredDevices.map((d, idx) => {
                  const tglObj = d.tglBeli ? new Date(d.tglBeli) : null;
                  return (
                    <tr
                      key={d.id}
                      className="border-t border-slate-100 hover:bg-slate-50/60"
                    >
                      <td className="px-4 py-3 text-slate-500">{idx + 1}</td>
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
                        <div>{d.perusahaan}</div>
                        {d.cabang !== "-" && (
                          <div className="text-xs text-slate-400">
                            {d.cabang}
                          </div>
                        )}
                        {d.pengguna !== "-" && (
                          <div className="text-xs font-medium text-slate-600">
                            👤 {d.pengguna}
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
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-600">
                        {kategoriUsiaLabel(d.usiaTahun)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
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
      </div>
    </div>
  );
}
