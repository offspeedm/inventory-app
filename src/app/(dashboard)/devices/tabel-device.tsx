// src/app/(dashboard)/devices/tabel-device.tsx
"use client";

import { useMemo, useState, useEffect, useCallback } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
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
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { BarisDevice } from "./baris-device";
import { FormDevice } from "./form-device";
import { PaginationBar } from "@/components/pagination-bar";
import { ExportDeviceButton } from "./export-device-button";
import {
  evaluasiGaransi,
  type InfoGaransi,
  type StatusGaransiKode,
} from "@/lib/garansi";

export type DeviceItem = {
  id: number;
  nama: string;
  kodeInventaris: string | null;
  merk: string | null;
  tipe: string | null;
  serialNumber: string | null;
  tglBeli: Date | null;
  hargaBeli: number | null;
  tglGaransiMulai: Date | null;
  durasiGaransiBulan: number | null;
  tglGaransiBerakhir: Date | null;
  jenisGaransi: string | null;
  vendorGaransi: string | null;
  status: string;
  keterangan: string | null;
  typeId: number | null;
  companyId: number | null;
  branchId: number | null;
  userId: number | null;
  type: { nama: string } | null;
  company: { nama: string } | null;
  branch: { nama: string } | null;
  user: { nama: string } | null;
  lastUser: { nama: string } | null;
  attributes: { key: string; value: string }[];
  attachmentsCount: number;
};

type TabelDeviceProps = {
  devices: DeviceItem[];
  deviceTypes: { id: number; nama: string; spesifikasi?: string[] }[];
  companies: { id: number; nama: string }[];
  branches: { id: number; nama: string; companyId: number | null }[];
  users: { id: number; nama: string }[];
  isAdmin?: boolean;
};

type SortField =
  | "nama"
  | "jenis"
  | "usia"
  | "garansi"
  | "status"
  | "penempatan";
type SortDir = "asc" | "desc";
type UserStateFilter = "" | "ada" | "kosong_ada_terakhir" | "belum_pernah";

const STATUS_OPTIONS = [
  "Aktif",
  "Available",
  "Rusak",
  "Perbaikan",
  "Tidak dipakai",
  "Hilang",
  "Dihibahkan",
] as const;

const USER_STATE_OPTIONS: {
  value: Exclude<UserStateFilter, "">;
  label: string;
}[] = [
  { value: "ada", label: "Ada Pengguna Saat Ini" },
  { value: "kosong_ada_terakhir", label: "Kosong (Ada User Terakhir)" },
  { value: "belum_pernah", label: "Belum Pernah Dipakai" },
];

const GARANSI_OPTIONS: {
  value: StatusGaransiKode;
  label: string;
}[] = [
  { value: "aktif", label: "Aktif" },
  { value: "segera_habis", label: "Segera Habis (≤ 90 hr)" },
  { value: "expired", label: "Expired" },
  { value: "tidak_bergaransi", label: "Tidak Bergaransi" },
  { value: "belum_terdata", label: "Belum Terdata" },
];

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

export function TabelDevice({
  devices,
  deviceTypes,
  companies,
  branches,
  users,
  isAdmin = false,
}: TabelDeviceProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const duration = toast.type === "error" ? 8000 : 4000;
    const t = setTimeout(() => setToast(null), duration);
    return () => clearTimeout(t);
  }, [toast]);

  const handleNotify = useCallback(
    (type: "success" | "error", message: string) => {
      setToast({ type, message });
    },
    [],
  );

  const [search, setSearch] = useState(() => searchParams.get("q") ?? "");
  const [branchSearch, setBranchSearch] = useState("");
  const [selectedCompanies, setSelectedCompanies] = useState<number[]>(() =>
    parseNumberList(searchParams.get("company")),
  );
  const [selectedBranches, setSelectedBranches] = useState<number[]>(() =>
    parseNumberList(searchParams.get("branch")),
  );
  const [selectedTypes, setSelectedTypes] = useState<number[]>(() =>
    parseNumberList(searchParams.get("type")),
  );
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>(() =>
    parseStringList(searchParams.get("status")),
  );
  const [selectedGaransi, setSelectedGaransi] = useState<StatusGaransiKode[]>(
    () =>
      parseStringList(searchParams.get("garansi")).filter(
        (g): g is StatusGaransiKode =>
          GARANSI_OPTIONS.some((opt) => opt.value === g),
      ),
  );
  const [userStateFilter, setUserStateFilter] = useState<UserStateFilter>(
    () => {
      const u = searchParams.get("userState");
      if (u === "ada" || u === "kosong_ada_terakhir" || u === "belum_pernah") {
        return u;
      }
      return "";
    },
  );
  const [onlyOver3Years, setOnlyOver3Years] = useState<boolean>(
    () => searchParams.get("over3y") === "1",
  );

  // Otomatis terbuka jika ada filter aktif di URL, default tertutup saat bersih
  const [isFilterOpen, setIsFilterOpen] = useState<boolean>(() =>
    Boolean(
      searchParams.get("company") ||
      searchParams.get("branch") ||
      searchParams.get("type") ||
      searchParams.get("status") ||
      searchParams.get("garansi") ||
      searchParams.get("userState") ||
      searchParams.get("over3y") === "1",
    ),
  );

  const [sortField, setSortField] = useState<SortField>(() => {
    const s = searchParams.get("sort");
    if (
      s === "nama" ||
      s === "jenis" ||
      s === "usia" ||
      s === "garansi" ||
      s === "status" ||
      s === "penempatan"
    ) {
      return s;
    }
    return "nama";
  });
  const [sortDir, setSortDir] = useState<SortDir>(() =>
    searchParams.get("dir") === "desc" ? "desc" : "asc",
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

  // Sinkronisasi state filter/pencarian ke URL query string
  const buildQueryString = useCallback(() => {
    const params = new URLSearchParams();
    if (search.trim()) params.set("q", search.trim());
    if (selectedCompanies.length > 0)
      params.set("company", selectedCompanies.join(","));
    if (selectedBranches.length > 0)
      params.set("branch", selectedBranches.join(","));
    if (selectedTypes.length > 0) params.set("type", selectedTypes.join(","));
    if (selectedStatuses.length > 0)
      params.set("status", selectedStatuses.join(","));
    if (selectedGaransi.length > 0)
      params.set("garansi", selectedGaransi.join(","));
    if (userStateFilter) params.set("userState", userStateFilter);
    if (onlyOver3Years) params.set("over3y", "1");
    if (sortField !== "nama") params.set("sort", sortField);
    if (sortDir !== "asc") params.set("dir", sortDir);
    if (page > 1) params.set("page", String(page));
    if (pageSize !== 10) params.set("size", String(pageSize));
    return params.toString();
  }, [
    search,
    selectedCompanies,
    selectedBranches,
    selectedTypes,
    selectedStatuses,
    selectedGaransi,
    userStateFilter,
    onlyOver3Years,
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
    const raw = sessionStorage.getItem("devices:scroll");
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
      sessionStorage.removeItem("devices:scroll");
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

  const displayedBranches = useMemo(() => {
    const q = branchSearch.trim().toLowerCase();
    if (!q) return availableBranches;
    return availableBranches.filter((b) => b.nama.toLowerCase().includes(q));
  }, [availableBranches, branchSearch]);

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
    selectedTypes.length +
    selectedStatuses.length +
    selectedGaransi.length +
    (userStateFilter ? 1 : 0) +
    (onlyOver3Years ? 1 : 0);

  function resetAllFilters() {
    setSelectedCompanies([]);
    setSelectedBranches([]);
    setSelectedTypes([]);
    setSelectedStatuses([]);
    setSelectedGaransi([]);
    setUserStateFilter("");
    setOnlyOver3Years(false);
    setBranchSearch("");
    setPage(1);
  }

  const garansiById = useMemo(
    () =>
      new Map<number, InfoGaransi>(
        devices.map((d) => [d.id, evaluasiGaransi(d)]),
      ),
    [devices],
  );

  const filteredDevices = useMemo(() => {
    const q = search.trim().toLowerCase();
    const batasTigaTahun = new Date();
    batasTigaTahun.setFullYear(batasTigaTahun.getFullYear() - 3);

    return devices.filter((d) => {
      if (q) {
        const haystack = [
          d.nama,
          d.merk,
          d.tipe,
          d.serialNumber,
          d.type?.nama,
          d.company?.nama,
          d.branch?.nama,
          d.user?.nama,
          d.lastUser?.nama,
          ...d.attributes.map((a) => `${a.key} ${a.value}`),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      if (
        selectedCompanies.length > 0 &&
        (!d.companyId || !selectedCompanies.includes(d.companyId))
      ) {
        return false;
      }

      if (
        selectedBranches.length > 0 &&
        (!d.branchId || !selectedBranches.includes(d.branchId))
      ) {
        return false;
      }

      if (
        selectedTypes.length > 0 &&
        (!d.typeId || !selectedTypes.includes(d.typeId))
      ) {
        return false;
      }

      if (selectedStatuses.length > 0 && !selectedStatuses.includes(d.status)) {
        return false;
      }

      if (selectedGaransi.length > 0) {
        const kode = garansiById.get(d.id)?.kode ?? "belum_terdata";
        if (!selectedGaransi.includes(kode)) return false;
      }

      if (userStateFilter === "ada" && !d.user) {
        return false;
      }
      if (
        userStateFilter === "kosong_ada_terakhir" &&
        (d.user || !d.lastUser)
      ) {
        return false;
      }
      if (userStateFilter === "belum_pernah" && (d.user || d.lastUser)) {
        return false;
      }

      if (onlyOver3Years) {
        if (!d.tglBeli) return false;
        if (new Date(d.tglBeli) > batasTigaTahun) return false;
      }

      return true;
    });
  }, [
    devices,
    garansiById,
    search,
    selectedCompanies,
    selectedBranches,
    selectedTypes,
    selectedStatuses,
    selectedGaransi,
    userStateFilter,
    onlyOver3Years,
  ]);

  const sortedDevices = useMemo(() => {
    const copy = [...filteredDevices];
    const dir = sortDir === "asc" ? 1 : -1;

    copy.sort((a, b) => {
      if (sortField === "nama") {
        return a.nama.localeCompare(b.nama, "id") * dir;
      }
      if (sortField === "jenis") {
        return (
          (a.type?.nama ?? "").localeCompare(b.type?.nama ?? "", "id") * dir
        );
      }
      if (sortField === "status") {
        return a.status.localeCompare(b.status, "id") * dir;
      }
      if (sortField === "penempatan") {
        const userA = a.user?.nama ?? a.lastUser?.nama ?? "";
        const userB = b.user?.nama ?? b.lastUser?.nama ?? "";
        if (!userA && userB) return 1;
        if (userA && !userB) return -1;
        const penA = `${userA} ${a.company?.nama ?? ""} ${a.branch?.nama ?? ""}`.trim();
        const penB = `${userB} ${b.company?.nama ?? ""} ${b.branch?.nama ?? ""}`.trim();
        return penA.localeCompare(penB, "id") * dir;
      }
      if (sortField === "usia") {
        if (!a.tglBeli && !b.tglBeli) return 0;
        if (!a.tglBeli) return 1;
        if (!b.tglBeli) return -1;
        return (
          (new Date(b.tglBeli).getTime() - new Date(a.tglBeli).getTime()) * dir
        );
      }
      if (sortField === "garansi") {
        const gA = garansiById?.get(a.id);
        const gB = garansiById?.get(b.id);
        const sisaA = gA?.sisaHari ?? null;
        const sisaB = gB?.sisaHari ?? null;

        if (sisaA === null && sisaB === null) {
          const rankNull = (kode?: string) => {
            if (kode === "expired") return 0;
            if (kode === "tidak_bergaransi") return 1;
            return 2;
          };
          const rDiff = rankNull(gA?.kode) - rankNull(gB?.kode);
          if (rDiff !== 0) return rDiff;
          return a.nama.localeCompare(b.nama, "id");
        }
        if (sisaA === null) return 1;
        if (sisaB === null) return -1;

        if (sisaA !== sisaB) return (sisaA - sisaB) * dir;
        return a.nama.localeCompare(b.nama, "id");
      }
      return 0;
    });

    return copy;
  }, [filteredDevices, garansiById, sortField, sortDir]);

  const totalItems = sortedDevices.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(page, totalPages);

  const paginatedDevices = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return sortedDevices.slice(start, start + pageSize);
  }, [sortedDevices, safePage, pageSize]);

  function handleSort(field: SortField) {
    if (sortField === field) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("asc");
    }
    setPage(1);
  }

  return (
    <div className="space-y-3">
      {/* ================= FLOATING TOAST NOTIFIKASI ================= */}
      {toast && (
        <div
          role={toast.type === "error" ? "alert" : "status"}
          className={
            "fixed right-5 bottom-5 z-[100] flex max-w-md items-start gap-3 rounded-2xl border bg-white px-4 py-3.5 shadow-2xl transition-all " +
            (toast.type === "error"
              ? "border-red-200 ring-1 ring-red-100"
              : "border-emerald-200 ring-1 ring-emerald-100")
          }
        >
          {toast.type === "error" ? (
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          )}
          <div className="min-w-0 flex-1 text-sm">
            <p
              className={
                "font-semibold " +
                (toast.type === "error" ? "text-red-700" : "text-emerald-700")
              }
            >
              {toast.type === "error" ? "Tindakan Ditolak" : "Berhasil"}
            </p>
            <p className="mt-0.5 leading-snug text-slate-700">
              {toast.message}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Tutup notifikasi"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* ================= FILTER SLICER DROPDOWN CARD ================= */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        {/* Header Bar Filter */}
        <div
          className={
            "flex items-center justify-between gap-2 bg-slate-50/80 px-4 py-2.5 " +
            (isFilterOpen ? "border-b border-slate-200" : "")
          }
        >
          <button
            type="button"
            aria-expanded={isFilterOpen}
            onClick={() => setIsFilterOpen((prev) => !prev)}
            className="flex flex-1 items-center justify-between gap-2 text-left cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-3.5 w-3.5 text-indigo-600" />
              <span className="text-xs font-semibold tracking-wider text-slate-600 uppercase">
                Filter Perangkat
              </span>
              {activeFilterCount > 0 && (
                <span className="inline-flex items-center rounded-full bg-indigo-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                  {activeFilterCount} aktif
                </span>
              )}
            </div>

            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-indigo-600">
              <span>{isFilterOpen ? "Tutup" : "Tampilkan"}</span>
              <ChevronDown
                className={`h-4 w-4 text-slate-500 transition-transform duration-200 ${
                  isFilterOpen ? "rotate-180" : ""
                }`}
              />
            </span>
          </button>

          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="ml-2 inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              Reset Filter
            </button>
          )}
        </div>

        {/* Isi Dropdown: 5 Kolom Sejajar */}
        {isFilterOpen && (
          <div className="grid grid-cols-1 divide-y divide-slate-200 lg:grid-cols-12 lg:divide-x lg:divide-y-0">
            {/* Kolom 1: Perusahaan */}
            <div className="flex flex-col p-3 lg:col-span-2">
              <div className="mb-2 border-b border-slate-100 pb-1.5 text-center text-xs font-semibold text-slate-700">
                Perusahaan
              </div>
              <div className="flex max-h-60 flex-col gap-1.5 overflow-y-auto pr-1">
                {companies.map((c) => (
                  <SlicerButton
                    key={c.id}
                    label={c.nama.replace(/^PT\.?\s*/i, "")}
                    active={selectedCompanies.includes(c.id)}
                    onClick={() => handleToggleCompany(c.id)}
                  />
                ))}
              </div>
            </div>

            {/* Kolom 2: Cabang (2 Sub-Kolom + Search + Scroll) */}
            <div className="flex flex-col p-3 lg:col-span-3">
              <div className="mb-2 flex items-center justify-center gap-1.5 border-b border-slate-100 pb-1.5 text-center">
                <span className="text-xs font-semibold text-slate-700">
                  Cabang
                </span>
                {(selectedCompanies.length > 0 || branchSearch.trim()) && (
                  <span className="text-[11px] text-slate-400">
                    ({displayedBranches.length})
                  </span>
                )}
              </div>

              <div className="relative mb-2">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={branchSearch}
                  onChange={(e) => setBranchSearch(e.target.value)}
                  placeholder="Ketik nama cabang..."
                  className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pr-7 pl-8 text-xs text-slate-700 outline-none transition-colors placeholder:text-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/15"
                />
                {branchSearch && (
                  <button
                    type="button"
                    onClick={() => setBranchSearch("")}
                    aria-label="Hapus pencarian cabang"
                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>

              {displayedBranches.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">
                  Cabang tidak ditemukan
                </p>
              ) : (
                <div className="grid max-h-52 grid-cols-2 gap-1.5 overflow-y-auto pr-1">
                  {displayedBranches.map((b) => (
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

            {/* Kolom 3: Jenis */}
            <div className="flex flex-col p-3 lg:col-span-2">
              <div className="mb-2 border-b border-slate-100 pb-1.5 text-center text-xs font-semibold text-slate-700">
                Jenis
              </div>
              <div className="flex max-h-60 flex-col gap-1.5 overflow-y-auto pr-1">
                {deviceTypes.map((dt) => (
                  <SlicerButton
                    key={dt.id}
                    label={dt.nama}
                    active={selectedTypes.includes(dt.id)}
                    onClick={() => {
                      setSelectedTypes((prev) => toggleNumber(prev, dt.id));
                      setPage(1);
                    }}
                  />
                ))}
              </div>
            </div>

            {/* Kolom 4: Status */}
            <div className="flex flex-col p-3 lg:col-span-2">
              <div className="mb-2 border-b border-slate-100 pb-1.5 text-center text-xs font-semibold text-slate-700">
                Status
              </div>
              <div className="flex flex-col gap-1.5">
                {STATUS_OPTIONS.map((st) => (
                  <SlicerButton
                    key={st}
                    label={st}
                    active={selectedStatuses.includes(st)}
                    onClick={() => {
                      setSelectedStatuses((prev) => toggleString(prev, st));
                      setPage(1);
                    }}
                  />
                ))}
              </div>
            </div>

            {/* Kolom 5 (Paling Kanan): Parameter Pengguna & Usia */}
            <div className="flex flex-col justify-between p-3 lg:col-span-3">
              <div>
                <div className="mb-2 border-b border-slate-100 pb-1.5 text-center text-xs font-semibold text-slate-700">
                  Parameter Pengguna
                </div>
                <div className="flex flex-col gap-1.5">
                  {USER_STATE_OPTIONS.map((opt) => (
                    <SlicerButton
                      key={opt.value}
                      label={opt.label}
                      active={userStateFilter === opt.value}
                      onClick={() => {
                        setUserStateFilter((prev) =>
                          prev === opt.value ? "" : opt.value,
                        );
                        setPage(1);
                      }}
                    />
                  ))}
                </div>
              </div>

              <div className="mt-3 border-t border-slate-100 pt-2.5">
                <p className="mb-1.5 text-center text-[11px] font-semibold text-slate-500">
                  Usia Perangkat
                </p>
                <SlicerButton
                  label="Di atas 3 Tahun (> 3 Thn)"
                  active={onlyOver3Years}
                  onClick={() => {
                    setOnlyOver3Years((prev) => !prev);
                    setPage(1);
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Baris Filter Status Garansi */}
        {isFilterOpen && (
          <div className="border-t border-slate-200 bg-slate-50/40 p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">
                Status Garansi
              </span>
              {selectedGaransi.length > 0 && (
                <span className="text-[11px] font-medium text-indigo-600">
                  {selectedGaransi.length} dipilih
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-5">
              {GARANSI_OPTIONS.map((opt) => (
                <SlicerButton
                  key={opt.value}
                  label={opt.label}
                  active={selectedGaransi.includes(opt.value)}
                  onClick={() => {
                    setSelectedGaransi((prev) =>
                      prev.includes(opt.value)
                        ? prev.filter((x) => x !== opt.value)
                        : [...prev, opt.value],
                    );
                    setPage(1);
                  }}
                />
              ))}
            </div>
          </div>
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
            placeholder="Cari nama, merk, serial, atau pengguna..."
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

        {isAdmin && (
          <FormDevice
            deviceTypes={deviceTypes}
            companies={companies}
            branches={branches}
            users={users}
          />
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500">
          Menampilkan{" "}
          <span className="font-medium text-slate-700">
            {paginatedDevices.length}
          </span>{" "}
          dari <span className="font-medium text-slate-700">{totalItems}</span>{" "}
          perangkat (total {devices.length}).
        </p>

        <ExportDeviceButton
          filteredDevices={sortedDevices}
          deviceTypes={deviceTypes}
          companies={companies}
          branches={branches}
          users={users}
          hasActiveFilter={activeFilterCount > 0 || search.trim().length > 0}
          onNotify={handleNotify}
        />
      </div>

      {/* ================= TABEL PERANGKAT ================= */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-left text-xs font-semibold text-slate-600">
              <tr>
                <th className="w-12 px-4 py-3">No</th>
                <th className="w-[320px] max-w-[320px] px-4 py-3">
                  <SortButton
                    label="Perangkat"
                    active={sortField === "nama"}
                    dir={sortDir}
                    onClick={() => handleSort("nama")}
                  />
                </th>
                <th className="w-28 px-4 py-3">
                  <SortButton
                    label="Jenis"
                    active={sortField === "jenis"}
                    dir={sortDir}
                    onClick={() => handleSort("jenis")}
                  />
                </th>
                <th className="w-28 px-4 py-3">
                  <SortButton
                    label="Usia"
                    active={sortField === "usia"}
                    dir={sortDir}
                    onClick={() => handleSort("usia")}
                  />
                </th>
                <th className="w-40 px-4 py-3">
                  <SortButton
                    label="Garansi"
                    active={sortField === "garansi"}
                    dir={sortDir}
                    onClick={() => handleSort("garansi")}
                  />
                </th>
                <th className="w-28 px-4 py-3">
                  <SortButton
                    label="Status"
                    active={sortField === "status"}
                    dir={sortDir}
                    onClick={() => handleSort("status")}
                  />
                </th>
                <th className="w-56 px-4 py-3">
                  <SortButton
                    label="Pengguna / Penempatan"
                    active={sortField === "penempatan"}
                    dir={sortDir}
                    onClick={() => handleSort("penempatan")}
                  />
                </th>
                <th className="w-28 px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {paginatedDevices.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-12 text-center text-sm text-slate-400"
                  >
                    Tidak ada perangkat yang sesuai dengan filter atau
                    pencarian.
                  </td>
                </tr>
              ) : (
                paginatedDevices.map((device, idx) => (
                  <BarisDevice
                    key={device.id}
                    device={device}
                    index={(safePage - 1) * pageSize + idx}
                    deviceTypes={deviceTypes}
                    companies={companies}
                    branches={branches}
                    users={users}
                    autoEditId={autoEditId}
                    detailQuery={detailQuery}
                    isAdmin={isAdmin}
                    onNotify={handleNotify}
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
      className="inline-flex items-center gap-1 text-left font-semibold text-slate-600 hover:text-indigo-600 cursor-pointer"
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
