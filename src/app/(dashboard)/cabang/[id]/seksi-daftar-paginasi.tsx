// src/app/(dashboard)/cabang/[id]/seksi-daftar-paginasi.tsx
"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  Users,
  MonitorSmartphone,
  Wrench,
  Laptop,
  User,
  ExternalLink,
  X,
  Calendar,
  Tag,
  Mail,
  Phone,
  Briefcase,
  Building2,
  Hash,
} from "lucide-react";
import { urgencyColor, statusColor } from "@/config/ticket-fields";
import { SeksiPaginasi, fmtTanggalSingkat } from "@/components/seksi-paginasi";

export type CabangUserItem = {
  id: number;
  nama: string;
  email: string | null;
  jabatan: string | null;
  divisi: string | null;
  noTelp: string | null;
  status: string;
  companyName: string | null;
};

export type CabangDeviceItem = {
  id: number;
  nama: string;
  kodeInventaris: string | null;
  merk: string | null;
  tipe: string | null;
  serialNumber: string | null;
  status: string;
  tglBeli: string | null;
  typeName: string | null;
  userName: string | null;
  companyName: string | null;
};

export type CabangTicketItem = {
  id: number;
  noTiket: string | null;
  judul: string;
  kategori: string | null;
  status: string;
  prioritas: string;
  tglLapor: string;
  tglSelesai: string | null;
  kendala: string | null;
  diagnosa: string | null;
  solusi: string | null;
  catatanTeknisi: string | null;
  userTerkendalaName: string | null;
  deviceName: string | null;
  teknisiName: string | null;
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

function fmtTanggalLengkap(d: string | null | undefined): string {
  if (!d) return "-";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return "-";
  return dt.toLocaleDateString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function SeksiCabangDetail({
  users,
  devices,
  tickets,
}: {
  users: CabangUserItem[];
  devices: CabangDeviceItem[];
  tickets: CabangTicketItem[];
  isAdmin?: boolean;
}) {
  const [selectedUser, setSelectedUser] = useState<CabangUserItem | null>(null);
  const [selectedDevice, setSelectedDevice] = useState<CabangDeviceItem | null>(
    null,
  );
  const [selectedTicket, setSelectedTicket] = useState<CabangTicketItem | null>(
    null,
  );

  useEffect(() => {
    if (!selectedUser && !selectedDevice && !selectedTicket) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setSelectedUser(null);
        setSelectedDevice(null);
        setSelectedTicket(null);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedUser, selectedDevice, selectedTicket]);

  return (
    <>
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
              <button
                type="button"
                onClick={() => setSelectedUser(u)}
                className="group flex w-full items-center justify-between gap-3 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-slate-50 cursor-pointer"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-50 text-xs font-bold text-amber-700">
                    {getInitials(u.nama)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-700 group-hover:text-indigo-600 group-hover:underline">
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
              </button>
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
              <button
                type="button"
                onClick={() => setSelectedDevice(d)}
                className="group flex w-full items-center justify-between gap-3 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-slate-50 cursor-pointer"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-sm font-medium text-slate-700 group-hover:text-indigo-600 group-hover:underline">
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
              </button>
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
                  {pagedTickets.map((t) => (
                    <tr
                      key={t.id}
                      className="border-b border-slate-100 last:border-b-0"
                    >
                      <td className="py-2.5 pr-3 w-full min-w-[180px] max-w-0 align-middle">
                        <button
                          type="button"
                          onClick={() => setSelectedTicket(t)}
                          className="group block w-full min-w-0 text-left cursor-pointer"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {t.noTiket && (
                              <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-600">
                                {t.noTiket}
                              </span>
                            )}
                            <span
                              title={t.judul}
                              className="truncate text-sm font-medium text-slate-700 group-hover:text-indigo-600 group-hover:underline"
                            >
                              {t.judul}
                            </span>
                          </div>
                          {t.deviceName && (
                            <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-400">
                              <Laptop className="h-3 w-3 shrink-0" />
                              <span className="truncate">{t.deviceName}</span>
                            </p>
                          )}
                        </button>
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

      {/* ==================================================================== */}
      {/* POP-UP DETAIL USER (Tanpa Edit, Buka Halaman di Tab Baru & Tutup)    */}
      {/* ==================================================================== */}
      {selectedUser &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
            onClick={() => setSelectedUser(null)}
          >
            <div
              className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                    <User className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-slate-800">
                      Detail User
                    </h3>
                    <p className="text-xs text-slate-400">
                      Informasi karyawan terdaftar
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedUser(null)}
                  aria-label="Tutup pop-up"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-4 p-5 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-slate-400">Nama Lengkap</p>
                    <p className="mt-0.5 text-base font-bold text-slate-800">
                      {selectedUser.nama}
                    </p>
                  </div>
                  <span
                    className={
                      "inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-medium " +
                      ((selectedUser.status ?? "").toLowerCase() === "aktif"
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-slate-100 text-slate-600")
                    }
                  >
                    {selectedUser.status}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                  <div>
                    <p className="flex items-center gap-1 text-[11px] text-slate-400">
                      <Briefcase className="h-3 w-3" /> Divisi
                    </p>
                    <p className="mt-0.5 font-semibold text-slate-700">
                      {selectedUser.divisi || "-"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-400">Jabatan</p>
                    <p className="mt-0.5 font-semibold text-slate-700">
                      {selectedUser.jabatan || "-"}
                    </p>
                  </div>
                  <div>
                    <p className="flex items-center gap-1 text-[11px] text-slate-400">
                      <Building2 className="h-3 w-3" /> Perusahaan
                    </p>
                    <p className="mt-0.5 font-semibold text-slate-700">
                      {selectedUser.companyName || "-"}
                    </p>
                  </div>
                  <div>
                    <p className="flex items-center gap-1 text-[11px] text-slate-400">
                      <Phone className="h-3 w-3" /> No. Telepon
                    </p>
                    <p className="mt-0.5 font-semibold text-slate-700">
                      {selectedUser.noTelp || "-"}
                    </p>
                  </div>
                  <div className="col-span-2">
                    <p className="flex items-center gap-1 text-[11px] text-slate-400">
                      <Mail className="h-3 w-3" /> Email
                    </p>
                    <p className="mt-0.5 font-semibold text-slate-700 break-all">
                      {selectedUser.email || "-"}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3.5">
                <a
                  href={`/users/${selectedUser.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Ke Halaman User
                </a>
                <button
                  type="button"
                  onClick={() => setSelectedUser(null)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* ==================================================================== */}
      {/* POP-UP DETAIL DEVICE (Tanpa Edit, Buka Halaman di Tab Baru & Tutup)  */}
      {/* ==================================================================== */}
      {selectedDevice &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
            onClick={() => setSelectedDevice(null)}
          >
            <div
              className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                    <Laptop className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-slate-800">
                      Detail Perangkat
                    </h3>
                    {selectedDevice.kodeInventaris && (
                      <p className="inline-flex items-center gap-1 font-mono text-xs text-slate-400">
                        <Hash className="h-3 w-3" />{" "}
                        {selectedDevice.kodeInventaris}
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDevice(null)}
                  aria-label="Tutup pop-up"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-4 p-5 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-slate-400">Nama Perangkat</p>
                    <p className="mt-0.5 text-base font-bold text-slate-800">
                      {selectedDevice.nama}
                    </p>
                  </div>
                  <span className="inline-flex shrink-0 items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                    {selectedDevice.status}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                  <div>
                    <p className="text-[11px] text-slate-400">
                      Jenis Perangkat
                    </p>
                    <p className="mt-0.5 font-semibold text-slate-700">
                      {selectedDevice.typeName || "-"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-400">Merk / Tipe</p>
                    <p className="mt-0.5 font-semibold text-slate-700">
                      {[selectedDevice.merk, selectedDevice.tipe]
                        .filter(Boolean)
                        .join(" · ") || "-"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-400">Serial Number</p>
                    <p className="mt-0.5 font-mono text-xs font-semibold text-slate-700">
                      {selectedDevice.serialNumber || "-"}
                    </p>
                  </div>
                  <div>
                    <p className="flex items-center gap-1 text-[11px] text-slate-400">
                      <Calendar className="h-3 w-3" /> Tanggal Beli
                    </p>
                    <p className="mt-0.5 font-semibold text-slate-700">
                      {fmtTanggalLengkap(selectedDevice.tglBeli)}
                    </p>
                  </div>
                  <div>
                    <p className="flex items-center gap-1 text-[11px] text-slate-400">
                      <User className="h-3 w-3" /> Pengguna Saat Ini
                    </p>
                    <p className="mt-0.5 font-semibold text-slate-700">
                      {selectedDevice.userName || "Belum ditugaskan"}
                    </p>
                  </div>
                  <div>
                    <p className="flex items-center gap-1 text-[11px] text-slate-400">
                      <Building2 className="h-3 w-3" /> Perusahaan
                    </p>
                    <p className="mt-0.5 font-semibold text-slate-700">
                      {selectedDevice.companyName || "-"}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3.5">
                <a
                  href={`/devices/${selectedDevice.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Ke Halaman Device
                </a>
                <button
                  type="button"
                  onClick={() => setSelectedDevice(null)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* ==================================================================== */}
      {/* POP-UP DETAIL TROUBLESHOOTING (Tanpa Edit, Tab Baru & Tutup)         */}
      {/* ==================================================================== */}
      {selectedTicket &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
            onClick={() => setSelectedTicket(null)}
          >
            <div
              className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                    <Wrench className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-slate-800">
                      Detail Riwayat Troubleshooting
                    </h3>
                    {selectedTicket.noTiket && (
                      <p className="inline-flex items-center gap-1 font-mono text-xs text-slate-400">
                        <Tag className="h-3 w-3" /> {selectedTicket.noTiket}
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedTicket(null)}
                  aria-label="Tutup pop-up"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="max-h-[70vh] space-y-4 overflow-y-auto p-5 text-sm">
                <div>
                  <p className="text-xs text-slate-400">Judul Masalah</p>
                  <p className="mt-0.5 text-base font-bold text-slate-800">
                    {selectedTicket.judul}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={
                      "inline-block rounded-full px-2.5 py-0.5 text-xs font-medium " +
                      statusColor(selectedTicket.status)
                    }
                  >
                    {selectedTicket.status}
                  </span>
                  <span
                    className={
                      "inline-block rounded-full px-2.5 py-0.5 text-xs font-medium " +
                      urgencyColor(selectedTicket.prioritas)
                    }
                  >
                    {selectedTicket.prioritas}
                  </span>
                  {selectedTicket.kategori && (
                    <span className="inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                      {selectedTicket.kategori}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                  <div>
                    <p className="flex items-center gap-1 text-[11px] text-slate-400">
                      <Calendar className="h-3 w-3" /> Tanggal Lapor
                    </p>
                    <p className="mt-0.5 font-semibold text-slate-700">
                      {fmtTanggalLengkap(selectedTicket.tglLapor)}
                    </p>
                  </div>
                  <div>
                    <p className="flex items-center gap-1 text-[11px] text-slate-400">
                      <Calendar className="h-3 w-3" /> Tanggal Selesai
                    </p>
                    <p className="mt-0.5 font-semibold text-slate-700">
                      {fmtTanggalLengkap(selectedTicket.tglSelesai)}
                    </p>
                  </div>
                  {selectedTicket.userTerkendalaName && (
                    <div>
                      <p className="text-[11px] text-slate-400">
                        User Terkendala
                      </p>
                      <p className="mt-0.5 font-semibold text-slate-700">
                        {selectedTicket.userTerkendalaName}
                      </p>
                    </div>
                  )}
                  {selectedTicket.deviceName && (
                    <div>
                      <p className="text-[11px] text-slate-400">Perangkat</p>
                      <p className="mt-0.5 font-semibold text-slate-700">
                        {selectedTicket.deviceName}
                      </p>
                    </div>
                  )}
                  {selectedTicket.teknisiName && (
                    <div className="col-span-2">
                      <p className="text-[11px] text-slate-400">Teknisi</p>
                      <p className="mt-0.5 font-semibold text-slate-700">
                        {selectedTicket.teknisiName}
                      </p>
                    </div>
                  )}
                </div>

                {selectedTicket.kendala && (
                  <div>
                    <p className="text-xs font-medium text-slate-400">
                      Kendala
                    </p>
                    <p className="mt-1 whitespace-pre-line rounded-xl border border-slate-100 bg-slate-50/50 p-3 text-xs leading-relaxed text-slate-700">
                      {selectedTicket.kendala}
                    </p>
                  </div>
                )}

                {selectedTicket.diagnosa && (
                  <div>
                    <p className="text-xs font-medium text-slate-400">
                      Diagnosa
                    </p>
                    <p className="mt-1 whitespace-pre-line rounded-xl border border-slate-100 bg-slate-50/50 p-3 text-xs leading-relaxed text-slate-700">
                      {selectedTicket.diagnosa}
                    </p>
                  </div>
                )}

                {selectedTicket.solusi && (
                  <div>
                    <p className="text-xs font-medium text-slate-400">Solusi</p>
                    <p className="mt-1 whitespace-pre-line rounded-xl border border-emerald-100 bg-emerald-50/40 p-3 text-xs leading-relaxed text-slate-700">
                      {selectedTicket.solusi}
                    </p>
                  </div>
                )}

                {selectedTicket.catatanTeknisi && (
                  <div>
                    <p className="text-xs font-medium text-slate-400">
                      Catatan Teknisi
                    </p>
                    <p className="mt-1 whitespace-pre-line rounded-xl border border-slate-100 bg-slate-50/50 p-3 text-xs leading-relaxed text-slate-700">
                      {selectedTicket.catatanTeknisi}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3.5">
                <a
                  href={`/troubleshooting/${selectedTicket.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-700"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Ke Halaman Troubleshooting
                </a>
                <button
                  type="button"
                  onClick={() => setSelectedTicket(null)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
