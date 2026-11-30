// src/app/(dashboard)/jenis-devices/[id]/kartu-jenis-device-inline.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Tags,
  Pencil,
  Save,
  X,
  MonitorSmartphone,
  CheckCircle2,
  PackageCheck,
  Wrench,
  ListChecks,
  AlertCircle,
} from "lucide-react";
import { updateJenisDevice } from "../actions";
import { parseSpesifikasiInput } from "@/config/device-fields";

type DeviceTypeInfo = {
  id: number;
  nama: string;
  kode: string | null;
  spesifikasi: string[];
};

type Ringkasan = {
  total: number;
  aktif: number;
  available: number;
  bermasalah: number;
};

function defaultPrefix(nama: string): string {
  return nama
    .replace(/[^a-zA-Z0-9]/g, "")
    .slice(0, 3)
    .toUpperCase();
}

export function KartuJenisDeviceInline({
  deviceType,
  ringkasan,
  isAdmin = false,
}: {
  deviceType: DeviceTypeInfo;
  ringkasan: Ringkasan;
  isAdmin?: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [nama, setNama] = useState(deviceType.nama);
  const [kode, setKode] = useState(deviceType.kode ?? "");
  const [spekText, setSpekText] = useState(deviceType.spesifikasi.join(", "));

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

  const previewSpek = useMemo(
    () => parseSpesifikasiInput(spekText),
    [spekText],
  );

  function mulaiEdit() {
    if (!isAdmin) return;
    setErrorMsg(null);
    setNama(deviceType.nama);
    setKode(deviceType.kode ?? "");
    setSpekText(deviceType.spesifikasi.join(", "));
    setEditing(true);
  }

  function batalEdit() {
    if (saving) return;
    setErrorMsg(null);
    setEditing(false);
  }

  const inputClass =
    "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500";

  // ===== MODE EDIT LANGSUNG (INLINE) =====
  if (isAdmin && editing) {
    return (
      <div className="mb-6 rounded-2xl border border-indigo-200 bg-white p-6 shadow-sm">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (saving) return;
            setSaving(true);
            setErrorMsg(null);
            try {
              const res = await updateJenisDevice(deviceType.id, {
                nama,
                kode,
                spesifikasi: parseSpesifikasiInput(spekText),
              });
              if (!res.ok) {
                setErrorMsg(res.error);
                setToast({ type: "error", message: res.error });
                return;
              }
              setEditing(false);
              setToast({
                type: "success",
                message: `Jenis perangkat "${nama.trim()}" berhasil diperbarui.`,
              });
              router.refresh();
            } finally {
              setSaving(false);
            }
          }}
        >
          {errorMsg && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {errorMsg}
            </div>
          )}

          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm">
              <Tags className="h-7 w-7" />
            </div>

            <div className="min-w-0 flex-1 grid gap-3">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-500">
                    Nama Jenis Perangkat *
                  </label>
                  <input
                    required
                    value={nama}
                    onChange={(e) => setNama(e.target.value)}
                    placeholder="Contoh: Laptop, Switch, Printer"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-500">
                    Kode Prefix
                  </label>
                  <input
                    maxLength={10}
                    value={kode}
                    onChange={(e) => setKode(e.target.value.toUpperCase())}
                    placeholder={`Auto: ${defaultPrefix(nama || deviceType.nama)}`}
                    className={inputClass + " font-mono uppercase"}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">
                  Kolom Spesifikasi{" "}
                  <span className="font-normal text-slate-400">
                    (pisahkan dengan koma)
                  </span>
                </label>
                <input
                  value={spekText}
                  onChange={(e) => setSpekText(e.target.value)}
                  placeholder="Contoh: Processor, RAM, Storage, OS"
                  className={inputClass}
                />
                {previewSpek.length > 0 && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-slate-400">Preview:</span>
                    {previewSpek.map((sp) => (
                      <span
                        key={sp}
                        className="inline-flex items-center rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700 ring-1 ring-inset ring-indigo-200"
                      >
                        {sp}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="mt-4 flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              disabled={saving}
              onClick={batalEdit}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200 disabled:opacity-50"
            >
              <X className="h-4 w-4" /> Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:bg-slate-300"
            >
              <Save className="h-4 w-4" />{" "}
              {saving ? "Menyimpan..." : "Simpan Perubahan"}
            </button>
          </div>
        </form>
      </div>
    );
  }

  // ===== MODE TAMPIL BIASA =====
  return (
    <>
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
            <p className="mt-0.5 leading-snug text-slate-700">{toast.message}</p>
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

      <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-start gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm">
            <Tags className="h-7 w-7" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl font-bold text-slate-800">
                  {deviceType.nama}
                </h1>
                {deviceType.kode ? (
                  <span className="inline-flex rounded-md bg-indigo-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200">
                    Prefix: {deviceType.kode}
                  </span>
                ) : (
                  <span className="inline-flex rounded-md bg-slate-100 px-2.5 py-0.5 font-mono text-xs text-slate-600">
                    Prefix Auto: {defaultPrefix(deviceType.nama)}
                  </span>
                )}
              </div>

              {isAdmin && (
                <button
                  type="button"
                  onClick={mulaiEdit}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-600 transition hover:bg-indigo-100"
                >
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </button>
              )}
            </div>

            {/* Daftar Kolom Spesifikasi */}
            <div className="mt-3">
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <ListChecks className="h-3.5 w-3.5 text-indigo-500" />
                <span>Kolom Spesifikasi Terdaftar:</span>
              </div>
              {deviceType.spesifikasi.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {deviceType.spesifikasi.map((sp) => (
                    <span
                      key={sp}
                      className="inline-flex items-center rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700"
                    >
                      {sp}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400">
                  Belum ada kolom spesifikasi khusus untuk jenis perangkat ini.
                </p>
              )}
            </div>

            {/* Ringkasan Statistik Perangkat */}
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Ringkasan
                icon={MonitorSmartphone}
                label="Total Perangkat"
                value={ringkasan.total}
                color="bg-indigo-50 text-indigo-600"
              />
              <Ringkasan
                icon={CheckCircle2}
                label="Aktif"
                value={ringkasan.aktif}
                color="bg-emerald-50 text-emerald-600"
              />
              <Ringkasan
                icon={PackageCheck}
                label="Available"
                value={ringkasan.available}
                color="bg-sky-50 text-sky-600"
              />
              <Ringkasan
                icon={Wrench}
                label="Rusak / Perbaikan"
                value={ringkasan.bermasalah}
                color="bg-amber-50 text-amber-600"
              />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

function Ringkasan({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div className="rounded-lg bg-slate-50 p-3 text-center">
      <span
        className={`mb-1 inline-flex h-7 w-7 items-center justify-center rounded-lg ${color}`}
      >
        <Icon className="h-3.5 w-3.5" />
      </span>
      <p className="text-lg font-bold leading-none text-slate-800">{value}</p>
      <p className="mt-1 text-[11px] text-slate-500">{label}</p>
    </div>
  );
}
