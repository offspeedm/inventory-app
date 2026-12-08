"use client";

import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  MonitorSmartphone,
  Wrench,
} from "lucide-react";
import { statusColor, urgencyColor } from "@/config/ticket-fields";
import { DeviceLinkModalTrigger } from "@/components/device-link-modal-trigger";
import { ModalDetailTiket, type TicketModalData } from "./modal-detail-tiket";

export type UserDeviceItem = {
  id: number;
  nama: string;
  kodeInventaris: string | null;
  merk: string | null;
  tipe: string | null;
  status: string;
  typeName: string | null;
};

export type UserAssignmentItem = {
  id: number;
  tglMulai: string | null;
  tglSelesai: string | null;
  device: {
    id: number;
    nama: string;
    kodeInventaris: string | null;
  };
};

const DEVICES_PER_PAGE = 3;
const ASSIGNMENTS_PER_PAGE = 3;
const TICKETS_PER_PAGE = 10;

function formatTanggal(iso: string | null | undefined): string {
  if (!iso) return "Sekarang";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "-";
  return dt.toLocaleDateString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function PaginationBar({
  totalItems,
  itemsPerPage,
  page,
  onPageChange,
}: {
  totalItems: number;
  itemsPerPage: number;
  page: number;
  onPageChange: (nextPage: number) => void;
}) {
  if (totalItems <= itemsPerPage) return null;

  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
  const currentPage = Math.min(page, totalPages);
  const startIdx = (currentPage - 1) * itemsPerPage;

  return (
    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
      <span>
        {startIdx + 1}–{Math.min(startIdx + itemsPerPage, totalItems)} dari{" "}
        {totalItems}
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          aria-label="Halaman sebelumnya"
          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        <span className="px-1 font-medium text-slate-700">
          {currentPage} / {totalPages}
        </span>
        <button
          type="button"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
          aria-label="Halaman berikutnya"
          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export function RiwayatUserSections({
  devices,
  perangkatAktifCount,
  assignments,
  tickets,
  isAdmin = false,
}: {
  devices: UserDeviceItem[];
  perangkatAktifCount: number;
  assignments: UserAssignmentItem[];
  tickets: TicketModalData[];
  isAdmin?: boolean;
}) {
  const [devicePage, setDevicePage] = useState(1);
  const [assignmentPage, setAssignmentPage] = useState(1);
  const [ticketPage, setTicketPage] = useState(1);
  const [selectedTicket, setSelectedTicket] = useState<TicketModalData | null>(
    null,
  );

  const deviceTotalPages = Math.max(
    1,
    Math.ceil(devices.length / DEVICES_PER_PAGE),
  );
  const currentDevicePage = Math.min(devicePage, deviceTotalPages);
  const visibleDevices = devices.slice(
    (currentDevicePage - 1) * DEVICES_PER_PAGE,
    currentDevicePage * DEVICES_PER_PAGE,
  );

  const assignmentTotalPages = Math.max(
    1,
    Math.ceil(assignments.length / ASSIGNMENTS_PER_PAGE),
  );
  const currentAssignmentPage = Math.min(assignmentPage, assignmentTotalPages);
  const visibleAssignments = assignments.slice(
    (currentAssignmentPage - 1) * ASSIGNMENTS_PER_PAGE,
    currentAssignmentPage * ASSIGNMENTS_PER_PAGE,
  );

  const ticketTotalPages = Math.max(
    1,
    Math.ceil(tickets.length / TICKETS_PER_PAGE),
  );
  const currentTicketPage = Math.min(ticketPage, ticketTotalPages);
  const visibleTickets = tickets.slice(
    (currentTicketPage - 1) * TICKETS_PER_PAGE,
    currentTicketPage * TICKETS_PER_PAGE,
  );

  return (
    <>
      <div className="grid gap-6 xl:grid-cols-2">
        {/* 1. Perangkat Terdaftar Saat Ini (Paginasi per 3 data) */}
        <section className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <MonitorSmartphone className="h-4 w-4" />
            </span>
            <h2 className="font-semibold text-slate-800">
              Perangkat Terdaftar Saat Ini
              <span className="ml-1 font-normal text-slate-400">
                ({perangkatAktifCount})
              </span>
            </h2>
          </div>

          {devices.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">
              Belum ada perangkat yang terdaftar pada user ini.
            </p>
          ) : (
            <div className="flex flex-1 flex-col justify-between">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-sm">
                  <thead className="bg-slate-50 text-left text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Perangkat</th>
                      <th className="px-3 py-2">Jenis</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleDevices.map((device) => (
                      <tr key={device.id} className="border-t border-slate-100">
                        <td className="px-3 py-2.5">
                          <DeviceLinkModalTrigger
                            deviceId={device.id}
                            className="cursor-pointer text-left font-medium text-slate-700 hover:text-indigo-600 hover:underline"
                          >
                            {device.nama}
                          </DeviceLinkModalTrigger>
                          <p className="text-xs font-mono text-slate-400">
                            {device.kodeInventaris ?? "Tanpa kode inventaris"}
                          </p>
                          <p className="text-xs text-slate-400">
                            {[device.merk, device.tipe]
                              .filter(Boolean)
                              .join(" · ") || "-"}
                          </p>
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">
                          {device.typeName ?? "-"}
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="inline-block rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                            {device.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <PaginationBar
                totalItems={devices.length}
                itemsPerPage={DEVICES_PER_PAGE}
                page={currentDevicePage}
                onPageChange={setDevicePage}
              />
            </div>
          )}
        </section>

        {/* 2. Riwayat Penggunaan Perangkat (Paginasi per 3 data) */}
        <section className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
              <MonitorSmartphone className="h-4 w-4" />
            </span>
            <h2 className="font-semibold text-slate-800">
              Riwayat Penggunaan Perangkat
              <span className="ml-1 font-normal text-slate-400">
                ({assignments.length})
              </span>
            </h2>
          </div>

          {assignments.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">
              Belum ada riwayat penggunaan perangkat.
            </p>
          ) : (
            <div className="flex flex-1 flex-col justify-between">
              <ul className="divide-y divide-slate-100">
                {visibleAssignments.map((item) => (
                  <li key={item.id} className="py-3 first:pt-0 last:pb-0">
                    <DeviceLinkModalTrigger
                      deviceId={item.device.id}
                      className="cursor-pointer text-left font-medium text-slate-700 hover:text-indigo-600 hover:underline"
                    >
                      {item.device.nama}
                    </DeviceLinkModalTrigger>

                    <p className="mt-1 text-xs text-slate-500">
                      {item.tglMulai ? formatTanggal(item.tglMulai) : "-"}{" "}
                      sampai {formatTanggal(item.tglSelesai)}
                    </p>
                  </li>
                ))}
              </ul>

              <PaginationBar
                totalItems={assignments.length}
                itemsPerPage={ASSIGNMENTS_PER_PAGE}
                page={currentAssignmentPage}
                onPageChange={setAssignmentPage}
              />
            </div>
          )}
        </section>
      </div>

      {/* 3. Riwayat Troubleshooting (Paginasi per 10 data + Pop-up Detail Tiket) */}
      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
            <Wrench className="h-4 w-4" />
          </span>
          <h2 className="font-semibold text-slate-800">
            Riwayat Troubleshooting
            <span className="ml-1 font-normal text-slate-400">
              ({tickets.length})
            </span>
          </h2>
        </div>

        {tickets.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">
            Belum ada tiket troubleshooting yang berkaitan dengan user ini.
          </p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-sm">
                <thead className="bg-slate-50 text-left text-slate-600">
                  <tr>
                    <th className="px-3 py-2">Tiket</th>
                    <th className="px-3 py-2">Peran</th>
                    <th className="px-3 py-2">Perangkat</th>
                    <th className="px-3 py-2">Urgency</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Tanggal</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleTickets.map((item) => (
                    <tr
                      key={item.id}
                      className="border-t border-slate-100 hover:bg-slate-50/60"
                    >
                      <td className="px-3 py-2.5">
                        <button
                          type="button"
                          onClick={() => setSelectedTicket(item)}
                          className="cursor-pointer text-left font-medium text-slate-700 hover:text-indigo-600 hover:underline"
                        >
                          {item.judul}
                        </button>
                        <p className="text-xs font-mono text-slate-400">
                          {item.noTiket ?? "Tanpa nomor tiket"}
                        </p>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex flex-wrap gap-1">
                          {item.peran.map((peran) => (
                            <span
                              key={peran}
                              className="inline-block rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-600"
                            >
                              {peran}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        {item.device ? (
                          <DeviceLinkModalTrigger
                            deviceId={item.device.id}
                            className="cursor-pointer text-left text-slate-600 hover:text-indigo-600 hover:underline"
                          >
                            {item.device.nama}
                          </DeviceLinkModalTrigger>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={
                            "inline-block rounded-full px-2 py-0.5 text-[11px] font-medium " +
                            urgencyColor(item.prioritas)
                          }
                        >
                          {item.prioritas}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={
                            "inline-block rounded-full px-2 py-0.5 text-[11px] font-medium " +
                            statusColor(item.status)
                          }
                        >
                          {item.status}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-500">
                        {formatTanggal(item.tglLapor)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <PaginationBar
              totalItems={tickets.length}
              itemsPerPage={TICKETS_PER_PAGE}
              page={currentTicketPage}
              onPageChange={setTicketPage}
            />
          </>
        )}
      </section>

      {/* Pop-up Detail Tiket Troubleshooting */}
      <ModalDetailTiket
        ticket={selectedTicket}
        open={selectedTicket !== null}
        onClose={() => setSelectedTicket(null)}
        isAdmin={isAdmin}
      />
    </>
  );
}
