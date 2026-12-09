"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ExportTroubleshootingButton } from "./export-troubleshooting-button";
import {
  Search,
  X,
  RotateCcw,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Check,
  SlidersHorizontal,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Calendar,
} from "lucide-react";
import { BarisTiket } from "./baris-troubleshooting";
import { FormTiket } from "./form-troubleshooting";
import { PaginationBar } from "@/components/pagination-bar";
import {
  KATEGORI_MASALAH,
  URGENCY_OPTIONS,
  STATUS_OPTIONS,
} from "@/config/ticket-fields";

type Company = { id: number; nama: string };
type Branch = { id: number; nama: string; companyId: number | null };
type UserOpt = {
  id: number;
  nama: string;
  divisi: string | null;
  companyId: number | null;
  branchId: number | null;
  status: string;
};
type DeviceOpt = {
  id: number;
  nama: string;
  userId: number | null;
  companyId?: number | null;
  branchId?: number | null;
  kodeInventaris?: string | null;
  serialNumber?: string | null;
  merk?: string | null;
  tipe?: string | null;
};

export type TicketRow = {
  id: number;
  noTiket: string | null;
  judul: string;
  kategori: string | null;
  kendala: string | null;
  diagnosa: string | null;
  solusi: string | null;
  catatanTeknisi: string | null;
  divisi: string | null;
  prioritas: string;
  status: string;
  tglLapor: Date;
  tglSelesai: Date | null;
  deviceId: number | null;
  userId: number | null;
  userTerkendalaId: number | null;
  teknisiId: number | null;
  companyId: number | null;
  branchId: number | null;
  device: {
    nama: string;
    kodeInventaris?: string | null;
    serialNumber?: string | null;
  } | null;
  user: { nama: string } | null;
  userTerkendala: { nama: string } | null;
  teknisi: { nama: string } | null;
  company: { nama: string } | null;
  branch: { nama: string } | null;
  attachmentsCount: number;
};

type SortField =
  | "terbaru"
  | "judul"
  | "urgency"
  | "status"
  | "pelapor"
  | "teknisi";
type SortDir = "asc" | "desc";
type DateFilterMode = "bulan" | "tahun" | "rentang" | "semua";

const NAMA_BULAN = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const WIB_DATE_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function getWibDateString(val: Date | string | null | undefined): string {
  if (!val) return "";
  const d = val instanceof Date ? val : new Date(val);
  if (Number.isNaN(d.getTime())) return "";
  return WIB_DATE_FORMATTER.format(d);
}

function getMonthDateRange(
  year: number,
  month: number,
): {
  from: string;
  to: string;
} {
  const mm = String(month).padStart(2, "0");
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    from: `${year}-${mm}-01`,
    to: `${year}-${mm}-${String(lastDay).padStart(2, "0")}`,
  };
}

function formatTanggalPendek(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const d = new Date(`${isoDate}T00:00:00+07:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  });
}

function parseIsoDateParam(param: string | null): string {
  if (!param) return "";
  const trimmed = param.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : "";
}

function parseNumberList(param: string | null): number[] {
  if (!param) return [];
  return param
    .split(",")
    .map((v) => Number(v.trim()))
    .filter((n) => !Number.isNaN(n) && n > 0);
}

function parseStringList(param: string | null): string[] {
  if (!param) return [];
  return param
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
}

export function TabelTiket({
  tickets,
  companies,
  branches,
  devices,
  users,
  defaultYear,
  defaultMonth,
  todayWib,
}: {
  tickets: TicketRow[];
  companies: Company[];
  branches: Branch[];
  devices: DeviceOpt[];
  users: UserOpt[];
  defaultYear: number;
  defaultMonth: number;
  todayWib: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const defaultMonthRange = useMemo(
    () => getMonthDateRange(defaultYear, defaultMonth),
    [defaultYear, defaultMonth],
  );

  const [dateMode, setDateMode] = useState<DateFilterMode>(() => {
    const p = searchParams.get("periode");
    if (p === "bulan" || p === "tahun" || p === "rentang" || p === "semua") {
      return p;
    }
    if (searchParams.get("dari") || searchParams.get("sampai")) {
      return "rentang";
    }
    if (searchParams.get("bulan")) {
      return "bulan";
    }
    if (searchParams.get("tahun")) {
      return "tahun";
    }
    return "semua";
  });

  const [selectedYear, setSelectedYear] = useState<number>(() => {
    const y = Number(searchParams.get("tahun"));
    return !Number.isNaN(y) && y >= 2000 && y <= 2100 ? y : defaultYear;
  });

  const [selectedMonth, setSelectedMonth] = useState<number>(() => {
    const m = Number(searchParams.get("bulan"));
    return !Number.isNaN(m) && m >= 1 && m <= 12 ? m : defaultMonth;
  });

  const [dateFrom, setDateFrom] = useState<string>(
    () => parseIsoDateParam(searchParams.get("dari")) || defaultMonthRange.from,
  );

  const [dateTo, setDateTo] = useState<string>(
    () => parseIsoDateParam(searchParams.get("sampai")) || defaultMonthRange.to,
  );

  const [search, setSearch] = useState(() => searchParams.get("q") ?? "");
  const [selectedCompanies, setSelectedCompanies] = useState<number[]>(() =>
    parseNumberList(searchParams.get("company")),
  );
  const [selectedBranches, setSelectedBranches] = useState<number[]>(() =>
    parseNumberList(searchParams.get("branch")),
  );
  const [selectedKategori, setSelectedKategori] = useState<string[]>(() =>
    parseStringList(searchParams.get("kategori")),
  );
  const [selectedUrgency, setSelectedUrgency] = useState<string[]>(() =>
    parseStringList(searchParams.get("urgency")),
  );
  const [selectedStatus, setSelectedStatus] = useState<string[]>(() =>
    parseStringList(searchParams.get("status")),
  );

  // Pencarian cepat di dalam slicer
  const [companyFilterQuery, setCompanyFilterQuery] = useState("");
  const [branchFilterQuery, setBranchFilterQuery] = useState("");
  const [kategoriFilterQuery, setKategoriFilterQuery] = useState("");

  const [isFilterOpen, setIsFilterOpen] = useState<boolean>(() =>
    Boolean(
      searchParams.get("company") ||
      searchParams.get("branch") ||
      searchParams.get("kategori") ||
      searchParams.get("urgency") ||
      searchParams.get("status"),
    ),
  );

  const [sortField, setSortField] = useState<SortField>(() => {
    const s = searchParams.get("sort");
    if (
      s === "terbaru" ||
      s === "judul" ||
      s === "urgency" ||
      s === "status" ||
      s === "pelapor" ||
      s === "teknisi"
    ) {
      return s;
    }
    return "terbaru";
  });
  const [sortDir, setSortDir] = useState<SortDir>(() =>
    searchParams.get("dir") === "asc" ? "asc" : "desc",
  );

  const [page, setPage] = useState<number>(() => {
    const p = Number(searchParams.get("page"));
    return !Number.isNaN(p) && p > 0 ? p : 1;
  });
  const [pageSize, setPageSize] = useState<number>(() => {
    const s = Number(searchParams.get("size"));
    return [10, 25, 50, 100].includes(s) ? s : 10;
  });

  const autoEditId = useMemo(() => {
    const e = Number(searchParams.get("edit"));
    return !Number.isNaN(e) && e > 0 ? e : null;
  }, [searchParams]);

  const buildQueryString = useCallback(() => {
    const params = new URLSearchParams();
    if (dateMode === "bulan") {
      params.set("periode", "bulan");
      params.set("tahun", String(selectedYear));
      params.set("bulan", String(selectedMonth));
    } else if (dateMode === "tahun") {
      params.set("periode", "tahun");
      params.set("tahun", String(selectedYear));
    } else if (dateMode === "rentang") {
      params.set("periode", "rentang");
      if (dateFrom) params.set("dari", dateFrom);
      if (dateTo) params.set("sampai", dateTo);
    }
    if (search.trim()) params.set("q", search.trim());
    if (selectedCompanies.length > 0)
      params.set("company", selectedCompanies.join(","));
    if (selectedBranches.length > 0)
      params.set("branch", selectedBranches.join(","));
    if (selectedKategori.length > 0)
      params.set("kategori", selectedKategori.join(","));
    if (selectedUrgency.length > 0)
      params.set("urgency", selectedUrgency.join(","));
    if (selectedStatus.length > 0)
      params.set("status", selectedStatus.join(","));
    if (sortField !== "terbaru") params.set("sort", sortField);
    if (sortDir !== "desc") params.set("dir", sortDir);
    if (page > 1) params.set("page", String(page));
    if (pageSize !== 10) params.set("size", String(pageSize));
    return params.toString();
  }, [
    dateMode,
    selectedYear,
    selectedMonth,
    dateFrom,
    dateTo,
    search,
    selectedCompanies,
    selectedBranches,
    selectedKategori,
    selectedUrgency,
    selectedStatus,
    sortField,
    sortDir,
    page,
    pageSize,
  ]);

  useEffect(() => {
    const qs = buildQueryString();
    const currentQs = searchParams.toString();
    if (qs !== currentQs) {
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    }
  }, [buildQueryString, pathname, router, searchParams]);

  useEffect(() => {
    const raw = sessionStorage.getItem("troubleshooting:scroll");
    if (!raw) return;

    const raf = requestAnimationFrame(() => {
      try {
        const { y, search } = JSON.parse(raw);
        if (search === window.location.search && typeof y === "number") {
          const main = document.querySelector("main");
          if (main) {
            main.scrollTop = y;
          } else {
            window.scrollTo({ top: y, behavior: "instant" });
          }
        }
      } catch {}
      sessionStorage.removeItem("troubleshooting:scroll");
    });

    return () => cancelAnimationFrame(raf);
  }, []);

  const rawQuery = buildQueryString();
  const detailQuery = rawQuery ? `?${rawQuery}` : "";

  const availableBranches = useMemo(() => {
    if (selectedCompanies.length === 0) return branches;
    return branches.filter(
      (b) => b.companyId !== null && selectedCompanies.includes(b.companyId),
    );
  }, [branches, selectedCompanies]);

  const visibleCompanies = useMemo(() => {
    const q = companyFilterQuery.trim().toLowerCase();
    if (!q) return companies;
    return companies.filter((c) => c.nama.toLowerCase().includes(q));
  }, [companies, companyFilterQuery]);

  const visibleBranches = useMemo(() => {
    const q = branchFilterQuery.trim().toLowerCase();
    if (!q) return availableBranches;
    return availableBranches.filter((b) => b.nama.toLowerCase().includes(q));
  }, [availableBranches, branchFilterQuery]);

  const visibleKategori = useMemo(() => {
    const q = kategoriFilterQuery.trim().toLowerCase();
    if (!q) return KATEGORI_MASALAH;
    return KATEGORI_MASALAH.filter((k) => k.toLowerCase().includes(q));
  }, [kategoriFilterQuery]);

  function toggleNumber(list: number[], id: number): number[] {
    return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
  }

  function toggleString(list: string[], val: string): string[] {
    return list.includes(val) ? list.filter((x) => x !== val) : [...list, val];
  }

  function handleToggleCompany(companyId: number) {
    const nextCompanies = toggleNumber(selectedCompanies, companyId);
    setSelectedCompanies(nextCompanies);
    if (nextCompanies.length > 0) {
      setSelectedBranches((prev) =>
        prev.filter((bId) => {
          const branch = branches.find((b) => b.id === bId);
          return (
            branch?.companyId !== null &&
            branch?.companyId !== undefined &&
            nextCompanies.includes(branch.companyId)
          );
        }),
      );
    }
    setPage(1);
  }

  const activeFilterCount =
    selectedCompanies.length +
    selectedBranches.length +
    selectedKategori.length +
    selectedUrgency.length +
    selectedStatus.length;

  function resetAllFilters() {
    setSelectedCompanies([]);
    setSelectedBranches([]);
    setSelectedKategori([]);
    setSelectedUrgency([]);
    setSelectedStatus([]);
    setCompanyFilterQuery("");
    setBranchFilterQuery("");
    setKategoriFilterQuery("");
    setPage(1);
  }

  const availableYears = useMemo(() => {
    const yearSet = new Set<number>([defaultYear, selectedYear]);
    for (const t of tickets) {
      const dStr = getWibDateString(t.tglLapor);
      if (dStr) {
        const y = Number(dStr.slice(0, 4));
        if (!Number.isNaN(y) && y >= 2000) yearSet.add(y);
      }
    }
    return Array.from(yearSet).sort((a, b) => b - a);
  }, [tickets, defaultYear, selectedYear]);

  function handleChangeDateMode(nextMode: DateFilterMode) {
    if (nextMode === "rentang" && dateMode !== "rentang") {
      if (dateMode === "tahun") {
        setDateFrom(`${selectedYear}-01-01`);
        setDateTo(`${selectedYear}-12-31`);
      } else {
        const range = getMonthDateRange(selectedYear, selectedMonth);
        setDateFrom(range.from);
        setDateTo(range.to);
      }
    }
    setDateMode(nextMode);
    setPage(1);
  }

  function shiftMonth(delta: number) {
    let nextMonth = selectedMonth + delta;
    let nextYear = selectedYear;
    if (nextMonth < 1) {
      nextMonth = 12;
      nextYear -= 1;
    } else if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    }
    setSelectedYear(nextYear);
    setSelectedMonth(nextMonth);
    setPage(1);
  }

  function resetPeriodToAll() {
    setDateMode("semua");
    setSelectedYear(defaultYear);
    setSelectedMonth(defaultMonth);
    setDateFrom(defaultMonthRange.from);
    setDateTo(defaultMonthRange.to);
    setPage(1);
  }

  const periodeLabel = useMemo(() => {
    if (dateMode === "semua") return "Semua Waktu";
    if (dateMode === "tahun") return `Tahun ${selectedYear}`;
    if (dateMode === "bulan") {
      return `${NAMA_BULAN[selectedMonth - 1] ?? selectedMonth} ${selectedYear}`;
    }
    if (dateFrom && dateTo) {
      const [start, end] =
        dateFrom <= dateTo ? [dateFrom, dateTo] : [dateTo, dateFrom];
      return start === end
        ? formatTanggalPendek(start)
        : `${formatTanggalPendek(start)} – ${formatTanggalPendek(end)}`;
    }
    if (dateFrom) return `Mulai ${formatTanggalPendek(dateFrom)}`;
    if (dateTo) return `Sampai ${formatTanggalPendek(dateTo)}`;
    return "Rentang Tanggal";
  }, [dateMode, selectedYear, selectedMonth, dateFrom, dateTo]);

  const filteredTickets = useMemo(() => {
    const q = search.trim().toLowerCase();
    const monthPrefix = `${selectedYear}-${String(selectedMonth).padStart(2, "0")}-`;
    const yearPrefix = `${selectedYear}-`;
    const [rangeStart, rangeEnd] =
      dateFrom && dateTo && dateFrom > dateTo
        ? [dateTo, dateFrom]
        : [dateFrom, dateTo];

    return tickets.filter((t) => {
      if (dateMode !== "semua") {
        const tDate = getWibDateString(t.tglLapor);
        if (!tDate) return false;
        if (dateMode === "bulan" && !tDate.startsWith(monthPrefix)) {
          return false;
        }
        if (dateMode === "tahun" && !tDate.startsWith(yearPrefix)) {
          return false;
        }
        if (dateMode === "rentang") {
          if (rangeStart && tDate < rangeStart) return false;
          if (rangeEnd && tDate > rangeEnd) return false;
        }
      }

      if (q) {
        const haystack = [
          t.noTiket,
          t.judul,
          t.kendala,
          t.diagnosa,
          t.solusi,
          t.kategori,
          t.prioritas,
          t.status,
          t.device?.nama,
          t.user?.nama,
          t.userTerkendala?.nama,
          t.teknisi?.nama,
          t.divisi,
          t.company?.nama,
          t.branch?.nama,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      if (
        selectedCompanies.length > 0 &&
        (!t.companyId || !selectedCompanies.includes(t.companyId))
      ) {
        return false;
      }

      if (
        selectedBranches.length > 0 &&
        (!t.branchId || !selectedBranches.includes(t.branchId))
      ) {
        return false;
      }

      if (
        selectedKategori.length > 0 &&
        !selectedKategori.includes(t.kategori ?? "")
      ) {
        return false;
      }

      if (
        selectedUrgency.length > 0 &&
        !selectedUrgency.includes(t.prioritas)
      ) {
        return false;
      }

      if (selectedStatus.length > 0 && !selectedStatus.includes(t.status)) {
        return false;
      }

      return true;
    });
  }, [
    tickets,
    dateMode,
    selectedYear,
    selectedMonth,
    dateFrom,
    dateTo,
    search,
    selectedCompanies,
    selectedBranches,
    selectedKategori,
    selectedUrgency,
    selectedStatus,
  ]);

  const sortedTickets = useMemo(() => {
    const copy = [...filteredTickets];
    const dir = sortDir === "asc" ? 1 : -1;

    copy.sort((a, b) => {
      if (sortField === "terbaru") {
        const dateA = getWibDateString(a.tglLapor);
        const dateB = getWibDateString(b.tglLapor);
        if (dateA !== dateB) return dateA.localeCompare(dateB) * dir;
        return (a.id - b.id) * dir;
      }
      if (sortField === "judul") {
        return a.judul.localeCompare(b.judul, "id") * dir;
      }
      if (sortField === "urgency") {
        return a.prioritas.localeCompare(b.prioritas, "id") * dir;
      }
      if (sortField === "status") {
        return a.status.localeCompare(b.status, "id") * dir;
      }
      if (sortField === "pelapor") {
        const nameA = a.userTerkendala?.nama ?? a.user?.nama ?? "";
        const nameB = b.userTerkendala?.nama ?? b.user?.nama ?? "";
        return nameA.localeCompare(nameB, "id") * dir;
      }
      if (sortField === "teknisi") {
        const tekA = `${a.teknisi?.nama ?? ""} ${a.company?.nama ?? ""}`;
        const tekB = `${b.teknisi?.nama ?? ""} ${b.company?.nama ?? ""}`;
        return tekA.localeCompare(tekB, "id") * dir;
      }
      return 0;
    });

    return copy;
  }, [filteredTickets, sortField, sortDir]);

  const totalItems = sortedTickets.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(page, totalPages);

  const paginatedTickets = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return sortedTickets.slice(start, start + pageSize);
  }, [sortedTickets, safePage, pageSize]);

  function handleSort(field: SortField) {
    if (sortField === field) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir(field === "terbaru" ? "desc" : "asc");
    }
    setPage(1);
  }

  return (
    <div className="space-y-3">
      {/* ================= FILTER SLICER DROPDOWN CARD ================= */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div
          role="button"
          tabIndex={0}
          aria-expanded={isFilterOpen}
          onClick={() => setIsFilterOpen((prev) => !prev)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setIsFilterOpen((prev) => !prev);
            }
          }}
          className={
            "flex flex-wrap items-center justify-between gap-2 bg-slate-50/80 px-4 py-2.5 transition hover:bg-slate-100/80 select-none cursor-pointer " +
            (isFilterOpen ? "border-b border-slate-200" : "")
          }
        >
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-3.5 w-3.5 text-indigo-600" />
            <span className="text-xs font-semibold tracking-wider text-slate-600 uppercase">
              Filter Tiket
            </span>
            {activeFilterCount > 0 && (
              <span className="inline-flex items-center rounded-full bg-indigo-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                {activeFilterCount} aktif
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  resetAllFilters();
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                Reset Filter
              </button>
            )}

            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
              <span>{isFilterOpen ? "Tutup" : "Tampilkan"}</span>
              <ChevronDown
                className={`h-4 w-4 text-slate-500 transition-transform duration-200 ${
                  isFilterOpen ? "rotate-180" : ""
                }`}
              />
            </span>
          </div>
        </div>

        {/* Isi Dropdown: Grid 12 Kolom */}
        {isFilterOpen && (
          <div className="grid grid-cols-1 divide-y divide-slate-200 sm:grid-cols-2 lg:grid-cols-12 lg:divide-x lg:divide-y-0">
            {/* Kolom 1: Perusahaan */}
            <div className="flex flex-col p-3 lg:col-span-3">
              <div className="mb-2 border-b border-slate-100 pb-1.5 text-center text-xs font-semibold text-slate-700">
                Perusahaan
              </div>
              {companies.length > 5 && (
                <SlicerSearchInput
                  value={companyFilterQuery}
                  onChange={setCompanyFilterQuery}
                  placeholder="Ketik perusahaan…"
                />
              )}
              <div className="flex max-h-48 flex-col gap-1.5 overflow-y-auto">
                {visibleCompanies.length === 0 ? (
                  <p className="py-3 text-center text-xs text-slate-400">
                    Tidak ditemukan
                  </p>
                ) : (
                  visibleCompanies.map((c) => (
                    <SlicerButton
                      key={c.id}
                      label={c.nama.replace(/^PT\.?\s*/i, "")}
                      active={selectedCompanies.includes(c.id)}
                      onClick={() => handleToggleCompany(c.id)}
                    />
                  ))
                )}
              </div>
            </div>

            {/* Kolom 2: Cabang */}
            <div className="flex flex-col p-3 lg:col-span-3">
              <div className="mb-2 flex items-center justify-center gap-1.5 border-b border-slate-100 pb-1.5 text-center">
                <span className="text-xs font-semibold text-slate-700">
                  Cabang
                </span>
                {selectedCompanies.length > 0 && (
                  <span className="text-[11px] text-slate-400">
                    ({availableBranches.length})
                  </span>
                )}
              </div>
              {availableBranches.length > 6 && (
                <SlicerSearchInput
                  value={branchFilterQuery}
                  onChange={setBranchFilterQuery}
                  placeholder="Ketik nama cabang…"
                />
              )}
              {visibleBranches.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-400">
                  Tidak ada cabang
                </p>
              ) : (
                <div className="grid max-h-48 grid-cols-2 gap-1.5 overflow-y-auto">
                  {visibleBranches.map((b) => (
                    <SlicerButton
                      key={b.id}
                      label={b.nama}
                      compact
                      active={selectedBranches.includes(b.id)}
                      onClick={() => {
                        setSelectedBranches((prev) => toggleNumber(prev, b.id));
                        setPage(1);
                      }}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Kolom 3: Kategori */}
            <div className="flex flex-col p-3 lg:col-span-2">
              <div className="mb-2 border-b border-slate-100 pb-1.5 text-center text-xs font-semibold text-slate-700">
                Kategori
              </div>
              {KATEGORI_MASALAH.length > 5 && (
                <SlicerSearchInput
                  value={kategoriFilterQuery}
                  onChange={setKategoriFilterQuery}
                  placeholder="Ketik kategori…"
                />
              )}
              <div className="flex max-h-48 flex-col gap-1.5 overflow-y-auto">
                {visibleKategori.length === 0 ? (
                  <p className="py-3 text-center text-xs text-slate-400">
                    Tidak ditemukan
                  </p>
                ) : (
                  visibleKategori.map((kat) => (
                    <SlicerButton
                      key={kat}
                      label={kat}
                      active={selectedKategori.includes(kat)}
                      onClick={() => {
                        setSelectedKategori((prev) => toggleString(prev, kat));
                        setPage(1);
                      }}
                    />
                  ))
                )}
              </div>
            </div>

            {/* Kolom 4: Urgency */}
            <div className="flex flex-col p-3 lg:col-span-2">
              <div className="mb-2 border-b border-slate-100 pb-1.5 text-center text-xs font-semibold text-slate-700">
                Urgency
              </div>
              <div className="flex flex-col gap-1.5">
                {URGENCY_OPTIONS.map((urg) => (
                  <SlicerButton
                    key={urg}
                    label={urg}
                    active={selectedUrgency.includes(urg)}
                    onClick={() => {
                      setSelectedUrgency((prev) => toggleString(prev, urg));
                      setPage(1);
                    }}
                  />
                ))}
              </div>
            </div>

            {/* Kolom 5: Status */}
            <div className="flex flex-col p-3 lg:col-span-2">
              <div className="mb-2 border-b border-slate-100 pb-1.5 text-center text-xs font-semibold text-slate-700">
                Status
              </div>
              <div className="flex flex-col gap-1.5">
                {STATUS_OPTIONS.map((st) => (
                  <SlicerButton
                    key={st}
                    label={st}
                    active={selectedStatus.includes(st)}
                    onClick={() => {
                      setSelectedStatus((prev) => toggleString(prev, st));
                      setPage(1);
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ================= FILTER PERIODE TANGGAL ================= */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 shadow-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
            <Calendar className="h-3.5 w-3.5 text-indigo-600" />
            <span className="tracking-wider uppercase">Periode</span>
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100/80 p-0.5 text-xs">
            {(
              [
                { id: "semua", label: "Semua" },
                { id: "bulan", label: "Bulan" },
                { id: "tahun", label: "Tahun" },
                { id: "rentang", label: "Rentang Tanggal" },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => handleChangeDateMode(m.id)}
                className={`rounded-md px-2.5 py-1 font-medium transition cursor-pointer ${
                  dateMode === m.id
                    ? "bg-white text-indigo-700 shadow-2xs"
                    : "text-slate-600 hover:text-slate-800"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {dateMode === "bulan" && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                title="Bulan sebelumnya"
                aria-label="Bulan sebelumnya"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <select
                aria-label="Pilih bulan"
                value={selectedMonth}
                onChange={(e) => {
                  setSelectedMonth(Number(e.target.value));
                  setPage(1);
                }}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none cursor-pointer"
              >
                {NAMA_BULAN.map((nama, idx) => (
                  <option key={nama} value={idx + 1}>
                    {nama}
                  </option>
                ))}
              </select>

              <select
                aria-label="Pilih tahun"
                value={selectedYear}
                onChange={(e) => {
                  setSelectedYear(Number(e.target.value));
                  setPage(1);
                }}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none cursor-pointer"
              >
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => shiftMonth(1)}
                title="Bulan berikutnya"
                aria-label="Bulan berikutnya"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>

              {(selectedYear !== defaultYear ||
                selectedMonth !== defaultMonth) && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedYear(defaultYear);
                    setSelectedMonth(defaultMonth);
                    setPage(1);
                  }}
                  className="h-8 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100 cursor-pointer"
                >
                  Bulan Ini
                </button>
              )}
            </div>
          )}

          {dateMode === "tahun" && (
            <select
              aria-label="Pilih tahun"
              value={selectedYear}
              onChange={(e) => {
                setSelectedYear(Number(e.target.value));
                setPage(1);
              }}
              className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none cursor-pointer"
            >
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  Tahun {y}
                </option>
              ))}
            </select>
          )}

          {dateMode === "rentang" && (
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                type="date"
                aria-label="Tanggal mulai"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setPage(1);
                }}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
              />
              <span className="text-xs text-slate-400">s/d</span>
              <input
                type="date"
                aria-label="Tanggal akhir"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  setPage(1);
                }}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  setDateFrom(todayWib);
                  setDateTo(todayWib);
                  setPage(1);
                }}
                className="h-8 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100 cursor-pointer"
              >
                Hari Ini
              </button>
            </div>
          )}

          {dateMode === "semua" && (
            <span className="text-xs text-slate-500">
              Menampilkan tiket dari seluruh tanggal
            </span>
          )}
        </div>

        {dateMode !== "semua" && (
          <button
            type="button"
            onClick={resetPeriodToAll}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            Reset Periode
          </button>
        )}
      </div>

      {/* ================= TEXTBOX SEARCH + TOMBOL TAMBAH ================= */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari no tiket, judul, kendala, perangkat, pelapor, teknisi..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-9 pl-10 text-sm text-slate-700 shadow-xs placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setPage(1);
              }}
              aria-label="Hapus pencarian"
              className="absolute top-1/2 right-3 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <FormTiket
          companies={companies}
          branches={branches}
          devices={devices}
          users={users}
        />
      </div>

      {/* Info jumlah data */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500">
          Menampilkan{" "}
          <span className="font-medium text-slate-700">
            {paginatedTickets.length}
          </span>{" "}
          dari{" "}
          <span className="font-medium text-slate-700">
            {sortedTickets.length}
          </span>{" "}
          tiket (total {tickets.length}) ·{" "}
          <span className="font-medium text-indigo-600">{periodeLabel}</span>
        </p>

        <ExportTroubleshootingButton
          filteredTickets={sortedTickets}
          companies={companies}
          branches={branches}
          users={users}
          devices={devices}
          hasActiveFilter={
            activeFilterCount > 0 ||
            search.trim().length > 0 ||
            dateMode !== "semua"
          }
        />
      </div>

      {/* ================= TABEL TIKET ================= */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] table-fixed border-collapse text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/90 text-left text-xs font-semibold text-slate-600">
              <tr className="divide-x divide-slate-200/70">
                <th className="w-12 px-3 py-3 text-center whitespace-nowrap">
                  No
                </th>
                <th className="w-[34%] px-3.5 py-3 whitespace-nowrap">
                  <SortButton
                    label="Tiket"
                    active={sortField === "judul"}
                    dir={sortDir}
                    onClick={() => handleSort("judul")}
                  />
                </th>
                <th className="w-[178px] px-3 py-3 whitespace-nowrap">
                  <SortButton
                    label="Urgency"
                    active={sortField === "urgency"}
                    dir={sortDir}
                    onClick={() => handleSort("urgency")}
                  />
                </th>
                <th className="w-[94px] px-3 py-3 text-center whitespace-nowrap">
                  <SortButton
                    label="Status"
                    active={sortField === "status"}
                    dir={sortDir}
                    onClick={() => handleSort("status")}
                  />
                </th>
                <th className="w-[116px] px-3 py-3 text-center whitespace-nowrap">
                  <SortButton
                    label="Waktu"
                    active={sortField === "terbaru"}
                    dir={sortDir}
                    onClick={() => handleSort("terbaru")}
                  />
                </th>
                <th className="px-3.5 py-3 whitespace-nowrap">
                  <SortButton
                    label="Pengguna / Penempatan"
                    active={sortField === "pelapor"}
                    dir={sortDir}
                    onClick={() => handleSort("pelapor")}
                  />
                </th>
                <th className="w-[116px] px-3 py-3 text-center whitespace-nowrap">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody>
              {paginatedTickets.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-12 text-center text-sm text-slate-400"
                  >
                    <p>
                      {dateMode !== "semua"
                        ? `Tidak ada tiket pada periode ${periodeLabel}${activeFilterCount > 0 || search.trim() ? " yang sesuai dengan filter atau pencarian" : ""}.`
                        : "Tidak ada tiket yang sesuai dengan filter atau pencarian."}
                    </p>
                    {dateMode !== "semua" && tickets.length > 0 && (
                      <button
                        type="button"
                        onClick={() => handleChangeDateMode("semua")}
                        className="mt-2.5 inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100 cursor-pointer"
                      >
                        Tampilkan Semua Periode
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                paginatedTickets.map((ticket, index) => (
                  <BarisTiket
                    key={ticket.id}
                    ticket={ticket}
                    index={(safePage - 1) * pageSize + index}
                    companies={companies}
                    branches={branches}
                    devices={devices}
                    users={users}
                    autoEditId={autoEditId}
                    detailQuery={detailQuery}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <PaginationBar
        page={safePage}
        totalPages={totalPages}
        totalItems={totalItems}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(1);
        }}
        pageSizeOptions={[10, 25, 50, 100]}
      />
    </div>
  );
}

function SlicerSearchInput({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder: string;
}) {
  return (
    <div className="relative mb-2">
      <Search className="pointer-events-none absolute top-1/2 left-2 h-3 w-3 -translate-y-1/2 text-slate-400" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-md border border-slate-200 bg-white py-1 pr-6 pl-6 text-[11px] text-slate-700 placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Hapus pencarian"
          className="absolute top-1/2 right-1.5 -translate-y-1/2 text-slate-400 hover:text-slate-600"
        >
          <X className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}

function SlicerButton({
  label,
  active,
  compact = false,
  onClick,
}: {
  label: string;
  active: boolean;
  compact?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      className={
        "flex w-full items-center justify-between gap-1 rounded-lg border text-left font-medium transition cursor-pointer " +
        (compact ? "px-2 py-1.5 text-[11px] " : "px-2.5 py-1.5 text-xs ") +
        (active
          ? "border-indigo-600 bg-indigo-600 text-white shadow-xs"
          : "border-slate-200/80 bg-slate-50/70 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/60 hover:text-indigo-700")
      }
    >
      <span className="truncate">{label}</span>
      {active && <Check className="h-3 w-3 shrink-0" />}
    </button>
  );
}

function SortButton({
  label,
  active,
  dir,
  onClick,
}: {
  label: string;
  active: boolean;
  dir: SortDir;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1 whitespace-nowrap text-left font-semibold text-slate-600 hover:text-indigo-600 cursor-pointer"
    >
      <span>{label}</span>
      {!active ? (
        <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
      ) : dir === "asc" ? (
        <ArrowUp className="h-3.5 w-3.5 text-indigo-600" />
      ) : (
        <ArrowDown className="h-3.5 w-3.5 text-indigo-600" />
      )}
    </button>
  );
}
