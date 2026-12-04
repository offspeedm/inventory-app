// src/app/(dashboard)/report/tiket-detail-section.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import ExcelJS from "exceljs";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Search,
  Wrench,
  X,
} from "lucide-react";
import { urgencyColor, statusColor } from "@/config/ticket-fields";
import type { TiketLaporanItem } from "./actions";
import { DeviceReportLink } from "./device-report-link";
import { TablePagination } from "./table-pagination";

type SortField =
  | "tglLapor"
  | "noTiket"
  | "judul"
  | "kategori"
  | "perusahaan"
  | "prioritas"
  | "status";
type SortDir = "asc" | "desc";

const ROSE_HEADER: [number, number, number] = [225, 29, 72];
const ROSE_HEX = "FFE11D48";

function fmtTanggal(value: Date | string | null): string {
  if (!value) return "-";
  return new Date(value).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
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
      className="inline-flex items-center gap-1 hover:text-slate-800 cursor-pointer"
    >
      {label}
      {active ? (
        sortDir === "asc" ? (
          <ArrowUp className="h-3.5 w-3.5 text-rose-600" />
        ) : (
          <ArrowDown className="h-3.5 w-3.5 text-rose-600" />
        )
      ) : (
        <ArrowUpDown className="h-3.5 w-3.5 text-slate-300" />
      )}
    </button>
  );
}

function TiketLink({
  id,
  noTiket,
  judul,
}: {
  id: number;
  noTiket: string | null;
  judul: string;
}) {
  return (
    <div className="min-w-0">
      <a
        href={`/troubleshooting/${id}`}
        target="_blank"
        rel="noopener noreferrer"
        title="Buka detail tiket di tab baru"
        className="group inline-flex items-start gap-1.5 text-left font-medium text-slate-800 hover:text-rose-600"
      >
        <span className="line-clamp-2 group-hover:underline">{judul}</span>
        <ExternalLink className="mt-0.5 h-3 w-3 shrink-0 text-slate-400 transition group-hover:text-rose-600" />
      </a>
      {noTiket && (
        <p className="mt-0.5 font-mono text-[11px] text-slate-400">{noTiket}</p>
      )}
    </div>
  );
}

// ============================================================================
// 1. SUB-MENU: DAFTAR TIKET TROUBLESHOOTING
// ============================================================================
export function TiketDaftarTabSection({
  tickets,
  startDate,
  endDate,
  initialKategori = "ALL",
  initialStatus = "ALL",
  initialUrgency = "ALL",
  onDeviceUpdated,
}: {
  tickets: TiketLaporanItem[];
  startDate: string;
  endDate: string;
  initialKategori?: string;
  initialStatus?: string;
  initialUrgency?: string;
  onDeviceUpdated?: () => void;
}) {
  const [kategoriFilter, setKategoriFilter] = useState<string>(initialKategori);
  const [statusFilter, setStatusFilter] = useState<string>(initialStatus);
  const [urgencyFilter, setUrgencyFilter] = useState<string>(initialUrgency);
  const [search, setSearch] = useState("");
  const [sortField, setSortField] = useState<SortField>("tglLapor");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    setKategoriFilter(initialKategori);
    setPage(1);
  }, [initialKategori]);

  useEffect(() => {
    setStatusFilter(initialStatus);
    setPage(1);
  }, [initialStatus]);

  useEffect(() => {
    setUrgencyFilter(initialUrgency);
    setPage(1);
  }, [initialUrgency]);

  const daftarKategoriPill = useMemo(() => {
    const countMap = new Map<string, number>();
    for (const t of tickets) {
      countMap.set(t.kategori, (countMap.get(t.kategori) ?? 0) + 1);
    }

    const sorted = Array.from(countMap.entries()).sort((a, b) => b[1] - a[1]);

    return [
      { nama: "ALL", label: "Semua Kategori", jumlah: tickets.length },
      ...sorted.map(([nama, jumlah]) => ({ nama, label: nama, jumlah })),
    ];
  }, [tickets]);

  const daftarStatus = useMemo(() => {
    return Array.from(new Set(tickets.map((t) => t.status))).sort((a, b) =>
      a.localeCompare(b, "id"),
    );
  }, [tickets]);

  const daftarUrgency = useMemo(() => {
    return Array.from(new Set(tickets.map((t) => t.prioritas))).sort((a, b) =>
      a.localeCompare(b, "id"),
    );
  }, [tickets]);

  const hasilFilter = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((t) => {
      if (kategoriFilter !== "ALL" && t.kategori !== kategoriFilter) {
        return false;
      }
      if (statusFilter === "AKTIF_ONLY" && t.status === "Selesai") {
        return false;
      }
      if (
        statusFilter !== "ALL" &&
        statusFilter !== "AKTIF_ONLY" &&
        t.status !== statusFilter
      ) {
        return false;
      }
      if (urgencyFilter !== "ALL" && t.prioritas !== urgencyFilter) {
        return false;
      }
      if (!q) return true;

      const haystack = [
        t.noTiket ?? "",
        t.judul,
        t.kategori,
        t.prioritas,
        t.status,
        t.perusahaan,
        t.cabang,
        t.deviceNama ?? "",
        t.deviceKode ?? "",
        t.userTerkendala,
        t.teknisi,
      ]
        .join(" ")
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [tickets, kategoriFilter, statusFilter, urgencyFilter, search]);

  const hasilTersortir = useMemo(() => {
    return [...hasilFilter].sort((a, b) => {
      let cmp = 0;
      if (sortField === "tglLapor") {
        cmp = new Date(a.tglLapor).getTime() - new Date(b.tglLapor).getTime();
      } else if (sortField === "noTiket") {
        cmp = (a.noTiket ?? "").localeCompare(b.noTiket ?? "", "id");
      } else if (sortField === "judul") {
        cmp = a.judul.localeCompare(b.judul, "id");
      } else if (sortField === "kategori") {
        cmp = a.kategori.localeCompare(b.kategori, "id");
      } else if (sortField === "perusahaan") {
        cmp =
          a.perusahaan.localeCompare(b.perusahaan, "id") ||
          a.cabang.localeCompare(b.cabang, "id");
      } else if (sortField === "prioritas") {
        cmp = a.prioritas.localeCompare(b.prioritas, "id");
      } else if (sortField === "status") {
        cmp = a.status.localeCompare(b.status, "id");
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [hasilFilter, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(hasilTersortir.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginatedTickets = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return hasilTersortir.slice(start, start + pageSize);
  }, [hasilTersortir, currentPage, pageSize]);

  const ringkasanTersaring = useMemo(() => {
    const selesai = hasilTersortir.filter((t) => t.status === "Selesai").length;
    const aktif = hasilTersortir.length - selesai;
    return { selesai, aktif };
  }, [hasilTersortir]);

  function toggleSort(field: SortField) {
    if (sortField === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir(field === "tglLapor" ? "desc" : "asc");
    }
    setPage(1);
  }

  async function exportExcel() {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Laporan Troubleshooting");

    sheet.columns = [
      { header: "No. Tiket", key: "noTiket", width: 18 },
      { header: "Tanggal Lapor", key: "tglLapor", width: 15 },
      { header: "Judul Kendala", key: "judul", width: 34 },
      { header: "Kategori", key: "kategori", width: 18 },
      { header: "Perangkat", key: "perangkat", width: 24 },
      { header: "Perusahaan", key: "perusahaan", width: 30 },
      { header: "Cabang", key: "cabang", width: 16 },
      { header: "User Terkendala", key: "userTerkendala", width: 22 },
      { header: "Teknisi", key: "teknisi", width: 20 },
      { header: "Urgency", key: "prioritas", width: 20 },
      { header: "Status", key: "status", width: 14 },
    ];

    sheet.getRow(1).eachCell((cell) => {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: ROSE_HEX },
      };
      cell.font = { color: { argb: "FFFFFFFF" }, bold: true };
    });

    hasilTersortir.forEach((t) => {
      sheet.addRow({
        noTiket: t.noTiket ?? "-",
        tglLapor: fmtTanggal(t.tglLapor),
        judul: t.judul,
        kategori: t.kategori,
        perangkat: t.deviceNama ?? "-",
        perusahaan: t.perusahaan,
        cabang: t.cabang,
        userTerkendala: t.userTerkendala,
        teknisi: t.teknisi,
        prioritas: t.prioritas,
        status: t.status,
      });
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `laporan-troubleshooting-${startDate}_${endDate}.xlsx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function exportPdf() {
    const doc = new jsPDF({ orientation: "landscape" });
    doc.setFontSize(14);
    doc.text("Laporan Daftar Tiket Troubleshooting", 14, 15);
    doc.setFontSize(9);
    doc.text(
      `Periode: ${fmtTanggal(startDate)} - ${fmtTanggal(endDate)} · Total: ${hasilTersortir.length} tiket (Aktif: ${ringkasanTersaring.aktif}, Selesai: ${ringkasanTersaring.selesai})`,
      14,
      21,
    );

    autoTable(doc, {
      startY: 26,
      head: [
        [
          "No. Tiket",
          "Tgl Lapor",
          "Judul Kendala",
          "Kategori",
          "Perangkat",
          "Perusahaan & Cabang",
          "User Terkendala",
          "Teknisi",
          "Urgency",
          "Status",
        ],
      ],
      body: hasilTersortir.map((t) => [
        t.noTiket ?? "-",
        fmtTanggal(t.tglLapor),
        t.judul,
        t.kategori,
        t.deviceNama ?? "-",
        [t.perusahaan, t.cabang !== "-" ? t.cabang : null]
          .filter(Boolean)
          .join(" - "),
        t.userTerkendala,
        t.teknisi,
        t.prioritas,
        t.status,
      ]),
      headStyles: { fillColor: ROSE_HEADER },
      styles: { fontSize: 7.5 },
    });

    doc.save(`laporan-troubleshooting-${startDate}_${endDate}.pdf`);
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      {/* Header & Tombol Export */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
            <Wrench className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-slate-800">
              {kategoriFilter === "ALL"
                ? "Daftar Tiket Troubleshooting"
                : `Daftar Tiket — ${kategoriFilter}`}
            </h2>
            <p className="text-xs text-slate-500">
              Menampilkan {hasilTersortir.length} tiket · Aktif:{" "}
              <span className="font-semibold text-amber-600">
                {ringkasanTersaring.aktif}
              </span>{" "}
              · Selesai:{" "}
              <span className="font-semibold text-emerald-600">
                {ringkasanTersaring.selesai}
              </span>
            </p>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={exportExcel}
            disabled={hasilTersortir.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" /> Export Excel
          </button>
          <button
            type="button"
            onClick={exportPdf}
            disabled={hasilTersortir.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FileText className="h-3.5 w-3.5" /> Export PDF
          </button>
        </div>
      </div>

      {/* Filter Cepat Kategori (Pill) */}
      <div className="mb-4 flex flex-wrap gap-2">
        {daftarKategoriPill.map((pill) => {
          const aktif = kategoriFilter === pill.nama;
          return (
            <button
              key={pill.nama}
              type="button"
              onClick={() => {
                setKategoriFilter(pill.nama);
                setPage(1);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                aktif
                  ? "bg-rose-600 text-white shadow-sm"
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

      {/* Pencarian, Filter Status & Urgency */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari no. tiket, judul kendala, perangkat, user, atau teknisi..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
          />
        </div>

        <select
          value={urgencyFilter}
          onChange={(e) => {
            setUrgencyFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
        >
          <option value="ALL">Semua Urgency</option>
          {daftarUrgency.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
        >
          <option value="ALL">Semua Status</option>
          <option value="AKTIF_ONLY">Semua Tiket Aktif</option>
          {daftarStatus.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {/* Tabel Data */}
      {hasilTersortir.length === 0 ? (
        <p className="py-10 text-center text-sm text-slate-400">
          Tidak ada tiket troubleshooting yang sesuai dengan filter pada periode
          ini.
        </p>
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-slate-100">
            <table className="w-full min-w-[1040px] text-sm">
              <thead className="bg-slate-50 text-left text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">
                    <SortButton
                      label="Tgl Lapor"
                      field="tglLapor"
                      sortField={sortField}
                      sortDir={sortDir}
                      onClick={toggleSort}
                    />
                  </th>
                  <th className="w-[260px] px-3 py-2.5">
                    <SortButton
                      label="Tiket & Judul Kendala"
                      field="judul"
                      sortField={sortField}
                      sortDir={sortDir}
                      onClick={toggleSort}
                    />
                  </th>
                  <th className="px-3 py-2.5">
                    <SortButton
                      label="Kategori"
                      field="kategori"
                      sortField={sortField}
                      sortDir={sortDir}
                      onClick={toggleSort}
                    />
                  </th>
                  <th className="px-3 py-2.5">Perangkat</th>
                  <th className="px-3 py-2.5">
                    <SortButton
                      label="Perusahaan & Cabang"
                      field="perusahaan"
                      sortField={sortField}
                      sortDir={sortDir}
                      onClick={toggleSort}
                    />
                  </th>
                  <th className="px-3 py-2.5">User &amp; Teknisi</th>
                  <th className="px-3 py-2.5">
                    <SortButton
                      label="Urgency"
                      field="prioritas"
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
                {paginatedTickets.map((t) => (
                  <tr
                    key={t.id}
                    className="border-t border-slate-100 hover:bg-slate-50/70"
                  >
                    <td className="px-3 py-2.5 whitespace-nowrap text-xs text-slate-600">
                      {fmtTanggal(t.tglLapor)}
                    </td>
                    <td className="px-3 py-2.5">
                      <TiketLink
                        id={t.id}
                        noTiket={t.noTiket}
                        judul={t.judul}
                      />
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                        {t.kategori}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-600">
                      {t.deviceId && t.deviceNama ? (
                        <DeviceReportLink
                          deviceId={t.deviceId}
                          nama={t.deviceNama}
                          kodeInventaris={t.deviceKode}
                          onSaved={onDeviceUpdated}
                        />
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">
                      <p className="font-medium text-slate-700">
                        {t.perusahaan}
                      </p>
                      {t.cabang !== "-" && (
                        <p className="text-xs text-slate-400">{t.cabang}</p>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-600">
                      <p className="font-medium text-slate-700">
                        {t.userTerkendala}
                      </p>
                      {t.teknisi !== "-" && (
                        <p className="text-slate-400">Teknisi: {t.teknisi}</p>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={
                          "inline-block rounded-full px-2.5 py-0.5 text-xs font-medium " +
                          urgencyColor(t.prioritas)
                        }
                      >
                        {t.prioritas}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={
                          "inline-block rounded-full px-2.5 py-0.5 text-xs font-medium " +
                          statusColor(t.status)
                        }
                      >
                        {t.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <TablePagination
            totalItems={hasilTersortir.length}
            currentPage={currentPage}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
            accent="rose"
            unitLabel="tiket"
          />
        </>
      )}
    </div>
  );
}

// ============================================================================
// 2. POP-UP MODAL: DETAIL TIKET DARI KLIK GRAFIK / KPI
// ============================================================================
export function TiketDetailModal({
  title,
  subtitle,
  items,
  hideKategoriFilter = false,
  onClose,
  onBukaSubMenu,
  onDeviceUpdated,
}: {
  title: string;
  subtitle?: string;
  items: TiketLaporanItem[];
  hideKategoriFilter?: boolean;
  onClose: () => void;
  onBukaSubMenu?: (kategoriTerpilih: string) => void;
  onDeviceUpdated?: () => void;
}) {
  const [kategoriFilter, setKategoriFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const kategoriPills = useMemo(() => {
    if (hideKategoriFilter) return [];
    const map = new Map<string, number>();
    for (const t of items) {
      map.set(t.kategori, (map.get(t.kategori) ?? 0) + 1);
    }
    const entries = Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
    return [
      { nama: "ALL", label: "Semua", jumlah: items.length },
      ...entries.map(([nama, jumlah]) => ({ nama, label: nama, jumlah })),
    ];
  }, [items, hideKategoriFilter]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((t) => {
      if (
        !hideKategoriFilter &&
        kategoriFilter !== "ALL" &&
        t.kategori !== kategoriFilter
      ) {
        return false;
      }
      if (!q) return true;
      return [
        t.noTiket ?? "",
        t.judul,
        t.kategori,
        t.prioritas,
        t.status,
        t.perusahaan,
        t.cabang,
        t.deviceNama ?? "",
        t.userTerkendala,
        t.teknisi,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [items, kategoriFilter, search, hideKategoriFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginatedItems = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredItems.slice(start, start + pageSize);
  }, [filteredItems, currentPage, pageSize]);

  const jumlahAktif = useMemo(
    () => filteredItems.filter((t) => t.status !== "Selesai").length,
    [filteredItems],
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/45 backdrop-blur-sm"
      />

      {/* Dialog */}
      <div className="relative z-10 flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* Header Modal */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
              <Wrench className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-800">
                {title}
              </h3>
              {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-rose-50 px-2.5 py-0.5 font-medium text-rose-700">
                  {filteredItems.length} tiket
                </span>
                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 font-medium text-amber-700">
                  Aktif: {jumlahAktif}
                </span>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-700">
                  Selesai: {filteredItems.length - jumlahAktif}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Filter Bar di dalam Modal */}
        <div className="border-b border-slate-100 bg-slate-50/70 px-6 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {kategoriPills.length > 1 ? (
              <div className="flex flex-wrap gap-1.5">
                {kategoriPills.map((p) => (
                  <button
                    key={p.nama}
                    type="button"
                    onClick={() => {
                      setKategoriFilter(p.nama);
                      setPage(1);
                    }}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
                      kategoriFilter === p.nama
                        ? "bg-rose-600 text-white"
                        : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {p.label} ({p.jumlah})
                  </button>
                ))}
              </div>
            ) : (
              <div />
            )}

            {onBukaSubMenu && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onBukaSubMenu(kategoriFilter);
                }}
                className="text-xs font-medium text-rose-600 hover:text-rose-700 hover:underline cursor-pointer"
              >
                Buka di Sub-Menu Daftar Tiket →
              </button>
            )}
          </div>

          <div className="relative mt-2.5">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Filter cepat no. tiket, judul kendala, perangkat, perusahaan, user, atau teknisi..."
              className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
            />
          </div>
        </div>

        {/* Isi Tabel */}
        <div className="flex-1 overflow-auto p-6">
          {filteredItems.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">
              Tidak ada tiket untuk kriteria ini.
            </p>
          ) : (
            <>
              <div className="overflow-x-auto rounded-xl border border-slate-100">
                <table className="w-full min-w-[860px] text-sm">
                  <thead className="bg-slate-50 text-left text-xs text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5">Tgl Lapor</th>
                      <th className="px-3 py-2.5">Tiket &amp; Judul Kendala</th>
                      <th className="px-3 py-2.5">Kategori</th>
                      <th className="px-3 py-2.5">Perangkat</th>
                      <th className="px-3 py-2.5">Perusahaan &amp; Cabang</th>
                      <th className="px-3 py-2.5">User &amp; Teknisi</th>
                      <th className="px-3 py-2.5">Urgency</th>
                      <th className="px-3 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedItems.map((t) => (
                      <tr
                        key={t.id}
                        className="border-t border-slate-100 hover:bg-slate-50/70"
                      >
                        <td className="px-3 py-2.5 whitespace-nowrap text-xs text-slate-500">
                          {fmtTanggal(t.tglLapor)}
                        </td>
                        <td className="px-3 py-2.5 text-xs">
                          <TiketLink
                            id={t.id}
                            noTiket={t.noTiket}
                            judul={t.judul}
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                            {t.kategori}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-600">
                          {t.deviceId && t.deviceNama ? (
                            <DeviceReportLink
                              deviceId={t.deviceId}
                              nama={t.deviceNama}
                              kodeInventaris={t.deviceKode}
                              onSaved={onDeviceUpdated}
                            />
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-600">
                          <p className="font-medium text-slate-700">
                            {t.perusahaan}
                          </p>
                          {t.cabang !== "-" && (
                            <p className="text-slate-400">{t.cabang}</p>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-600">
                          <p className="font-medium text-slate-700">
                            {t.userTerkendala}
                          </p>
                          {t.teknisi !== "-" && (
                            <p className="text-slate-400">
                              Teknisi: {t.teknisi}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className={
                              "inline-block rounded-full px-2 py-0.5 text-[11px] font-medium " +
                              urgencyColor(t.prioritas)
                            }
                          >
                            {t.prioritas}
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className={
                              "inline-block rounded-full px-2 py-0.5 text-[11px] font-medium " +
                              statusColor(t.status)
                            }
                          >
                            {t.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <TablePagination
                totalItems={filteredItems.length}
                currentPage={currentPage}
                pageSize={pageSize}
                onPageChange={setPage}
                onPageSizeChange={(size) => {
                  setPageSize(size);
                  setPage(1);
                }}
                accent="rose"
                unitLabel="tiket"
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
