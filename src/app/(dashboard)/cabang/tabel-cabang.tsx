// src/app/(dashboard)/cabang/tabel-cabang.tsx
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Search, X } from "lucide-react";
import { BarisCabang } from "./baris-cabang";
import { FilterDropdown } from "@/components/filter-dropdown";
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

type SortField = "nama" | "kota" | "perusahaan";
type SortDir = "asc" | "desc";

export function TabelCabang({
  branches,
  companies,
  isAdmin = false,
}: {
  branches: BranchRow[];
  companies: Company[];
  isAdmin?: boolean;
}) {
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

  const [cari, setCari] = useState("");
  const [selectedCompanies, setSelectedCompanies] = useState<number[]>([]);
  const [selectedKota, setSelectedKota] = useState<string[]>([]);
  const [sortField, setSortField] = useState<SortField>("nama");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const kotaList = useMemo(
    () =>
      Array.from(
        new Set(
          branches
            .map((branch) => branch.kota)
            .filter((value): value is string => Boolean(value)),
        ),
      ).sort((a, b) => a.localeCompare(b, "id")),
    [branches],
  );

  function toggleCompany(id: number) {
    setSelectedCompanies((previous) =>
      previous.includes(id)
        ? previous.filter((companyId) => companyId !== id)
        : [...previous, id],
    );
    setPage(1);
  }

  function toggleKota(name: string) {
    setSelectedKota((previous) =>
      previous.includes(name)
        ? previous.filter((kota) => kota !== name)
        : [...previous, name],
    );
    setPage(1);
  }

  function resetFilter() {
    setSelectedCompanies([]);
    setSelectedKota([]);
    setPage(1);
  }

  function toggleSort(field: SortField) {
    if (sortField === field) {
      setSortDir((direction) => (direction === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("asc");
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

      if (
        selectedKota.length > 0 &&
        !selectedKota.includes(branch.kota ?? "")
      ) {
        return false;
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
      }

      if (sortField === "kota") {
        comparison = (first.kota ?? "").localeCompare(second.kota ?? "", "id");
      }

      if (sortField === "perusahaan") {
        comparison = (first.company?.nama ?? "").localeCompare(
          second.company?.nama ?? "",
          "id",
        );
      }

      return sortDir === "asc" ? comparison : -comparison;
    });
  }, [branches, cari, selectedCompanies, selectedKota, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const activeCount = selectedCompanies.length + selectedKota.length;
  const inputClass =
    "rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500";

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

      <div className="mb-3 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={cari}
            onChange={(event) => {
              setCari(event.target.value);
              setPage(1);
            }}
            placeholder="Cari nama cabang, kota, perusahaan..."
            className={`${inputClass} w-full pl-9`}
          />
        </div>

        <FilterDropdown
          activeCount={activeCount}
          onReset={resetFilter}
          sections={[
            {
              title: "Perusahaan",
              options: companies.map((company) => ({
                key: String(company.id),
                label: company.nama,
                checked: selectedCompanies.includes(company.id),
                onToggle: () => toggleCompany(company.id),
              })),
            },
            {
              title: "Kota",
              options: kotaList.map((kota) => ({
                key: kota,
                label: kota,
                checked: selectedKota.includes(kota),
                onToggle: () => toggleKota(kota),
              })),
            },
          ]}
        />
      </div>

      <p className="mb-2 text-xs text-slate-400">
        Menampilkan {paged.length} dari {filtered.length} cabang (total{" "}
        {branches.length}).
      </p>

      <div className="rounded-xl border border-slate-200 bg-white">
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
                <th className="px-4 py-3 text-center">User</th>
                <th className="px-4 py-3 text-center">Devices</th>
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
                    Tidak ada cabang yang cocok.
                  </td>
                </tr>
              ) : (
                paged.map((branch, index) => (
                  <BarisCabang
                    key={branch.id}
                    branch={branch}
                    nomor={(safePage - 1) * pageSize + index + 1}
                    companies={companies}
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
}: {
  label: string;
  field: SortField;
  sortField: SortField;
  sortDir: SortDir;
  onClick: (field: SortField) => void;
}) {
  const active = sortField === field;

  return (
    <button
      type="button"
      onClick={() => onClick(field)}
      className="inline-flex items-center gap-1 hover:text-slate-800"
    >
      {label}{" "}
      <span className={active ? "text-indigo-600" : "text-slate-300"}>
        {active ? (sortDir === "asc" ? "↑" : "↓") : "↕"}
      </span>
    </button>
  );
}
