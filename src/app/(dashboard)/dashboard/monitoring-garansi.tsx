// src/app/(dashboard)/dashboard/monitoring-garansi.tsx
"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  ShieldAlert,
  ShieldX,
  ShieldOff,
  ShieldQuestion,
  Search,
  X,
  ExternalLink,
  ArrowRight,
} from "lucide-react";
import {
  evaluasiGaransi,
  formatTanggalGaransiId,
  type StatusGaransiKode,
} from "@/lib/garansi";
import { BadgeGaransi } from "@/components/badge-garansi";

export type DashboardDeviceGaransi = {
  id: number;
  nama: string;
  kodeInventaris: string | null;
  merk: string | null;
  tipe: string | null;
  serialNumber: string | null;
  status: string;
  tglBeli: string | null;
  tglGaransiMulai: string | null;
  durasiGaransiBulan: number | null;
  tglGaransiBerakhir: string | null;
  jenisGaransi: string | null;
  vendorGaransi: string | null;
  typeNama: string | null;
  companyNama: string | null;
  branchNama: string | null;
  userNama: string | null;
};

type EvaluatedItem = DashboardDeviceGaransi & {
  info: ReturnType<typeof evaluasiGaransi>;
};

const AMBANG_OPTIONS = [30, 60, 90] as const;

const KATEGORI_META: {
  kode: StatusGaransiKode;
  label: string;
  sub: (ambang: number) => string;
  icon: typeof ShieldCheck;
  cardActive: string;
  iconBg: string;
  countColor: string;
  barColor: string;
}[] = [
  {
    kode: "aktif",
    label: "Garansi Aktif",
    sub: (a) => `Sisa > ${a} hari`,
    icon: ShieldCheck,
    cardActive: "border-emerald-300 bg-emerald-50/70 ring-1 ring-emerald-200",
    iconBg: "bg-emerald-100 text-emerald-700",
    countColor: "text-emerald-700",
    barColor: "bg-emerald-500",
  },
  {
    kode: "segera_habis",
    label: "Segera Habis",
    sub: (a) => `1 s/d ${a} hari lagi`,
    icon: ShieldAlert,
    cardActive: "border-amber-300 bg-amber-50/70 ring-1 ring-amber-200",
    iconBg: "bg-amber-100 text-amber-700",
    countColor: "text-amber-700",
    barColor: "bg-amber-400",
  },
  {
    kode: "expired",
    label: "Expired",
    sub: () => "Masa garansi habis",
    icon: ShieldX,
    cardActive: "border-red-300 bg-red-50/70 ring-1 ring-red-200",
    iconBg: "bg-red-100 text-red-700",
    countColor: "text-red-700",
    barColor: "bg-red-500",
  },
  {
    kode: "tidak_bergaransi",
    label: "Tidak Bergaransi",
    sub: () => "Ditandai tanpa garansi",
    icon: ShieldOff,
    cardActive: "border-slate-300 bg-slate-100/80 ring-1 ring-slate-200",
    iconBg: "bg-slate-200/80 text-slate-600",
    countColor: "text-slate-700",
    barColor: "bg-slate-400",
  },
  {
    kode: "belum_terdata",
    label: "Belum Terdata",
    sub: () => "Perlu dilengkapi",
    icon: ShieldQuestion,
    cardActive: "border-indigo-300 bg-indigo-50/60 ring-1 ring-indigo-200",
    iconBg: "bg-slate-100 text-slate-500",
    countColor: "text-slate-600",
    barColor: "bg-slate-200",
  },
];

function urutkanItems(
  kode: StatusGaransiKode,
  items: EvaluatedItem[],
): EvaluatedItem[] {
  const copy = [...items];
  if (kode === "segera_habis" || kode === "aktif") {
    return copy.sort((a, b) => {
      const sa = a.info.sisaHari ?? Number.MAX_SAFE_INTEGER;
      const sb = b.info.sisaHari ?? Number.MAX_SAFE_INTEGER;
      if (sa !== sb) return sa - sb;
      return a.nama.localeCompare(b.nama);
    });
  }
  if (kode === "expired") {
    return copy.sort((a, b) => {
      const sa = a.info.sisaHari ?? Number.MIN_SAFE_INTEGER;
      const sb = b.info.sisaHari ?? Number.MIN_SAFE_INTEGER;
      if (sa !== sb) return sb - sa; // Paling baru habis di atas
      return a.nama.localeCompare(b.nama);
    });
  }
  return copy.sort((a, b) => a.nama.localeCompare(b.nama));
}

export function MonitoringGaransi({
  devices,
}: {
  devices: DashboardDeviceGaransi[];
}) {
  const [ambangHari, setAmbangHari] = useState<(typeof AMBANG_OPTIONS)[number]>(90);
  const [selectedTab, setSelectedTab] = useState<StatusGaransiKode | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [searchModal, setSearchModal] = useState("");

  const grouped = useMemo(() => {
    const map: Record<StatusGaransiKode, EvaluatedItem[]> = {
      aktif: [],
      segera_habis: [],
      expired: [],
      tidak_bergaransi: [],
      belum_terdata: [],
    };

    for (const d of devices) {
      const info = evaluasiGaransi(d, { ambangHari });
      map[info.kode].push({ ...d, info });
    }

    return {
      aktif: urutkanItems("aktif", map.aktif),
      segera_habis: urutkanItems("segera_habis", map.segera_habis),
      expired: urutkanItems("expired", map.expired),
      tidak_bergaransi: urutkanItems("tidak_bergaransi", map.tidak_bergaransi),
      belum_terdata: urutkanItems("belum_terdata", map.belum_terdata),
    };
  }, [devices, ambangHari]);

  // Default tab otomatis memprioritaskan alert yang paling perlu perhatian
  const activeTab: StatusGaransiKode = useMemo(() => {
    if (selectedTab) return selectedTab;
    if (grouped.segera_habis.length > 0) return "segera_habis";
    if (grouped.expired.length > 0) return "expired";
    if (grouped.aktif.length > 0) return "aktif";
    return "belum_terdata";
  }, [selectedTab, grouped]);

  const activeItems = grouped[activeTab];
  const previewItems = activeItems.slice(0, 5);
  const activeMeta = KATEGORI_META.find((m) => m.kode === activeTab)!;

  const total = devices.length;
  const sudahTerdata = total - grouped.belum_terdata.length;
  const persenTerdata = total > 0 ? Math.round((sudahTerdata / total) * 100) : 0;

  const modalFilteredItems = useMemo(() => {
    const q = searchModal.trim().toLowerCase();
    if (!q) return activeItems;
    return activeItems.filter((item) => {
      const haystack = [
        item.nama,
        item.kodeInventaris,
        item.merk,
        item.tipe,
        item.serialNumber,
        item.typeNama,
        item.companyNama,
        item.branchNama,
        item.userNama,
        item.jenisGaransi,
        item.vendorGaransi,
        item.info.label,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [activeItems, searchModal]);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
      {/* Header + Selector Ambang Batas */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-slate-800">
              Monitoring Garansi Perangkat Aktif
            </h2>
            <p className="text-xs text-slate-400">
              Cakupan pendataan garansi:{" "}
              <span className="font-medium text-slate-600">
                {sudahTerdata} / {total} unit ({persenTerdata}%)
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-medium text-slate-400">
            Ambang Segera Habis:
          </span>
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            {AMBANG_OPTIONS.map((hari) => (
              <button
                key={hari}
                type="button"
                onClick={() => setAmbangHari(hari)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
                  ambangHari === hari
                    ? "bg-white text-indigo-600 shadow-2xs"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                {hari} hari
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Bar Distribusi Proporsional */}
      {total > 0 && (
        <div className="mb-4 flex h-2 w-full overflow-hidden rounded-full bg-slate-100">
          {KATEGORI_META.map((meta) => {
            const count = grouped[meta.kode].length;
            if (count === 0) return null;
            const pct = (count / total) * 100;
            return (
              <div
                key={meta.kode}
                style={{ width: `${pct}%` }}
                title={`${meta.label}: ${count} unit (${Math.round(pct)}%)`}
                className={`${meta.barColor} transition-all duration-300`}
              />
            );
          })}
        </div>
      )}

      {/* 5 Kartu Ringkasan Garansi (Klik untuk melihat daftar di bawah) */}
      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {KATEGORI_META.map((meta) => {
          const Icon = meta.icon;
          const count = grouped[meta.kode].length;
          const isActive = activeTab === meta.kode;

          return (
            <button
              key={meta.kode}
              type="button"
              onClick={() => setSelectedTab(meta.kode)}
              className={`group flex items-center gap-3 rounded-xl border p-3 text-left transition cursor-pointer ${
                isActive
                  ? meta.cardActive
                  : "border-slate-200/90 bg-white hover:border-slate-300 hover:bg-slate-50/60"
              }`}
            >
              <span
                className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${meta.iconBg}`}
              >
                <Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p
                  className={`text-xl font-bold tabular-nums leading-tight ${meta.countColor}`}
                >
                  {count}
                </p>
                <p className="truncate text-xs font-medium text-slate-700">
                  {meta.label}
                </p>
                <p className="truncate text-[11px] text-slate-400">
                  {meta.sub(ambangHari)}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Daftar Pantauan Kategori Terpilih */}
      <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Daftar Perangkat · {activeMeta.label} ({activeItems.length})
            </h3>
            <p className="text-[11px] text-slate-400">
              {activeTab === "segera_habis"
                ? `Diurutkan dari sisa masa garansi paling dekat habis (≤ ${ambangHari} hari).`
                : activeTab === "expired"
                  ? "Diurutkan dari garansi yang paling baru berakhir."
                  : activeTab === "aktif"
                    ? "Diurutkan dari masa garansi aktif yang paling cepat berakhir."
                    : activeTab === "belum_terdata"
                      ? "Klik perangkat untuk melengkapi tanggal akhir garansi."
                      : "Perangkat yang ditandai tanpa garansi."}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {activeItems.length > 5 && (
              <button
                type="button"
                onClick={() => {
                  setSearchModal("");
                  setModalOpen(true);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100 cursor-pointer"
              >
                Lihat semua ({activeItems.length})
              </button>
            )}
            <Link
              href="/devices"
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
            >
              Ke Devices <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {previewItems.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-400">
            Tidak ada perangkat pada kategori{" "}
            <span className="font-medium text-slate-600">
              {activeMeta.label}
            </span>
            .
          </p>
        ) : (
          <ul className="divide-y divide-slate-200/70">
            {previewItems.map((d) => {
              const specTeks = [
                d.typeNama,
                [d.merk, d.tipe].filter(Boolean).join(" "),
              ]
                .filter(Boolean)
                .join(" · ");
              const lokasiTeks = [d.companyNama, d.branchNama]
                .filter(Boolean)
                .join(" · ");

              const infoGaransiSub = [
                d.info.tglBerakhirAcuan
                  ? `Berakhir: ${formatTanggalGaransiId(d.info.tglBerakhirAcuan)}`
                  : null,
                d.jenisGaransi,
                d.vendorGaransi,
              ]
                .filter(Boolean)
                .join(" · ");

              return (
                <li key={d.id} className="py-2.5 first:pt-0.5 last:pb-0.5">
                  <Link
                    href={`/devices/${d.id}`}
                    className="group flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-700 transition-colors group-hover:text-indigo-600">
                        {d.nama}
                        {d.kodeInventaris && (
                          <span className="ml-1.5 font-mono text-[11px] font-normal text-slate-400">
                            {d.kodeInventaris}
                          </span>
                        )}
                      </p>
                      {specTeks && (
                        <p className="mt-0.5 truncate text-xs text-slate-400">
                          {specTeks}
                        </p>
                      )}
                      <p className="mt-1 truncate text-xs">
                        {d.userNama ? (
                          <span className="font-bold text-slate-800">
                            👤 {d.userNama}
                          </span>
                        ) : (
                          <span className="italic text-slate-400">
                            Belum ada pengguna
                          </span>
                        )}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        {lokasiTeks || "-"}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-col items-start gap-1 sm:items-end">
                      <BadgeGaransi
                        device={d}
                        ambangHari={ambangHari}
                        compact
                      />
                      {infoGaransiSub && (
                        <span className="max-w-[240px] truncate text-[11px] text-slate-400">
                          {infoGaransiSub}
                        </span>
                      )}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Modal Daftar Lengkap Kategori Garansi */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setModalOpen(false)}
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs"
          />
          <div className="relative flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h3 className="text-base font-semibold text-slate-800">
                  Perangkat · {activeMeta.label} ({activeItems.length})
                </h3>
                <p className="text-xs text-slate-400">
                  Ambang batas Segera Habis: {ambangHari} hari · Klik perangkat
                  untuk membuka detail di tab baru
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="border-b border-slate-100 px-5 py-3">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchModal}
                  onChange={(e) => setSearchModal(e.target.value)}
                  placeholder="Cari nama perangkat, serial, user, perusahaan, atau vendor..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-700 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-3">
              {modalFilteredItems.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-400">
                  Tidak ada perangkat yang cocok dengan pencarian.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {modalFilteredItems.map((d) => {
                    const specTeks = [
                      d.typeNama,
                      [d.merk, d.tipe].filter(Boolean).join(" "),
                      d.serialNumber ? `SN: ${d.serialNumber}` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ");
                    const lokasiTeks = [d.companyNama, d.branchNama]
                      .filter(Boolean)
                      .join(" · ");

                    const detailGaransi = [
                      d.info.tglBerakhirAcuan
                        ? `Berakhir: ${formatTanggalGaransiId(d.info.tglBerakhirAcuan)}`
                        : null,
                      d.jenisGaransi,
                      d.vendorGaransi,
                    ]
                      .filter(Boolean)
                      .join(" · ");

                    return (
                      <li key={d.id} className="py-3">
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0 flex-1">
                            <a
                              href={`/devices/${d.id}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex max-w-full items-center gap-1.5 text-sm font-semibold text-slate-800 hover:text-indigo-600"
                            >
                              <span className="truncate">{d.nama}</span>
                              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                            </a>
                            {specTeks && (
                              <p className="mt-0.5 truncate text-xs text-slate-400">
                                {specTeks}
                              </p>
                            )}
                            <p className="mt-1 truncate text-xs">
                              {d.userNama ? (
                                <span className="font-bold text-slate-800">
                                  👤 {d.userNama}
                                </span>
                              ) : (
                                <span className="italic text-slate-400">
                                  Belum ada pengguna
                                </span>
                              )}
                            </p>
                            <p className="truncate text-[11px] text-slate-500">
                              {lokasiTeks || "-"}
                            </p>
                          </div>

                          <div className="flex shrink-0 flex-col items-start gap-1 sm:items-end">
                            <BadgeGaransi
                              device={d}
                              ambangHari={ambangHari}
                              compact
                            />
                            {detailGaransi && (
                              <span className="max-w-[260px] truncate text-[11px] text-slate-400">
                                {detailGaransi}
                              </span>
                            )}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
