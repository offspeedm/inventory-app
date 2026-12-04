"use client";

import Link from "next/link";
import { Network, Users, MonitorSmartphone, Wrench } from "lucide-react";
import { urgencyColor, statusColor } from "@/config/ticket-fields";
import { SeksiPaginasi, fmtTanggalSingkat } from "@/components/seksi-paginasi";

export type BranchItem = {
  id: number;
  nama: string;
  kota: string | null;
};

export type UserItem = {
  id: number;
  nama: string;
  divisi: string | null;
};

export type DeviceItem = {
  id: number;
  nama: string;
  typeName: string | null;
};

export type TicketItem = {
  id: number;
  judul: string;
  status: string;
  prioritas: string;
  tglLapor: string;
};

export function SeksiPerusahaanDetail({
  branches,
  users,
  devices,
  tickets,
  isAdmin,
}: {
  branches: BranchItem[];
  users: UserItem[];
  devices: DeviceItem[];
  tickets: TicketItem[];
  isAdmin: boolean;
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <SeksiPaginasi
        title="Cabang Terdaftar"
        icon={Network}
        accent="text-emerald-600 bg-emerald-50"
        items={branches}
        emptyText="Belum ada cabang terdaftar."
        renderItem={(b) => (
          <li
            key={b.id}
            className="py-2.5 flex items-center justify-between text-sm"
          >
            <span className="font-medium text-slate-700">{b.nama}</span>
            <span className="text-slate-400 text-xs">{b.kota ?? "-"}</span>
          </li>
        )}
      />

      <SeksiPaginasi
        title="User Terdaftar"
        icon={Users}
        accent="text-amber-600 bg-amber-50"
        items={users}
        emptyText="Belum ada user terdaftar."
        renderItem={(u) => (
          <li key={u.id} className="py-2.5">
            <Link
              href={`/users/${u.id}`}
              className="flex items-center justify-between text-sm group"
            >
              <span className="font-medium text-slate-700 group-hover:text-indigo-600 truncate">
                {u.nama}
              </span>
              <span className="text-slate-400 text-xs shrink-0 ml-2">
                {u.divisi ?? "-"}
              </span>
            </Link>
          </li>
        )}
      />

      <SeksiPaginasi
        title="Devices Terdaftar"
        icon={MonitorSmartphone}
        accent="text-indigo-600 bg-indigo-50"
        items={devices}
        emptyText="Belum ada perangkat terdaftar."
        renderItem={(d) => (
          <li key={d.id} className="py-2.5">
            <Link
              href={`/devices/${d.id}`}
              className="flex items-center justify-between text-sm group"
            >
              <span className="min-w-0">
                <span className="block font-medium text-slate-700 group-hover:text-indigo-600 truncate">
                  {d.nama}
                </span>
              </span>
              <span className="text-slate-400 text-xs shrink-0 ml-2">
                {d.typeName ?? "-"}
              </span>
            </Link>
          </li>
        )}
      />

      <SeksiPaginasi
        title="Riwayat Troubleshooting"
        icon={Wrench}
        accent="text-rose-600 bg-rose-50"
        items={tickets}
        emptyText="Belum ada tiket troubleshooting."
        renderList={(pagedTickets) => (
          <div className="flex-1 overflow-x-auto">
            <table className="w-full border-collapse">
              <tbody>
                {pagedTickets.map((t) => (
                  <tr
                    key={t.id}
                    className="border-b border-slate-100 last:border-b-0"
                  >
                    <td className="py-2.5 pr-3 w-full min-w-[140px] max-w-0 align-middle">
                      {isAdmin ? (
                        <Link
                          href={`/troubleshooting/${t.id}`}
                          title={t.judul}
                          className="block truncate text-sm font-medium text-slate-700 hover:text-indigo-600"
                        >
                          {t.judul}
                        </Link>
                      ) : (
                        <span
                          title={t.judul}
                          className="block truncate text-sm font-medium text-slate-700"
                        >
                          {t.judul}
                        </span>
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
                ))}
              </tbody>
            </table>
          </div>
        )}
      />
    </div>
  );
}
