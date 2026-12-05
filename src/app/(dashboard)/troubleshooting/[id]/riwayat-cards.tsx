"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  MonitorSmartphone,
  UserCog,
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
  status: string;
  prioritas: string;
  tglLapor: string;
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

function fmtTanggal(d: string | null): string {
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
}: {
  items: RiwayatTicketItem[];
  dotColor: string;
  emptyText: string;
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
            <Link
              href={`/troubleshooting/${t.id}`}
              className="text-sm font-medium text-slate-700 hover:text-indigo-600 hover:underline"
            >
              {t.judul}
            </Link>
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
