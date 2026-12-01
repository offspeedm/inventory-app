// src/app/(dashboard)/cabang/[id]/detail-form.tsx
"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Network,
  Check,
  Users,
  MonitorSmartphone,
  Wrench,
  Building2,
} from "lucide-react";
import { updateCabang } from "../actions";

type Company = { id: number; nama: string; inisial?: string | null };
type BranchData = {
  id: number;
  nama: string;
  kota: string | null;
  companyId: number | null;
};

const fieldWrap =
  "group relative -mx-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-slate-50 focus-within:bg-indigo-50/60";
const fieldLabel = "mb-0.5 block text-[11px] font-medium text-slate-400";
const fieldInput =
  "w-full border-0 border-b border-dashed border-slate-200 bg-transparent p-0 pb-0.5 text-sm font-medium text-slate-800 focus:border-solid focus:border-indigo-400 focus:outline-none focus:ring-0";
const fieldSelect = fieldInput + " cursor-pointer";

export function DetailFormCabang({
  branch,
  companies,
  jumlahUser,
  jumlahDevice,
  jumlahTiketAktif,
  isAdmin = false,
}: {
  branch: BranchData;
  companies: Company[];
  jumlahUser: number;
  jumlahDevice: number;
  jumlahTiketAktif: number;
  isAdmin?: boolean;
}) {
  const router = useRouter();
  const initialCompanyId = branch.companyId ? String(branch.companyId) : "";

  const [nama, setNama] = useState(branch.nama);
  const [kota, setKota] = useState(branch.kota ?? "");
  const [companyId, setCompanyId] = useState(initialCompanyId);
  const [saving, setSaving] = useState(false);
  const [savedTick, setSavedTick] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isDirty =
    nama.trim() !== branch.nama ||
    kota.trim() !== (branch.kota ?? "") ||
    companyId !== initialCompanyId;

  const selectedCompany = useMemo(
    () => companies.find((c) => String(c.id) === companyId) ?? null,
    [companies, companyId],
  );

  useEffect(() => {
    if (savedTick === 0) return;
    const timer = setTimeout(() => setSavedTick(0), 3000);
    return () => clearTimeout(timer);
  }, [savedTick]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!isAdmin || saving || !isDirty) return;

    const formData = new FormData(e.currentTarget);
    setSaving(true);
    setErrorMsg(null);

    const res = await updateCabang(formData);
    setSaving(false);

    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }

    setSavedTick((t) => t + 1);
    router.refresh();
  }

  return (
    <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <form onSubmit={handleSubmit}>
        <input type="hidden" name="id" value={branch.id} />

        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm">
            <Network className="h-7 w-7" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className={isAdmin ? fieldWrap + " flex-1" : "flex-1"}>
                <div className="mb-0.5 flex flex-wrap items-center gap-2">
                  <label className="block text-[11px] font-medium text-slate-400">
                    Nama Cabang
                  </label>
                  {selectedCompany && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/15">
                      <Building2 className="h-2.5 w-2.5" />
                      {selectedCompany.inisial || selectedCompany.nama}
                    </span>
                  )}
                </div>

                {isAdmin ? (
                  <input
                    name="nama"
                    value={nama}
                    onChange={(e) => {
                      setNama(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    required
                    className={fieldInput + " text-lg font-bold"}
                  />
                ) : (
                  <p className="text-lg font-bold text-slate-800">
                    {branch.nama}
                  </p>
                )}
              </div>

              {isAdmin && (
                <button
                  type="submit"
                  disabled={saving || !isDirty}
                  className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition-all hover:from-indigo-700 hover:to-violet-700 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none cursor-pointer"
                >
                  <Check className="h-4 w-4" />
                  {saving ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
              )}
            </div>

            {isAdmin && errorMsg && !saving && (
              <div className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {errorMsg}
              </div>
            )}

            {isAdmin && !errorMsg && savedTick > 0 && !saving && (
              <p className="mt-1.5 text-xs font-medium text-emerald-600">
                Perubahan berhasil disimpan.
              </p>
            )}

            <div className="mt-4 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
              <div className={isAdmin ? fieldWrap : ""}>
                <label className={fieldLabel}>Kota / Lokasi</label>
                {isAdmin ? (
                  <input
                    name="kota"
                    value={kota}
                    onChange={(e) => {
                      setKota(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder="Belum diisi"
                    className={fieldInput}
                  />
                ) : (
                  <p className="text-sm font-medium text-slate-800">
                    {branch.kota || "-"}
                  </p>
                )}
              </div>

              <div className={isAdmin ? fieldWrap : ""}>
                <label className={fieldLabel}>Perusahaan Induk</label>
                {isAdmin ? (
                  <select
                    name="company_id"
                    value={companyId}
                    onChange={(e) => {
                      setCompanyId(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    required
                    className={fieldSelect}
                  >
                    <option value="" disabled>
                      Pilih perusahaan…
                    </option>
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nama}
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="text-sm font-medium text-slate-800">
                    {selectedCompany?.nama ?? "-"}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-3">
              <RingkasanKecil
                href="#seksi-user"
                label="User Terdaftar"
                value={jumlahUser}
                icon={Users}
                tone="default"
              />
              <RingkasanKecil
                href="#seksi-devices"
                label="Devices"
                value={jumlahDevice}
                icon={MonitorSmartphone}
                tone="default"
              />
              <RingkasanKecil
                href="#seksi-tiket"
                label="Tiket Aktif"
                value={jumlahTiketAktif}
                icon={Wrench}
                tone={jumlahTiketAktif > 0 ? "warning" : "success"}
              />
            </div>
          </div>
        </div>
      </form>
    </section>
  );
}

function RingkasanKecil({
  href,
  label,
  value,
  icon: Icon,
  tone = "default",
}: {
  href: string;
  label: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
  tone?: "default" | "warning" | "success";
}) {
  const styles = {
    default:
      "border-slate-200/70 bg-slate-50/80 hover:border-indigo-200 hover:bg-indigo-50/40",
    warning:
      "border-amber-200 bg-amber-50/70 hover:border-amber-300 hover:bg-amber-50",
    success:
      "border-emerald-200/70 bg-emerald-50/50 hover:border-emerald-300 hover:bg-emerald-50",
  }[tone];

  const valueColor = {
    default: "text-slate-800",
    warning: "text-amber-700",
    success: "text-emerald-700",
  }[tone];

  const iconColor = {
    default: "text-slate-400 group-hover:text-indigo-500",
    warning: "text-amber-500",
    success: "text-emerald-500",
  }[tone];

  return (
    <a
      href={href}
      className={`group flex flex-col items-center justify-center rounded-xl border p-3 text-center transition ${styles}`}
    >
      <div className="flex items-center gap-1.5">
        <Icon className={`h-4 w-4 transition-colors ${iconColor}`} />
        <p className={`text-lg font-bold leading-none ${valueColor}`}>
          {value}
        </p>
      </div>
      <p className="mt-1.5 text-[11px] font-medium text-slate-500">{label}</p>
    </a>
  );
}
