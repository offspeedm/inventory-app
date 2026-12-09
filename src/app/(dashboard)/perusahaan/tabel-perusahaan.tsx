// src/app/(dashboard)/perusahaan/tabel-perusahaan.tsx
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AlertCircle, CheckCircle2, Search, X } from "lucide-react";
import { BarisPerusahaan } from "./baris-perusahaan";
import { FormPerusahaan } from "./form-perusahaan";

type Company = {
  id: number;
  nama: string;
  inisial: string | null;
  alamat: string | null;
  noTelp: string | null;
  cabang: number;
  user: number;
  device: number;
};

export function TabelPerusahaan({
  companies,
  isAdmin = false,
}: {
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
  const searchParams = useSearchParams();
  const editParam = searchParams.get("edit");
  const autoEditId = editParam ? Number(editParam) : null;

  const hasil = useMemo(() => {
    const kata = cari.trim().toLowerCase();
    if (!kata) return companies;
    return companies.filter((c) => {
      const gabungan = [c.nama, c.inisial ?? "", c.alamat ?? "", c.noTelp ?? ""]
        .join(" ")
        .toLowerCase();
      return gabungan.includes(kata);
    });
  }, [companies, cari]);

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

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder="Cari nama, inisial, alamat, atau no. telepon…"
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-9 pl-10 text-sm text-slate-700 shadow-xs placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
          />
          {cari && (
            <button
              type="button"
              onClick={() => setCari("")}
              aria-label="Hapus pencarian"
              className="absolute top-1/2 right-3 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {isAdmin && <FormPerusahaan />}
      </div>

      <p className="text-xs text-slate-400 mb-2">
        Menampilkan {hasil.length} dari {companies.length} perusahaan.
      </p>

      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm min-w-[720px]">
          <thead className="bg-slate-50 text-slate-600 text-left">
            <tr>
              <th className="px-4 py-3 w-14">No</th>
              <th className="px-4 py-3">Perusahaan</th>
              <th className="px-4 py-3">Alamat / Telepon</th>
              <th className="px-4 py-3 text-center">Cabang</th>
              <th className="px-4 py-3 text-center">User</th>
              <th className="px-4 py-3 text-center">Device</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {hasil.length === 0 && (
              <tr>
                <td
                  colSpan={7}
                  className="px-4 py-8 text-center text-slate-400"
                >
                  Tidak ada perusahaan yang cocok.
                </td>
              </tr>
            )}
            {hasil.map((company, i) => (
              <BarisPerusahaan
                key={company.id}
                company={company}
                index={i}
                autoEditId={autoEditId}
                isAdmin={isAdmin}
                onNotify={handleNotify}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
