// src/app/(dashboard)/cabang/tabel-cabang.tsx
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { BarisCabang } from "./baris-cabang";
import { FormCabang } from "./form-cabang";
import { PaginationBar } from "@/components/pagination-bar";

type Company = {
  id: number;
  nama: string;
};

type BranchRow = {
  id: number;
  nama: string;
  kota: string | null;
  companyId: number | null;
  company: { nama: string } | null;
  user: number;
  device: number;
};

type SortField = "nama" | "kota" | "perusahaan" | "user" | "device";
type SortDir = "asc" | "desc";

const VALID_SORT_FIELDS: SortField[] = [
  "nama",
  "kota",
  "perusahaan",
  "user",
  "device",
];
const VALID_PAGE_SIZES = [10, 25, 50, 100];
const TANPA_KOTA_KEY = "__TANPA_KOTA__";

function parsePositiveInt(raw: string | null, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function parseIntList(values: string[]): number[] {
  const result = new Set<number>();
  for (const val of values) {
    for (const part of val.split(",")) {
      const num = Number(part.trim());
      if (Number.isInteger(num) && num > 0) {
        result.add(num);
      }
    }
  }
  return Array.from(result);
}

export function TabelCabang({
  branches,
  companies,
  isAdmin = false,
}: {
  branches: BranchRow[];
  companies: Company[];
  isAdmin?: boolean;
}) {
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

  // Inisialisasi state dari URL
  const initialSortRaw = searchParams.get("sort");
  const initialSort: SortField = VALID_SORT_FIELDS.includes(
    initialSortRaw as SortField,
  )
    ? (initialSortRaw as SortField)
    : "nama";
  const initialDir: SortDir =
    searchParams.get("dir") === "desc" ? "desc" : "asc";
  const initialSizeRaw = parsePositiveInt(searchParams.get("size"), 10);
  const initialSize = VALID_PAGE_SIZES.includes(initialSizeRaw)
    ? initialSizeRaw
    : 10;

  const [filterOpen, setFilterOpen] = useState(true);
  const [cariKota, setCariKota] = useState("");

  const [cari, setCari] = useState(() => searchParams.get("q") ?? "");
  const [debouncedCari, setDebouncedCari] = useState(
    () => searchParams.get("q") ?? "",
  );
  const [selectedCompanies, setSelectedCompanies] = useState<number[]>(() =>
    parseIntList(searchParams.getAll("company")),
  );
  const [selectedKota, setSelectedKota] = useState<string[]>(() =>
    searchParams
      .getAll("kota")
      .map((k) => k.trim())
      .filter(Boolean),
  );
  const [sortField, setSortField] = useState<SortField>(initialSort);
  const [sortDir, setSortDir] = useState<SortDir>(initialDir);
  const [page, setPage] = useState<number>(() =>
    parsePositiveInt(searchParams.get("page"), 1),
  );
  const [pageSize, setPageSize] = useState<number>(initialSize);

  const autoEditRaw = parsePositiveInt(searchParams.get("edit"), 0);
  const autoEditId = autoEditRaw > 0 ? autoEditRaw : null;

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedCari(cari);
    }, 300);
    return () => clearTimeout(timer);
  }, [cari]);

  // Sinkronkan filter ke query string URL
  const isFirstRender = useRef(true);
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    const params = new URLSearchParams();
    const trimmedQ = debouncedCari.trim();
    if (trimmedQ) params.set("q", trimmedQ);

    for (const cid of selectedCompanies) {
      params.append("company", String(cid));
    }
    for (const kota of selectedKota) {
      params.append("kota", kota);
    }

    if (sortField !== "nama") params.set("sort", sortField);
    if (sortDir !== "asc") params.set("dir", sortDir);
    if (page > 1) params.set("page", String(page));
    if (pageSize !== 10) params.set("size", String(pageSize));
    if (autoEditId) params.set("edit", String(autoEditId));

    const nextQuery = params.toString();
    const currentQuery = searchParams.toString();
    if (nextQuery !== currentQuery) {
      router.replace(nextQuery ? `${pathname}?${nextQuery}` : pathname, {
        scroll: false,
      });
    }
  }, [
    debouncedCari,
    selectedCompanies,
    selectedKota,
    sortField,
    sortDir,
    page,
    pageSize,
    autoEditId,
    pathname,
    router,
    searchParams,
  ]);

  // Daftar kota (otomatis menyesuaikan perusahaan yang dipilih + filter pencarian mini)
  const kotaOptions = useMemo(() => {
    const relevantBranches =
      selectedCompanies.length > 0
        ? branches.filter((b) => selectedCompanies.includes(b.companyId ?? -1))
        : branches;

    const keySet = new Set<string>();
    for (const b of relevantBranches) {
      keySet.add(b.kota?.trim() ? b.kota.trim() : TANPA_KOTA_KEY);
    }
    for (const k of selectedKota) {
      keySet.add(k);
    }

    const qKota = cariKota.trim().toLowerCase();

    return Array.from(keySet)
      .map((key) => ({
        key,
        label: key === TANPA_KOTA_KEY ? "Tanpa Kota" : key,
      }))
      .filter((item) => !qKota || item.label.toLowerCase().includes(qKota))
      .sort((a, b) => {
        if (a.key === TANPA_KOTA_KEY) return 1;
        if (b.key === TANPA_KOTA_KEY) return -1;
        return a.label.localeCompare(b.label, "id");
      });
  }, [branches, selectedCompanies, selectedKota, cariKota]);

  function toggleCompany(id: number) {
    setSelectedCompanies((prev) =>
      prev.includes(id) ? prev.filter((cid) => cid !== id) : [...prev, id],
    );
    setPage(1);
  }

  function toggleKota(key: string) {
    setSelectedKota((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
    setPage(1);
  }

  function resetSemuaFilter() {
    setCari("");
    setDebouncedCari("");
    setCariKota("");
    setSelectedCompanies([]);
    setSelectedKota([]);
    setPage(1);
  }

  function toggleSort(field: SortField) {
    if (sortField === field) {
      setSortDir((direction) => (direction === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir(field === "user" || field === "device" ? "desc" : "asc");
    }
    setPage(1);
  }

  const filtered = useMemo(() => {
    const keyword = cari.trim().toLowerCase();

    const data = branches.filter((branch) => {
      if (
        selectedCompanies.length > 0 &&
        !selectedCompanies.includes(branch.companyId ?? -1)
      ) {
        return false;
      }

      if (selectedKota.length > 0) {
        const kotaKey = branch.kota?.trim()
          ? branch.kota.trim()
          : TANPA_KOTA_KEY;
        if (!selectedKota.includes(kotaKey)) {
          return false;
        }
      }

      if (!keyword) return true;

      return [branch.nama, branch.kota, branch.company?.nama]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(keyword);
    });

    return [...data].sort((first, second) => {
      let comparison = 0;

      if (sortField === "nama") {
        comparison = first.nama.localeCompare(second.nama, "id");
      } else if (sortField === "kota") {
        comparison = (first.kota ?? "").localeCompare(second.kota ?? "", "id");
      } else if (sortField === "perusahaan") {
        comparison = (first.company?.nama ?? "").localeCompare(
          second.company?.nama ?? "",
          "id",
        );
      } else if (sortField === "user") {
        comparison = first.user - second.user;
      } else if (sortField === "device") {
        comparison = first.device - second.device;
      }

      return sortDir === "asc" ? comparison : -comparison;
    });
  }, [branches, cari, selectedCompanies, selectedKota, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const slicerActiveCount = selectedCompanies.length + selectedKota.length;
  const hasAnyFilter = slicerActiveCount > 0 || cari.trim().length > 0;

  return (
    <div>
      {/* Floating Toast Notifikasi */}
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

      {/* Panel Slicer FILTER CABANG (2 Parameter: Perusahaan & Kota) */}
      <div className="mb-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
            <span className="text-xs font-bold tracking-wider text-slate-700 uppercase">
              FILTER CABANG
            </span>
            {slicerActiveCount > 0 && (
              <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                {slicerActiveCount} aktif
              </span>
            )}
            {hasAnyFilter && (
              <button
                type="button"
                onClick={resetSemuaFilter}
                className="ml-1 inline-flex items-center gap-1 text-xs font-medium text-rose-600 hover:text-rose-700 hover:underline cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setFilterOpen((prev) => !prev)}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 transition-colors hover:text-slate-800 cursor-pointer"
          >
            <span>{filterOpen ? "Tutup" : "Buka"}</span>
            {filterOpen ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        {filterOpen && (
          <div className="grid grid-cols-1 divide-y divide-slate-200 border-t border-slate-200 lg:grid-cols-12 lg:divide-x lg:divide-y-0">
            {/* Kolom 1: Perusahaan */}
            <div className="p-4 lg:col-span-5">
              <h3 className="mb-3 text-center text-xs font-bold text-slate-700">
                Perusahaan
              </h3>
              <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                {companies.length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-400">
                    Tidak ada perusahaan.
                  </p>
                ) : (
                  companies.map((company) => {
                    const active = selectedCompanies.includes(company.id);
                    return (
                      <button
                        key={company.id}
                        type="button"
                        onClick={() => toggleCompany(company.id)}
                        title={company.nama}
                        className={
                          "w-full truncate rounded-xl border px-3.5 py-2 text-left text-xs transition-all cursor-pointer " +
                          (active
                            ? "border-indigo-600 bg-indigo-50 font-semibold text-indigo-700 shadow-2xs"
                            : "border-slate-200 bg-white font-medium text-slate-700 hover:border-indigo-300 hover:bg-slate-50")
                        }
                      >
                        {company.nama}
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Kolom 2: Kota */}
            <div className="p-4 lg:col-span-7">
              <h3 className="mb-3 text-center text-xs font-bold text-slate-700">
                Kota
              </h3>

              <div className="relative mb-2.5">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={cariKota}
                  onChange={(e) => setCariKota(e.target.value)}
                  placeholder="Ketik nama kota..."
                  className="w-full rounded-xl border border-slate-200 bg-white py-1.5 pl-8 pr-7 text-xs text-slate-700 outline-none transition-colors placeholder:text-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/15"
                />
                {cariKota && (
                  <button
                    type="button"
                    onClick={() => setCariKota("")}
                    aria-label="Hapus pencarian kota"
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>

              {kotaOptions.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">
                  Kota tidak ditemukan.
                </p>
              ) : (
                <div className="grid max-h-44 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3">
                  {kotaOptions.map((kota) => {
                    const active = selectedKota.includes(kota.key);
                    return (
                      <button
                        key={kota.key}
                        type="button"
                        onClick={() => toggleKota(kota.key)}
                        title={kota.label}
                        className={
                          "truncate rounded-xl border px-3 py-2 text-left text-xs transition-all cursor-pointer " +
                          (active
                            ? "border-indigo-600 bg-indigo-50 font-semibold text-indigo-700 shadow-2xs"
                            : "border-slate-200 bg-white font-medium text-slate-700 hover:border-indigo-300 hover:bg-slate-50")
                        }
                      >
                        {kota.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Search Bar + Tombol Tambah di Bawah Panel Filter */}
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={cari}
            onChange={(event) => {
              setCari(event.target.value);
              setPage(1);
            }}
            placeholder="Cari nama cabang, kota, perusahaan..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-9 text-sm text-slate-800 shadow-2xs outline-none transition-colors placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
          />
          {cari && (
            <button
              type="button"
              onClick={() => {
                setCari("");
                setDebouncedCari("");
                setPage(1);
              }}
              aria-label="Hapus pencarian"
              title="Hapus pencarian"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {isAdmin && <FormCabang companies={companies} />}
      </div>

      <p className="mb-2 text-xs text-slate-400">
        Menampilkan {paged.length} dari {filtered.length} cabang (total{" "}
        {branches.length}).
      </p>

      <div className="rounded-xl border border-slate-200 bg-white shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] table-fixed text-sm">
            <colgroup>
              <col className="w-14" />
              <col className="w-[18%]" />
              <col className="w-[14%]" />
              <col className="w-[34%]" />
              <col className="w-24" />
              <col className="w-24" />
              <col className="w-32" />
            </colgroup>

            <thead className="bg-slate-50 text-left text-slate-600">
              <tr>
                <th className="px-4 py-3">No</th>
                <th className="px-4 py-3">
                  <SortButton
                    label="Nama Cabang"
                    field="nama"
                    sortField={sortField}
                    sortDir={sortDir}
                    onClick={toggleSort}
                  />
                </th>
                <th className="px-4 py-3">
                  <SortButton
                    label="Kota"
                    field="kota"
                    sortField={sortField}
                    sortDir={sortDir}
                    onClick={toggleSort}
                  />
                </th>
                <th className="px-4 py-3">
                  <SortButton
                    label="Perusahaan"
                    field="perusahaan"
                    sortField={sortField}
                    sortDir={sortDir}
                    onClick={toggleSort}
                  />
                </th>
                <th className="px-4 py-3 text-center">
                  <SortButton
                    label="User"
                    field="user"
                    sortField={sortField}
                    sortDir={sortDir}
                    onClick={toggleSort}
                    center
                  />
                </th>
                <th className="px-4 py-3 text-center">
                  <SortButton
                    label="Devices"
                    field="device"
                    sortField={sortField}
                    sortDir={sortDir}
                    onClick={toggleSort}
                    center
                  />
                </th>
                <th className="px-4 py-3 text-center">Aksi</th>
              </tr>
            </thead>

            <tbody>
              {paged.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-10 text-center text-slate-400"
                  >
                    Tidak ada cabang yang cocok dengan filter saat ini.
                  </td>
                </tr>
              ) : (
                paged.map((branch, index) => (
                  <BarisCabang
                    key={branch.id}
                    branch={branch}
                    nomor={(safePage - 1) * pageSize + index + 1}
                    companies={companies}
                    autoEditId={autoEditId}
                    isAdmin={isAdmin}
                    onNotify={handleNotify}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>

        <PaginationBar
          page={safePage}
          totalPages={totalPages}
          totalItems={filtered.length}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
        />
      </div>
    </div>
  );
}

function SortButton({
  label,
  field,
  sortField,
  sortDir,
  onClick,
  center = false,
}: {
  label: string;
  field: SortField;
  sortField: SortField;
  sortDir: SortDir;
  onClick: (field: SortField) => void;
  center?: boolean;
}) {
  const active = sortField === field;

  return (
    <button
      type="button"
      onClick={() => onClick(field)}
      className={`inline-flex items-center gap-1 hover:text-slate-800 ${
        center ? "justify-center" : ""
      }`}
    >
      {label}{" "}
      <span className={active ? "text-indigo-600" : "text-slate-300"}>
        {active ? (sortDir === "asc" ? "↑" : "↓") : "↕"}
      </span>
    </button>
  );
}
