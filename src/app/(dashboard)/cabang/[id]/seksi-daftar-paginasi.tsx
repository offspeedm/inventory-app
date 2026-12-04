"use client";

import Link from "next/link";
import { Users, MonitorSmartphone, Wrench, Laptop } from "lucide-react";
import { urgencyColor, statusColor } from "@/config/ticket-fields";
import { SeksiPaginasi, fmtTanggalSingkat } from "@/components/seksi-paginasi";

export type CabangUserItem = {
  id: number;
  nama: string;
  email: string | null;
  divisi: string | null;
  status: string;
};

export type CabangDeviceItem = {
  id: number;
  nama: string;
  kodeInventaris: string | null;
  status: string;
  typeName: string | null;
  userName: string | null;
};

export type CabangTicketItem = {
  id: number;
  noTiket: string | null;
  judul: string;
  status: string;
  prioritas: string;
  tglLapor: string;
  deviceName: string | null;
};

function getInitials(nama: string): string {
  return nama
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function deviceStatusBadge(status: string): string {
  const s = status.trim().toLowerCase();
  if (s === "aktif") {
    return "bg-emerald-50 text-emerald-700 ring-emerald-600/20";
  }
  if (s === "available") return "bg-sky-50 text-sky-700 ring-sky-600/20";
  if (s === "rusak" || s === "hilang") {
    return "bg-rose-50 text-rose-700 ring-rose-600/20";
  }
  return "bg-slate-100 text-slate-600 ring-slate-500/20";
}

function userStatusBadge(status: string): string {
  const s = status.trim().toLowerCase();
  if (s === "aktif") {
    return "bg-emerald-50 text-emerald-700 ring-emerald-600/20";
  }
  return "bg-slate-100 text-slate-500 ring-slate-500/20";
}

export function SeksiCabangDetail({
  users,
  devices,
  tickets,
  isAdmin,
}: {
  users: CabangUserItem[];
  devices: CabangDeviceItem[];
  tickets: CabangTicketItem[];
  isAdmin: boolean;
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <SeksiPaginasi
        id="seksi-user"
        title="User Terdaftar"
        icon={Users}
        accent="bg-amber-50 text-amber-600"
        items={users}
        emptyText="Belum ada user terdaftar di cabang ini."
        renderItem={(u) => (
          <li key={u.id} className="py-2.5">
            <Link
              href={`/users/${u.id}`}
              className="group flex items-center justify-between gap-3 rounded-lg px-1.5 py-1 transition-colors hover:bg-slate-50"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-50 text-xs font-bold text-amber-700">
                  {getInitials(u.nama)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-700 group-hover:text-indigo-600">
                    {u.nama}
                  </p>
                  <p className="truncate text-xs text-slate-400">
                    {[u.divisi, u.email].filter(Boolean).join(" · ") || "-"}
                  </p>
                </div>
              </div>

              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 ring-inset ${userStatusBadge(u.status)}`}
              >
                {u.status}
              </span>
            </Link>
          </li>
        )}
      />

      <SeksiPaginasi
        id="seksi-devices"
        title="Devices Terdaftar"
        icon={MonitorSmartphone}
        accent="bg-indigo-50 text-indigo-600"
        items={devices}
        emptyText="Belum ada perangkat terdaftar di cabang ini."
        renderItem={(d) => (
          <li key={d.id} className="py-2.5">
            <Link
              href={`/devices/${d.id}`}
              className="group flex items-center justify-between gap-3 rounded-lg px-1.5 py-1 transition-colors hover:bg-slate-50"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-medium text-slate-700 group-hover:text-indigo-600">
                    {d.nama}
                  </p>
                  {d.kodeInventaris && (
                    <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                      {d.kodeInventaris}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 truncate text-xs text-slate-400">
                  {d.typeName ?? "Tanpa Kategori"}
                  {d.userName ? ` · ${d.userName}` : ""}
                </p>
              </div>

              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 ring-inset ${deviceStatusBadge(d.status)}`}
              >
                {d.status}
              </span>
            </Link>
          </li>
        )}
      />

      <SeksiPaginasi
        id="seksi-tiket"
        className="lg:col-span-2"
        title="Riwayat Troubleshooting"
        icon={Wrench}
        accent="bg-rose-50 text-rose-600"
        items={tickets}
        emptyText="Belum ada tiket troubleshooting di cabang ini."
        renderList={(pagedTickets) => (
          <div className="flex-1 overflow-x-auto">
            <table className="w-full border-collapse">
              <tbody>
                {pagedTickets.map((t) => {
                  const titleNode = (
                    <div className="flex items-center gap-2 min-w-0">
                      {t.noTiket && (
                        <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-600">
                          {t.noTiket}
                        </span>
                      )}
                      <span
                        title={t.judul}
                        className={
                          "truncate text-sm font-medium text-slate-700 " +
                          (isAdmin ? "group-hover:text-indigo-600" : "")
                        }
                      >
                        {t.judul}
                      </span>
                    </div>
                  );

                  return (
                    <tr
                      key={t.id}
                      className="border-b border-slate-100 last:border-b-0"
                    >
                      <td className="py-2.5 pr-3 w-full min-w-[180px] max-w-0 align-middle">
                        {isAdmin ? (
                          <Link
                            href={`/troubleshooting/${t.id}`}
                            className="group block min-w-0"
                          >
                            {titleNode}
                            {t.deviceName && (
                              <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-400">
                                <Laptop className="h-3 w-3 shrink-0" />
                                <span className="truncate">{t.deviceName}</span>
                              </p>
                            )}
                          </Link>
                        ) : (
                          <div className="min-w-0">
                            {titleNode}
                            {t.deviceName && (
                              <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-400">
                                <Laptop className="h-3 w-3 shrink-0" />
                                <span className="truncate">{t.deviceName}</span>
                              </p>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-1.5 whitespace-nowrap text-left align-middle">
                        <span
                          className={
                            "inline-block rounded-full px-2 py-0.5 text-[10px] font-medium " +
                            statusColor(t.status)
                          }
                        >
                          {t.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-1.5 whitespace-nowrap text-left align-middle">
                        <span
                          className={
                            "inline-block rounded-full px-2 py-0.5 text-[10px] font-medium " +
                            urgencyColor(t.prioritas)
                          }
                        >
                          {t.prioritas}
                        </span>
                      </td>
                      <td className="py-2.5 pl-2 whitespace-nowrap text-right text-xs text-slate-400 align-middle">
                        {fmtTanggalSingkat(t.tglLapor)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      />
    </div>
  );
}
