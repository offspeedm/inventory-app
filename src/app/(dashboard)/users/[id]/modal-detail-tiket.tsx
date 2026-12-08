"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  X,
  Wrench,
  ExternalLink,
  Calendar,
  MonitorSmartphone,
  User,
  UserCog,
  Building2,
  Tag,
  Paperclip,
} from "lucide-react";
import { statusColor, urgencyColor } from "@/config/ticket-fields";

export type TicketModalData = {
  id: number;
  noTiket: string | null;
  judul: string;
  kategori: string | null;
  kendala: string | null;
  diagnosa: string | null;
  solusi: string | null;
  catatanTeknisi: string | null;
  divisi: string | null;
  prioritas: string;
  status: string;
  tglLapor: string;
  tglSelesai: string | null;
  peran: string[];
  device: {
    id: number;
    nama: string;
    kodeInventaris: string | null;
  } | null;
  pelapor: { nama: string } | null;
  userTerkendala: { nama: string } | null;
  teknisi: { nama: string } | null;
  company: { nama: string } | null;
  branch: { nama: string } | null;
  attachmentsCount: number;
};

function formatTanggal(iso: string | null | undefined): string {
  if (!iso) return "-";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "-";
  return dt.toLocaleDateString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function ModalDetailTiket({
  ticket,
  open,
  onClose,
  isAdmin = false,
}: {
  ticket: TicketModalData | null;
  open: boolean;
  onClose: () => void;
  isAdmin?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open || !ticket || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Pop-up */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 bg-slate-50/70 px-6 py-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <Wrench className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-medium text-slate-500">
                  {ticket.noTiket || `Tiket #${ticket.id}`}
                </span>
                <span
                  className={
                    "inline-block rounded-full px-2 py-0.5 text-[11px] font-medium " +
                    statusColor(ticket.status)
                  }
                >
                  {ticket.status}
                </span>
                <span
                  className={
                    "inline-block rounded-full px-2 py-0.5 text-[11px] font-medium " +
                    urgencyColor(ticket.prioritas)
                  }
                >
                  {ticket.prioritas}
                </span>
                {ticket.peran.map((p) => (
                  <span
                    key={p}
                    className="inline-block rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-600"
                  >
                    {p}
                  </span>
                ))}
              </div>
              <h2 className="mt-1 text-lg font-semibold text-slate-900 break-words">
                {ticket.judul}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pop-up"
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body Pop-up */}
        <div className="space-y-5 overflow-y-auto p-6">
          {/* Ringkasan Informasi */}
          <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200/80 bg-slate-50/40 p-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <span className="flex items-center gap-1 text-xs font-medium text-slate-400">
                <MonitorSmartphone className="h-3.5 w-3.5" /> Perangkat
              </span>
              <p className="mt-0.5 text-sm font-medium text-slate-800">
                {ticket.device ? (
                  <>
                    <Link
                      href={`/devices/${ticket.device.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-indigo-600 hover:underline"
                    >
                      {ticket.device.nama}
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                    {ticket.device.kodeInventaris ? (
                      <span className="block font-mono text-xs font-normal text-slate-400">
                        {ticket.device.kodeInventaris}
                      </span>
                    ) : null}
                  </>
                ) : (
                  "-"
                )}
              </p>
            </div>

            <div>
              <span className="flex items-center gap-1 text-xs font-medium text-slate-400">
                <Tag className="h-3.5 w-3.5" /> Kategori / Divisi
              </span>
              <p className="mt-0.5 text-sm font-medium text-slate-800">
                {[ticket.kategori, ticket.divisi].filter(Boolean).join(" · ") ||
                  "-"}
              </p>
            </div>

            <div>
              <span className="flex items-center gap-1 text-xs font-medium text-slate-400">
                <Calendar className="h-3.5 w-3.5" /> Tanggal Lapor / Selesai
              </span>
              <p className="mt-0.5 text-sm font-medium text-slate-800">
                {formatTanggal(ticket.tglLapor)}
                {ticket.tglSelesai
                  ? ` → ${formatTanggal(ticket.tglSelesai)}`
                  : ""}
              </p>
            </div>

            <div>
              <span className="flex items-center gap-1 text-xs font-medium text-slate-400">
                <User className="h-3.5 w-3.5" /> Pelapor / User Terkendala
              </span>
              <p className="mt-0.5 text-sm font-medium text-slate-800">
                {ticket.userTerkendala?.nama || ticket.pelapor?.nama || "-"}
                {ticket.pelapor?.nama &&
                ticket.userTerkendala?.nama &&
                ticket.pelapor.nama !== ticket.userTerkendala.nama ? (
                  <span className="block text-xs font-normal text-slate-400">
                    Dilaporkan oleh: {ticket.pelapor.nama}
                  </span>
                ) : null}
              </p>
            </div>

            <div>
              <span className="flex items-center gap-1 text-xs font-medium text-slate-400">
                <UserCog className="h-3.5 w-3.5" /> Teknisi PIC
              </span>
              <p className="mt-0.5 text-sm font-medium text-slate-800">
                {ticket.teknisi?.nama || "-"}
              </p>
            </div>

            <div>
              <span className="flex items-center gap-1 text-xs font-medium text-slate-400">
                <Building2 className="h-3.5 w-3.5" /> Penempatan
              </span>
              <p className="mt-0.5 text-sm font-medium text-slate-800">
                {[ticket.company?.nama, ticket.branch?.nama]
                  .filter(Boolean)
                  .join(" · ") || "-"}
              </p>
            </div>
          </div>

          {/* Detail Teknis */}
          <div className="space-y-3">
            <DetailBox
              label="Kendala / Deskripsi Masalah"
              value={ticket.kendala}
            />
            <DetailBox label="Diagnosa" value={ticket.diagnosa} />
            <DetailBox label="Solusi / Tindakan" value={ticket.solusi} />
            {ticket.catatanTeknisi && (
              <DetailBox
                label="Catatan Teknisi"
                value={ticket.catatanTeknisi}
              />
            )}
          </div>

          {ticket.attachmentsCount > 0 && (
            <div className="flex items-center gap-2 rounded-xl border border-indigo-100 bg-indigo-50/60 px-4 py-2.5 text-xs font-medium text-indigo-700">
              <Paperclip className="h-4 w-4 shrink-0" />
              <span>
                Terdapat {ticket.attachmentsCount} foto / lampiran pada tiket
                ini.
              </span>
            </div>
          )}
        </div>

        {/* Footer Pop-up */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-6 py-3.5">
          {isAdmin && (
            <Link
              href={`/troubleshooting/${ticket.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-indigo-700"
            >
              <ExternalLink className="h-4 w-4" />
              Buka Halaman Tiket
            </Link>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function DetailBox({
  label,
  value,
}: {
  label: string;
  value: string | null | undefined;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3.5">
      <span className="block text-xs font-semibold text-slate-500">
        {label}
      </span>
      <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-slate-700">
        {value?.trim() ? value : "-"}
      </p>
    </div>
  );
}
