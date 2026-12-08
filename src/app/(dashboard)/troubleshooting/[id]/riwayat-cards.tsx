// src/app/(dashboard)/troubleshooting/[id]/riwayat-cards.tsx
"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  MonitorSmartphone,
  Tag,
  UserCog,
  Wrench,
  X,
} from "lucide-react";
import { urgencyColor, statusColor } from "@/config/ticket-fields";
import ModalDetailUser, {
  type UserSummary,
} from "@/app/(dashboard)/users/modal-detail-user";
import { ModalDetailDevice, type DeviceModalData } from "./modal-detail-device";

type RiwayatTicketItem = {
  id: number;
  noTiket: string | null;
  judul: string;
  kategori?: string | null;
  status: string;
  prioritas: string;
  tglLapor: string;
  tglSelesai?: string | null;
  kendala?: string | null;
  diagnosa?: string | null;
  solusi?: string | null;
  catatanTeknisi?: string | null;
  teknisi?: { nama: string } | null;
  userTerkendala?: { nama: string } | null;
  device?: { nama: string } | null;
};

type Option = { id: number; nama: string };
type BranchOption = Option & { companyId: number | null };
type UserOption = Option & {
  divisi: string | null;
  companyId: number | null;
  branchId: number | null;
  status: string;
};

const ITEMS_PER_PAGE = 5;

function fmtTanggal(d: string | null | undefined): string {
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

export function RiwayatTroubleshootCards({
  deviceDetail,
  userDetail,
  riwayatPerangkat,
  riwayatUser,
  deviceTypes,
  users,
  companies,
  branches,
  isAdmin = false,
}: {
  deviceDetail: DeviceModalData | null;
  userDetail: UserSummary | null;
  riwayatPerangkat: RiwayatTicketItem[];
  riwayatUser: RiwayatTicketItem[];
  deviceTypes: Option[];
  users: UserOption[];
  companies: Option[];
  branches: BranchOption[];
  isAdmin?: boolean;
}) {
  const [openDeviceModal, setOpenDeviceModal] = useState(false);
  const [openUserModal, setOpenUserModal] = useState(false);
  const [selectedTicket, setSelectedTicket] =
    useState<RiwayatTicketItem | null>(null);

  useEffect(() => {
    if (!selectedTicket) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setSelectedTicket(null);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedTicket]);

  if (!deviceDetail && !userDetail) return null;

  return (
    <>
      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        {deviceDetail && (
          <RiwayatCard
            prefix="Riwayat Perangkat:"
            entityName={deviceDetail.nama}
            onOpenDetail={() => setOpenDeviceModal(true)}
            icon={MonitorSmartphone}
            accent="text-indigo-600 bg-indigo-50"
            count={riwayatPerangkat.length}
          >
            <RiwayatTicketList
              items={riwayatPerangkat}
              dotColor="bg-indigo-500"
              emptyText="Belum ada tiket lain untuk perangkat ini."
              onSelectTicket={setSelectedTicket}
            />
          </RiwayatCard>
        )}

        {userDetail && (
          <RiwayatCard
            prefix="Riwayat User:"
            entityName={userDetail.nama}
            onOpenDetail={() => setOpenUserModal(true)}
            icon={UserCog}
            accent="text-amber-600 bg-amber-50"
            count={riwayatUser.length}
          >
            <RiwayatTicketList
              items={riwayatUser}
              dotColor="bg-amber-500"
              emptyText="Belum ada tiket lain untuk user ini."
              onSelectTicket={setSelectedTicket}
            />
          </RiwayatCard>
        )}
      </div>

      {/* Pop-up Detail & Form Edit Perangkat */}
      <ModalDetailDevice
        device={deviceDetail}
        open={openDeviceModal}
        onClose={() => setOpenDeviceModal(false)}
        deviceTypes={deviceTypes}
        users={users}
        companies={companies}
        branches={branches}
        isAdmin={isAdmin}
      />

      {/* Pop-up Detail & Form Edit User */}
      {userDetail && (
        <ModalDetailUser
          user={userDetail}
          open={openUserModal}
          onClose={() => setOpenUserModal(false)}
          openInNewTab
          companies={companies}
          branches={branches}
          isAdmin={isAdmin}
        />
      )}

      {/* Pop-up Detail Riwayat Troubleshooting (Read-Only, 2 Tombol) */}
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
                      {fmtTanggal(selectedTicket.tglLapor)}
                    </p>
                  </div>
                  <div>
                    <p className="flex items-center gap-1 text-[11px] text-slate-400">
                      <Calendar className="h-3 w-3" /> Tanggal Selesai
                    </p>
                    <p className="mt-0.5 font-semibold text-slate-700">
                      {fmtTanggal(selectedTicket.tglSelesai)}
                    </p>
                  </div>
                  {selectedTicket.userTerkendala?.nama && (
                    <div>
                      <p className="text-[11px] text-slate-400">
                        User Terkendala
                      </p>
                      <p className="mt-0.5 font-semibold text-slate-700">
                        {selectedTicket.userTerkendala.nama}
                      </p>
                    </div>
                  )}
                  {selectedTicket.device?.nama && (
                    <div>
                      <p className="text-[11px] text-slate-400">Perangkat</p>
                      <p className="mt-0.5 font-semibold text-slate-700">
                        {selectedTicket.device.nama}
                      </p>
                    </div>
                  )}
                  {selectedTicket.teknisi?.nama && (
                    <div className="col-span-2">
                      <p className="text-[11px] text-slate-400">Teknisi</p>
                      <p className="mt-0.5 font-semibold text-slate-700">
                        {selectedTicket.teknisi.nama}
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
                <Link
                  href={`/troubleshooting/${selectedTicket.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-700"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Ke Halaman Troubleshooting
                </Link>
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

function RiwayatCard({
  prefix,
  entityName,
  onOpenDetail,
  icon: Icon,
  accent,
  count,
  children,
}: {
  prefix: string;
  entityName: string;
  onOpenDetail: () => void;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center gap-2">
        <span
          className={
            "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg " +
            accent
          }
        >
          <Icon className="h-4 w-4" />
        </span>
        <h2 className="truncate font-semibold text-slate-800">
          {prefix}{" "}
          <button
            type="button"
            onClick={onOpenDetail}
            className="inline-flex items-center gap-1 text-indigo-600 hover:underline cursor-pointer"
          >
            <span>{entityName}</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0" />
          </button>{" "}
          <span className="text-sm font-normal text-slate-400">({count})</span>
        </h2>
      </div>
      {children}
    </div>
  );
}

function RiwayatTicketList({
  items,
  dotColor,
  emptyText,
  onSelectTicket,
}: {
  items: RiwayatTicketItem[];
  dotColor: string;
  emptyText: string;
  onSelectTicket: (ticket: RiwayatTicketItem) => void;
}) {
  const [page, setPage] = useState(1);

  if (items.length === 0) {
    return (
      <p className="py-4 text-center text-sm text-slate-400">{emptyText}</p>
    );
  }

  const totalPages = Math.max(1, Math.ceil(items.length / ITEMS_PER_PAGE));
  const currentPage = Math.min(page, totalPages);
  const startIdx = (currentPage - 1) * ITEMS_PER_PAGE;
  const visibleItems = items.slice(startIdx, startIdx + ITEMS_PER_PAGE);
  const showPagination = items.length > ITEMS_PER_PAGE;

  return (
    <div className="flex flex-1 flex-col justify-between">
      <ul className="max-h-60 space-y-3 overflow-y-auto pr-1">
        {visibleItems.map((t) => (
          <li key={t.id} className="relative border-l-2 border-slate-100 pl-4">
            <span
              className={`absolute -left-[5px] top-1.5 h-2 w-2 rounded-full ${dotColor}`}
            />
            <button
              type="button"
              onClick={() => onSelectTicket(t)}
              className="text-left text-sm font-medium text-slate-700 transition-colors hover:text-indigo-600 hover:underline cursor-pointer"
            >
              {t.judul}
            </button>
            <p className="text-xs text-slate-400">
              {fmtTanggal(t.tglLapor)}
              {t.noTiket ? ` · ${t.noTiket}` : ""}
            </p>
            <div className="mt-1 flex gap-1.5">
              <span
                className={
                  "inline-block rounded-full px-2 py-0.5 text-[10px] font-medium " +
                  statusColor(t.status)
                }
              >
                {t.status}
              </span>
              <span
                className={
                  "inline-block rounded-full px-2 py-0.5 text-[10px] font-medium " +
                  urgencyColor(t.prioritas)
                }
              >
                {t.prioritas}
              </span>
            </div>
          </li>
        ))}
      </ul>

      {showPagination && (
        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
          <span>
            {startIdx + 1}–{Math.min(startIdx + ITEMS_PER_PAGE, items.length)}{" "}
            dari {items.length}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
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
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              aria-label="Halaman berikutnya"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
