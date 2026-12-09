// src/app/(dashboard)/jenis-devices/[id]/daftar-device-jenis.tsx
"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { PaginationBar } from "@/components/pagination-bar";
import {
  MonitorSmartphone,
  Search,
  X,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Tag,
  User,
  Building2,
  MapPin,
  ListChecks,
  Calendar,
  Hash,
  FileText,
} from "lucide-react";

export type DeviceItemDetail = {
  id: number;
  nama: string;
  merk: string | null;
  tipe: string | null;
  serialNumber: string | null;
  status: string;
  tglBeli: string | null;
  hargaBeli: number | null;
  keterangan: string | null;
  user: { id: number; nama: string } | null;
  company: { id: number; nama: string } | null;
  branch: { id: number; nama: string } | null;
  attributes: { key: string; value: string | null }[];
};

function statusColor(status: string): string {
  switch (status) {
    case "Aktif":
      return "bg-green-100 text-green-700";
    case "Available":
      return "bg-sky-100 text-sky-700";
    case "Rusak":
      return "bg-orange-100 text-orange-700";
    case "Perbaikan":
      return "bg-amber-100 text-amber-700";
    case "Hilang":
      return "bg-red-100 text-red-700 ring-1 ring-inset ring-red-200";
    default:
      return "bg-slate-100 text-slate-600";
  }
}

function fmtTanggal(iso: string | null): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function DaftarDeviceJenis({
  devices,
  spesifikasi,
}: {
  devices: DeviceItemDetail[];
  spesifikasi: string[];
}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("SEMUA");
  const [expandedIds, setExpandedIds] = useState<number[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const listRef = useRef<HTMLDivElement>(null);

  function toggleExpand(id: number) {
    setExpandedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  const filteredDevices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return devices.filter((d) => {
      if (statusFilter === "AKTIF" && d.status !== "Aktif") return false;
      if (statusFilter === "AVAILABLE" && d.status !== "Available") return false;
      if (
        statusFilter === "BERMASALAH" &&
        !["Rusak", "Perbaikan", "Hilang"].includes(d.status)
      ) {
        return false;
      }
      if (
        statusFilter === "NONAKTIF" &&
        !["Tidak dipakai", "Dihibahkan"].includes(d.status)
      ) {
        return false;
      }

      if (!q) return true;

      const haystack = [
        d.nama,
        d.merk,
        d.tipe,
        d.serialNumber,
        d.status,
        d.user?.nama,
        d.company?.nama,
        d.branch?.nama,
        d.keterangan,
        ...d.attributes.map((a) => `${a.key} ${a.value ?? ""}`),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [devices, search, statusFilter]);

  const totalItems = filteredDevices.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(page, totalPages);

  const paginatedDevices = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredDevices.slice(start, start + pageSize);
  }, [filteredDevices, safePage, pageSize]);

  function handlePageChange(nextPage: number) {
    setPage(nextPage);
    listRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <MonitorSmartphone className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-semibold text-slate-800">
              Daftar Perangkat{" "}
              <span className="text-sm font-normal text-slate-400">
                ({filteredDevices.length} dari {devices.length})
              </span>
            </h2>
            <p className="text-xs text-slate-400">
              Klik kartu perangkat untuk melihat isi spesifikasi lengkap atau buka
              halaman detail perangkat
            </p>
          </div>
        </div>

        {/* Filter Status Cepat */}
        <div className="flex flex-wrap gap-1.5">
          {[
            { key: "SEMUA", label: "Semua" },
            { key: "AKTIF", label: "Aktif" },
            { key: "AVAILABLE", label: "Available" },
            { key: "BERMASALAH", label: "Rusak / Perbaikan" },
            { key: "NONAKTIF", label: "Tidak Dipakai" },
          ].map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setStatusFilter(tab.key);
                  handlePageChange(1);
                }}
                className={
                  "rounded-lg px-2.5 py-1.5 text-xs font-medium transition cursor-pointer " +
                  (active
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200")
                }
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Pencarian Perangkat */}
      <div className="relative mb-4">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            handlePageChange(1);
          }}
          placeholder="Cari nama perangkat, merk, SN, pengguna, lokasi, atau spesifikasi..."
          className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pr-9 pl-10 text-sm text-slate-700 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
        />
        {search && (
          <button
            type="button"
            onClick={() => {
              setSearch("");
              handlePageChange(1);
            }}
            className="absolute top-1/2 right-3 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {filteredDevices.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-400">
          {devices.length === 0
            ? "Belum ada perangkat yang terdaftar pada jenis ini."
            : "Tidak ada perangkat yang cocok dengan filter atau pencarian."}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-slate-50/40">
          <div
            ref={listRef}
            className="max-h-[34rem] space-y-3 overflow-y-auto p-3"
          >
            {paginatedDevices.map((d) => {
              const isExpanded = expandedIds.includes(d.id);

              // Gabungkan spesifikasi terdaftar dengan atribut tersimpan pada device
              const orderedKeys = Array.from(
                new Set([
                  ...spesifikasi,
                  ...d.attributes.map((a) => a.key),
                ]),
              );
              const attrMap = new Map(
                d.attributes.map((a) => [a.key, a.value ?? ""]),
              );

              return (
                <div
                  key={d.id}
                  className={
                    "overflow-hidden rounded-xl border transition-all " +
                    (isExpanded
                      ? "border-indigo-200 bg-indigo-50/20 shadow-xs"
                      : "border-slate-200 bg-white hover:border-slate-300")
                  }
                >
                  {/* Header Kartu Device (Klik untuk buka/tutup isi detail inline) */}
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => toggleExpand(d.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        toggleExpand(d.id);
                      }
                    }}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between cursor-pointer select-none"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-800">
                          {d.nama}
                        </span>
                      <span
                        className={
                          "inline-block rounded-full px-2.5 py-0.5 text-[11px] font-medium " +
                          statusColor(d.status)
                        }
                      >
                        {d.status}
                      </span>
                    </div>

                      {(d.merk || d.tipe || d.serialNumber) && (
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500">
                          {(d.merk || d.tipe) && (
                            <span>
                              {[d.merk, d.tipe].filter(Boolean).join(" · ")}
                            </span>
                          )}
                          {d.serialNumber && (
                            <span className="font-mono text-slate-500">
                              SN: {d.serialNumber}
                            </span>
                          )}
                        </div>
                      )}
                      <div className="mt-1.5 space-y-0.5 text-xs">
                        <p className="inline-flex items-center gap-1">
                          <User className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          {d.user ? (
                            <span className="font-bold text-slate-800">
                              {d.user.nama}
                            </span>
                          ) : (
                            <span className="italic text-slate-400">
                              Belum ada pengguna
                            </span>
                          )}
                        </p>
                        {(d.company || d.branch) && (
                          <p className="flex items-center gap-1 text-slate-500">
                            <Building2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                            <span>
                              {[d.company?.nama, d.branch?.nama]
                                .filter(Boolean)
                                .join(" · ")}
                            </span>
                          </p>
                        )}
                      </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
                    <Link
                      href={`/devices/${d.id}`}
                      onClick={(e) => e.stopPropagation()}
                      title="Buka halaman detail perangkat"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                    >
                      <span>Buka Device</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>

                    <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-600">
                      <span>{isExpanded ? "Tutup Isi" : "Lihat Isi"}</span>
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </span>
                  </div>
                </div>

                {/* Isi Detail Perangkat (Inline Expandable) */}
                {isExpanded && (
                  <div className="border-t border-slate-200/80 bg-white px-4 py-4">
                    <div className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                      <DetailItem
                        icon={Hash}
                        label="Serial Number"
                        value={d.serialNumber || "-"}
                        mono
                      />
                      <DetailItem
                        icon={User}
                        label="Pengguna Saat Ini"
                        value={d.user?.nama || "Belum ada"}
                      />
                      <DetailItem
                        icon={Building2}
                        label="Perusahaan"
                        value={d.company?.nama || "-"}
                      />
                      <DetailItem
                        icon={MapPin}
                        label="Cabang"
                        value={d.branch?.nama || "-"}
                      />
                      <DetailItem
                        icon={Calendar}
                        label="Tanggal Beli"
                        value={fmtTanggal(d.tglBeli)}
                      />
                      <DetailItem
                        icon={Tag}
                        label="Harga Beli"
                        value={
                          d.hargaBeli !== null
                            ? `Rp ${d.hargaBeli.toLocaleString("id-ID")}`
                            : "-"
                        }
                      />
                      <div className="sm:col-span-2">
                        <DetailItem
                          icon={FileText}
                          label="Keterangan"
                          value={d.keterangan || "-"}
                        />
                      </div>
                    </div>

                    {/* Spesifikasi Teknis Perangkat */}
                    <div className="mt-4 border-t border-slate-100 pt-3">
                      <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                        <ListChecks className="h-4 w-4 text-indigo-500" />
                        <span>Spesifikasi & Atribut Perangkat</span>
                      </div>

                      {orderedKeys.length === 0 ? (
                        <p className="text-xs text-slate-400">
                          Tidak ada data spesifikasi pada perangkat ini.
                        </p>
                      ) : (
                        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                          {orderedKeys.map((key) => {
                            const val = attrMap.get(key);
                            return (
                              <div
                                key={key}
                                className="rounded-lg border border-slate-100 bg-slate-50/80 px-3 py-2"
                              >
                                <p className="text-[11px] text-slate-400">
                                  {key}
                                </p>
                                <p className="mt-0.5 text-xs font-semibold text-slate-800">
                                  {val && val.trim() ? val : "-"}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          </div>

          <div className="bg-white">
            <PaginationBar
              page={safePage}
              totalPages={totalPages}
              totalItems={totalItems}
              pageSize={pageSize}
              onPageChange={handlePageChange}
              onPageSizeChange={(size) => {
                setPageSize(size);
                handlePageChange(1);
              }}
              pageSizeOptions={[10, 25, 50, 100]}
            />
          </div>
        </div>
      )}
    </section>
  );
}

function DetailItem({
  icon: Icon,
  label,
  value,
  mono,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="rounded-lg bg-slate-50 px-3 py-2">
      <p className="flex items-center gap-1 text-[11px] text-slate-400">
        <Icon className="h-3 w-3" />
        <span>{label}</span>
      </p>
      <p
        className={
          "mt-0.5 font-medium text-slate-800 " + (mono ? "font-mono" : "")
        }
      >
        {value}
      </p>
    </div>
  );
}
