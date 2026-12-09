// src/app/(dashboard)/report/garansi-device-section.tsx
"use client";

import { useMemo, useState } from "react";
import ExcelJS from "exceljs";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  ShieldCheck,
  ShieldAlert,
  ShieldX,
  ShieldOff,
  ShieldQuestion,
  FileSpreadsheet,
  FileText,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import {
  JENIS_GARANSI_OPTIONS,
  evaluasiGaransi,
  formatTanggalGaransiId,
  type StatusGaransiKode,
} from "@/lib/garansi";
import { BadgeGaransi } from "@/components/badge-garansi";
import type { DeviceBaruItem } from "./actions";
import { DeviceReportLink } from "./device-report-link";
import { TablePagination } from "./table-pagination";

type StatusGaransiFilter = "all" | StatusGaransiKode;
type SortMode = "prioritas" | "berakhir-asc" | "berakhir-desc" | "nama";

const AMBANG_OPTIONS = [30, 60, 90] as const;
const BIRU_HEADER: [number, number, number] = [37, 99, 235];
const BIRU_HEX = "FF2563EB";

const STATUS_GARANSI_CARDS: {
  kode: StatusGaransiKode;
  label: string;
  sub: (ambang: number) => string;
  icon: typeof ShieldCheck;
  activeClass: string;
  iconClass: string;
  countClass: string;
}[] = [
  {
    kode: "aktif",
    label: "Garansi Aktif",
    sub: (a) => `Sisa > ${a} hari`,
    icon: ShieldCheck,
    activeClass: "border-emerald-300 bg-emerald-50/70 ring-1 ring-emerald-200",
    iconClass: "bg-emerald-100 text-emerald-700",
    countClass: "text-emerald-700",
  },
  {
    kode: "segera_habis",
    label: "Segera Habis",
    sub: (a) => `1 s/d ${a} hari lagi`,
    icon: ShieldAlert,
    activeClass: "border-amber-300 bg-amber-50/70 ring-1 ring-amber-200",
    iconClass: "bg-amber-100 text-amber-700",
    countClass: "text-amber-700",
  },
  {
    kode: "expired",
    label: "Expired",
    sub: () => "Masa garansi habis",
    icon: ShieldX,
    activeClass: "border-red-300 bg-red-50/70 ring-1 ring-red-200",
    iconClass: "bg-red-100 text-red-700",
    countClass: "text-red-700",
  },
  {
    kode: "tidak_bergaransi",
    label: "Tidak Bergaransi",
    sub: () => "Ditandai tanpa garansi",
    icon: ShieldOff,
    activeClass: "border-slate-300 bg-slate-100/80 ring-1 ring-slate-200",
    iconClass: "bg-slate-200/80 text-slate-600",
    countClass: "text-slate-700",
  },
  {
    kode: "belum_terdata",
    label: "Belum Terdata",
    sub: () => "Perlu dilengkapi",
    icon: ShieldQuestion,
    activeClass: "border-indigo-300 bg-indigo-50/60 ring-1 ring-indigo-200",
    iconClass: "bg-slate-100 text-slate-500",
    countClass: "text-slate-600",
  },
];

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

function formatRupiah(nominal: number | null): string {
  if (nominal === null || nominal === undefined) return "-";
  return "Rp " + nominal.toLocaleString("id-ID");
}

function prioritasScore(kode: StatusGaransiKode): number {
  switch (kode) {
    case "segera_habis":
      return 0;
    case "expired":
      return 1;
    case "aktif":
      return 2;
    case "belum_terdata":
      return 3;
    case "tidak_bergaransi":
      return 4;
  }
}

export function GaransiDeviceSection({
  devices,
  labelLokasi,
  onDeviceUpdated,
}: {
  devices: DeviceBaruItem[];
  labelLokasi: string;
  onDeviceUpdated?: () => void;
}) {
  const [ambangHari, setAmbangHari] =
    useState<(typeof AMBANG_OPTIONS)[number]>(90);
  const [statusGaransiFilter, setStatusGaransiFilter] =
    useState<StatusGaransiFilter>("all");
  const [jenisDeviceFilter, setJenisDeviceFilter] = useState<string>("");
  const [jenisGaransiFilter, setJenisGaransiFilter] = useState<string>("");
  const [search, setSearch] = useState<string>("");
  const [sortMode, setSortMode] = useState<SortMode>("prioritas");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const enriched = useMemo(
    () =>
      devices.map((d) => ({
        ...d,
        garansi: evaluasiGaransi(d, { ambangHari }),
      })),
    [devices, ambangHari],
  );

  const counts = useMemo(() => {
    const map: Record<StatusGaransiKode, number> = {
      aktif: 0,
      segera_habis: 0,
      expired: 0,
      tidak_bergaransi: 0,
      belum_terdata: 0,
    };
    let nilaiTerGaransi = 0;
    for (const item of enriched) {
      map[item.garansi.kode] += 1;
      if (
        item.garansi.kode === "aktif" ||
        item.garansi.kode === "segera_habis"
      ) {
        nilaiTerGaransi += item.hargaBeli ?? 0;
      }
    }
    const sudahTerdata = enriched.length - map.belum_terdata;
    const persenTerdata =
      enriched.length > 0
        ? Math.round((sudahTerdata / enriched.length) * 100)
        : 0;
    return {
      ...map,
      total: enriched.length,
      sudahTerdata,
      persenTerdata,
      nilaiTerGaransi,
    };
  }, [enriched]);

  const jenisDeviceOptions = useMemo(() => {
    const set = new Set<string>();
    devices.forEach((d) => {
      if (d.jenis) set.add(d.jenis);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, "id"));
  }, [devices]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = enriched.filter((item) => {
      if (
        statusGaransiFilter !== "all" &&
        item.garansi.kode !== statusGaransiFilter
      ) {
        return false;
      }
      if (jenisDeviceFilter && item.jenis !== jenisDeviceFilter) return false;
      if (jenisGaransiFilter) {
        const jg =
          item.jenisGaransi ??
          (item.durasiGaransiBulan === 0 ? "Tanpa Garansi" : "");
        if (jg !== jenisGaransiFilter) return false;
      }
      if (q) {
        const hay = [
          item.nama,
          item.kodeInventaris,
          item.merk,
          item.tipe,
          item.serialNumber,
          item.jenis,
          item.perusahaan,
          item.cabang,
          item.pengguna,
          item.jenisGaransi,
          item.vendorGaransi,
          item.garansi.label,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortMode === "nama") return a.nama.localeCompare(b.nama, "id");
      if (sortMode === "berakhir-asc") {
        const ka = a.garansi.tglBerakhirAcuan ?? "9999-12-31";
        const kb = b.garansi.tglBerakhirAcuan ?? "9999-12-31";
        if (ka !== kb) return ka.localeCompare(kb);
        return a.nama.localeCompare(b.nama, "id");
      }
      if (sortMode === "berakhir-desc") {
        const ka = a.garansi.tglBerakhirAcuan ?? "0000-01-01";
        const kb = b.garansi.tglBerakhirAcuan ?? "0000-01-01";
        if (ka !== kb) return kb.localeCompare(ka);
        return a.nama.localeCompare(b.nama, "id");
      }

      // Default: prioritas (Segera Habis -> Expired baru -> Aktif terdekat -> Belum Terdata -> Tanpa Garansi)
      const pDiff =
        prioritasScore(a.garansi.kode) - prioritasScore(b.garansi.kode);
      if (pDiff !== 0) return pDiff;
      if (
        a.garansi.kode === "segera_habis" ||
        a.garansi.kode === "aktif"
      ) {
        return (
          (a.garansi.sisaHari ?? Number.MAX_SAFE_INTEGER) -
          (b.garansi.sisaHari ?? Number.MAX_SAFE_INTEGER)
        );
      }
      if (a.garansi.kode === "expired") {
        return (
          (b.garansi.sisaHari ?? Number.MIN_SAFE_INTEGER) -
          (a.garansi.sisaHari ?? Number.MIN_SAFE_INTEGER)
        );
      }
      return a.nama.localeCompare(b.nama, "id");
    });

    return list;
  }, [
    enriched,
    statusGaransiFilter,
    jenisDeviceFilter,
    jenisGaransiFilter,
    search,
    sortMode,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );

  const hasActiveFilter =
    statusGaransiFilter !== "all" ||
    jenisDeviceFilter !== "" ||
    jenisGaransiFilter !== "" ||
    search.trim() !== "";

  function resetFilter() {
    setStatusGaransiFilter("all");
    setJenisDeviceFilter("");
    setJenisGaransiFilter("");
    setSearch("");
    setSortMode("prioritas");
    setPage(1);
  }

  async function exportExcel() {
    if (filtered.length === 0) return;

    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Laporan Garansi");

    ws.columns = [
      { header: "No", width: 6 },
      { header: "Kode Inventaris", width: 18 },
      { header: "Nama Perangkat", width: 24 },
      { header: "Jenis", width: 15 },
      { header: "Merk / Tipe", width: 22 },
      { header: "No. Seri", width: 18 },
      { header: "Perusahaan", width: 26 },
      { header: "Cabang", width: 16 },
      { header: "Pengguna", width: 20 },
      { header: "Tgl Beli", width: 14 },
      { header: "Tgl Akhir Garansi", width: 16 },
      { header: "Status Garansi", width: 26 },
      { header: "Jenis Garansi", width: 18 },
      { header: "Vendor / Service Center", width: 22 },
      { header: "Harga Beli", width: 16 },
    ];

    const headerRow = ws.getRow(1);
    headerRow.eachCell((cell) => {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: BIRU_HEX },
      };
      cell.font = { color: { argb: "FFFFFFFF" }, bold: true, size: 10 };
      cell.alignment = { vertical: "middle", horizontal: "left" };
    });
    headerRow.height = 22;

    filtered.forEach((d, idx) => {
      const jenisGaransiTeks =
        d.jenisGaransi ??
        (d.durasiGaransiBulan === 0 ? "Tanpa Garansi" : "-");
      const row = ws.addRow([
        idx + 1,
        d.kodeInventaris ?? "-",
        d.nama,
        d.jenis,
        [d.merk, d.tipe].filter(Boolean).join(" ") || "-",
        d.serialNumber ?? "-",
        d.perusahaan,
        d.cabang,
        d.pengguna,
        formatTanggalID(d.tglBeli),
        formatTanggalGaransiId(d.garansi.tglBerakhirAcuan),
        d.garansi.label,
        jenisGaransiTeks,
        d.vendorGaransi ?? "-",
        d.hargaBeli ?? "",
      ]);
      row.getCell(2).numFmt = "@";
      row.getCell(6).numFmt = "@";
      row.font = { size: 10, color: { argb: "FF1E293B" } };
    });

    ws.views = [{ state: "frozen", ySplit: 1 }];

    const buffer = await wb.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
    }).format(new Date());
    a.href = url;
    a.download = `laporan-garansi-perangkat-${today}.xlsx`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function exportPdf() {
    if (filtered.length === 0) return;

    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const todayId = new Date().toLocaleDateString("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "2-digit",
      month: "long",
      year: "numeric",
    });

    doc.setFontSize(14);
    doc.setTextColor(15, 23, 42);
    doc.text("Laporan Status Garansi Perangkat Aktif", 14, 14);

    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Lokasi: ${labelLokasi}  ·  Ambang Segera Habis: ${ambangHari} hari  ·  Dicetak: ${todayId}`,
      14,
      20,
    );
    doc.text(
      `Ringkasan: Aktif ${counts.aktif} | Segera Habis ${counts.segera_habis} | Expired ${counts.expired} | Tidak Bergaransi ${counts.tidak_bergaransi} | Belum Terdata ${counts.belum_terdata} (Ditampilkan: ${filtered.length} unit)`,
      14,
      25,
    );

    autoTable(doc, {
      startY: 30,
      head: [
        [
          "No",
          "Perangkat",
          "Jenis",
          "Pengguna / Penempatan",
          "Tgl Beli",
          "Tgl Akhir Garansi",
          "Status Garansi",
          "Jenis & Vendor",
        ],
      ],
      body: filtered.map((d, idx) => [
        String(idx + 1),
        `${d.nama}${d.kodeInventaris ? `\n${d.kodeInventaris}` : ""}`,
        d.jenis,
        `${d.pengguna}\n${d.perusahaan}${d.cabang !== "-" ? ` (${d.cabang})` : ""}`,
        formatTanggalID(d.tglBeli),
        formatTanggalGaransiId(d.garansi.tglBerakhirAcuan),
        d.garansi.label,
        [
          d.jenisGaransi ??
            (d.durasiGaransiBulan === 0 ? "Tanpa Garansi" : null),
          d.vendorGaransi,
        ]
          .filter(Boolean)
          .join(" · ") || "-",
      ]),
      styles: { fontSize: 8, cellPadding: 2.2 },
      headStyles: { fillColor: BIRU_HEADER, textColor: 255, fontStyle: "bold" },
      alternateRowStyles: { fillColor: [248, 250, 252] },
    });

    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
    }).format(new Date());
    doc.save(`laporan-garansi-perangkat-${today}.pdf`);
  }

  return (
    <div className="space-y-5">
      {/* Header + Ambang Batas + Tombol Export */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-800">
              <ShieldCheck className="h-5 w-5 text-emerald-600" />
              Laporan Status Garansi Perangkat Aktif
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Cakupan pendataan:{" "}
              <span className="font-semibold text-slate-700">
                {counts.sudahTerdata} / {counts.total} unit (
                {counts.persenTerdata}%)
              </span>{" "}
              · Estimasi nilai aset masih bergaransi:{" "}
              <span className="font-semibold text-emerald-700">
                {formatRupiah(counts.nilaiTerGaransi)}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              {AMBANG_OPTIONS.map((hari) => (
                <button
                  key={hari}
                  type="button"
                  onClick={() => {
                    setAmbangHari(hari);
                    setPage(1);
                  }}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
                    ambangHari === hari
                      ? "bg-white text-indigo-600 shadow-2xs"
                      : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  ≤ {hari} hari
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={exportExcel}
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
            </button>
            <button
              type="button"
              onClick={exportPdf}
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5" /> PDF
            </button>
          </div>
        </div>

        {/* 5 Kartu KPI Klik-Aktif */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {STATUS_GARANSI_CARDS.map((card) => {
            const Icon = card.icon;
            const value = counts[card.kode];
            const isSelected = statusGaransiFilter === card.kode;

            return (
              <button
                key={card.kode}
                type="button"
                onClick={() => {
                  setStatusGaransiFilter((prev) =>
                    prev === card.kode ? "all" : card.kode,
                  );
                  setPage(1);
                }}
                className={`flex items-center gap-3 rounded-xl border p-3 text-left transition cursor-pointer ${
                  isSelected
                    ? card.activeClass
                    : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70"
                }`}
              >
                <span
                  className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${card.iconClass}`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p
                    className={`text-xl font-bold tabular-nums leading-tight ${card.countClass}`}
                  >
                    {value}
                  </p>
                  <p className="truncate text-xs font-medium text-slate-700">
                    {card.label}
                  </p>
                  <p className="truncate text-[11px] text-slate-400">
                    {card.sub(ambangHari)}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Filter + Tabel */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama perangkat, serial, vendor, pengguna, atau lokasi..."
              className="w-full rounded-lg border border-slate-300 py-2 pr-8 pl-9 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setPage(1);
                }}
                aria-label="Hapus pencarian"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <select
            value={jenisDeviceFilter}
            onChange={(e) => {
              setJenisDeviceFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
          >
            <option value="">Semua Jenis Device</option>
            {jenisDeviceOptions.map((j) => (
              <option key={j} value={j}>
                {j}
              </option>
            ))}
          </select>

          <select
            value={jenisGaransiFilter}
            onChange={(e) => {
              setJenisGaransiFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
          >
            <option value="">Semua Jenis Garansi</option>
            {JENIS_GARANSI_OPTIONS.map((jg) => (
              <option key={jg} value={jg}>
                {jg}
              </option>
            ))}
          </select>

          <select
            value={sortMode}
            onChange={(e) => {
              setSortMode(e.target.value as SortMode);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
          >
            <option value="prioritas">Urut: Prioritas Garansi</option>
            <option value="berakhir-asc">Urut: Berakhir Terdekat</option>
            <option value="berakhir-desc">Urut: Berakhir Terjauh</option>
            <option value="nama">Urut: Nama A–Z</option>
          </select>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilter}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </button>
          )}
        </div>

        {filtered.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-400">
            Tidak ada perangkat yang sesuai dengan filter garansi.
          </p>
        ) : (
          <>
            <div className="overflow-x-auto rounded-xl border border-slate-100">
              <table className="w-full min-w-[960px] text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="w-12 px-3 py-2.5">No</th>
                    <th className="px-3 py-2.5">Perangkat</th>
                    <th className="px-3 py-2.5">Jenis</th>
                    <th className="px-3 py-2.5">Pengguna / Penempatan</th>
                    <th className="px-3 py-2.5">Tgl Beli</th>
                    <th className="px-3 py-2.5">Tgl Akhir Garansi</th>
                    <th className="px-3 py-2.5">Status Garansi</th>
                    <th className="px-3 py-2.5">Jenis &amp; Vendor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginated.map((d, idx) => {
                    const jenisGaransiTeks =
                      d.jenisGaransi ??
                      (d.durasiGaransiBulan === 0 ? "Tanpa Garansi" : null);

                    return (
                      <tr key={d.id} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2.5 text-xs text-slate-400">
                          {(safePage - 1) * pageSize + idx + 1}
                        </td>
                        <td className="px-3 py-2.5">
                          <DeviceReportLink
                            deviceId={d.id}
                            nama={d.nama}
                            kodeInventaris={d.kodeInventaris}
                            onSaved={onDeviceUpdated}
                          />
                          <p className="text-xs text-slate-400">
                            {[d.merk, d.tipe, d.serialNumber ? `SN: ${d.serialNumber}` : null]
                              .filter(Boolean)
                              .join(" · ") || "—"}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">
                          {d.jenis}
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">
                          {d.pengguna !== "-" ? (
                            <p className="text-xs font-bold text-slate-800">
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
                        <td className="whitespace-nowrap px-3 py-2.5 text-xs text-slate-500">
                          {formatTanggalID(d.tglBeli)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-xs font-medium text-slate-700">
                          {formatTanggalGaransiId(d.garansi.tglBerakhirAcuan)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <BadgeGaransi
                            device={d}
                            ambangHari={ambangHari}
                            compact
                          />
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-600">
                          <p className="font-medium text-slate-700">
                            {jenisGaransiTeks ?? "-"}
                          </p>
                          {d.vendorGaransi && (
                            <p className="text-slate-400">{d.vendorGaransi}</p>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="mt-4">
              <TablePagination
                currentPage={safePage}
                totalItems={filtered.length}
                pageSize={pageSize}
                onPageChange={setPage}
                onPageSizeChange={(size) => {
                  setPageSize(size);
                  setPage(1);
                }}
                unitLabel="perangkat"
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
