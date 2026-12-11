// src/app/(dashboard)/devices/[id]/detail-form.tsx
"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { MonitorSmartphone, Check, Clock, ListChecks, ShieldCheck } from "lucide-react";
import { updateDevice } from "../actions";
import { getFieldsForType } from "@/config/device-fields";
import { SearchableSelect } from "@/components/searchable-select";
import { BadgeGaransi } from "@/components/badge-garansi";
import { RupiahInput } from "@/components/rupiah-input";
import {
  JENIS_GARANSI_OPTIONS,
  formatTanggalGaransiId,
  hitungTglGaransiBerakhirKey,
  isGaransiTanpaTanggal,
} from "@/lib/garansi";
import {
  DateInputWithToday,
  getTodayDateInput,
} from "@/components/date-input-with-today";

type Option = { id: number; nama: string };
type DeviceTypeOption = Option & { spesifikasi?: string[] };
type Branch = Option & { companyId: number | null };
type Attr = { key: string; value: string | null };

type DeviceData = {
  id: number;
  kodeInventaris: string | null;
  nama: string;
  merk: string | null;
  tipe: string | null;
  serialNumber: string | null;
  keterangan: string | null;
  tglBeli: Date | string | null;
  hargaBeli: number | null;
  tglGaransiMulai: Date | string | null;
  durasiGaransiBulan: number | null;
  tglGaransiBerakhir: Date | string | null;
  jenisGaransi: string | null;
  vendorGaransi: string | null;
  status: string;
  typeId: number | null;
  companyId: number | null;
  branchId: number | null;
  userId: number | null;
  attributes: Attr[];
};

const STATUS_OPTIONS = [
  "Aktif",
  "Available",
  "Rusak",
  "Perbaikan",
  "Tidak dipakai",
  "Hilang",
  "Dihibahkan",
];

function toDateInputValue(value: Date | string | null): string {
  if (!value) return "";
  return new Date(value).toISOString().slice(0, 10);
}

function formatDateReadOnly(value: Date | string | null): string {
  if (!value) return "-";
  return new Date(value).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function statusColor(status: string): string {
  switch (status) {
    case "Aktif":
      return "bg-green-100 text-green-700";
    case "Rusak":
      return "bg-orange-100 text-orange-700";
    case "Perbaikan":
      return "bg-amber-100 text-amber-700";
    case "Hilang":
      return "bg-red-100 text-red-700 ring-1 ring-inset ring-red-200";
    case "Tidak dipakai":
      return "bg-slate-100 text-slate-600";
    default:
      return "bg-slate-100 text-slate-600";
  }
}

const fieldWrap =
  "group relative -mx-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-slate-50 focus-within:bg-indigo-50/60";
const fieldLabel = "mb-0.5 block text-[11px] font-medium text-slate-400";
const fieldInput =
  "w-full border-0 border-b border-dashed border-slate-200 bg-transparent p-0 pb-0.5 text-sm font-medium text-slate-800 focus:border-solid focus:border-indigo-400 focus:outline-none focus:ring-0";
const fieldTextarea = fieldInput + " resize-y";
const readOnlyText = "text-sm font-medium text-slate-800";

export function DetailFormDevice({
  device,
  deviceTypes,
  companies,
  branches,
  users,
  usia,
  warnaUsia,
  isAdmin = false,
}: {
  device: DeviceData;
  deviceTypes: DeviceTypeOption[];
  companies: Option[];
  branches: Branch[];
  users: Option[];
  usia: string;
  warnaUsia: string;
  isAdmin?: boolean;
}) {
  const router = useRouter();
  const [typeId, setTypeId] = useState(
    device.typeId ? String(device.typeId) : "",
  );
  const [status, setStatus] = useState(device.status);
  const [tglStatusEfektif, setTglStatusEfektif] = useState<string>(() =>
    getTodayDateInput(),
  );
  const [catatanStatus, setCatatanStatus] = useState<string>("");
  const [companyId, setCompanyId] = useState(
    device.companyId ? String(device.companyId) : "",
  );
  const [branchId, setBranchId] = useState(
    device.branchId ? String(device.branchId) : "",
  );
  const [userId, setUserId] = useState(
    device.userId ? String(device.userId) : "",
  );
  const [tglBeliInput, setTglBeliInput] = useState(
    toDateInputValue(device.tglBeli),
  );
  const [tglGaransiBerakhir, setTglGaransiBerakhir] = useState(
    toDateInputValue(device.tglGaransiBerakhir),
  );
  const [jenisGaransi, setJenisGaransi] = useState(
    device.jenisGaransi ??
      (device.durasiGaransiBulan === 0 ? "Tanpa Garansi" : ""),
  );
  const [vendorGaransi, setVendorGaransi] = useState(
    device.vendorGaransi ?? "",
  );
  const [saving, setSaving] = useState(false);
  const [savedTick, setSavedTick] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Sinkronkan state form atas saat data device diperbarui dari Riwayat Pengguna / Penempatan / Simpan
  useEffect(() => {
    setTypeId(device.typeId ? String(device.typeId) : "");
    setStatus(device.status);
    setCompanyId(device.companyId ? String(device.companyId) : "");
    setBranchId(device.branchId ? String(device.branchId) : "");
    setUserId(device.userId ? String(device.userId) : "");
    setTglBeliInput(toDateInputValue(device.tglBeli));
    setTglGaransiBerakhir(toDateInputValue(device.tglGaransiBerakhir));
    setJenisGaransi(
      device.jenisGaransi ??
        (device.durasiGaransiBulan === 0 ? "Tanpa Garansi" : ""),
    );
    setVendorGaransi(device.vendorGaransi ?? "");
  }, [
    device.typeId,
    device.status,
    device.companyId,
    device.branchId,
    device.userId,
    device.tglBeli,
    device.durasiGaransiBulan,
    device.tglGaransiBerakhir,
    device.jenisGaransi,
    device.vendorGaransi,
  ]);

  const selectedType = deviceTypes.find((t) => t.id === Number(typeId));
  const selectedTypeName = selectedType?.nama;
  const dynamicFields = getFieldsForType(
    selectedTypeName,
    selectedType?.spesifikasi,
  );

  const userName = useMemo(
    () => users.find((u) => String(u.id) === userId)?.nama ?? "-",
    [users, userId],
  );

  const companyName = useMemo(
    () => companies.find((c) => String(c.id) === companyId)?.nama ?? "-",
    [companies, companyId],
  );

  const branchName = useMemo(
    () => branches.find((b) => String(b.id) === branchId)?.nama ?? "-",
    [branches, branchId],
  );

  const filteredBranches = useMemo(
    () =>
      companyId
        ? branches.filter((b) => b.companyId === Number(companyId))
        : [],
    [branches, companyId],
  );

  const typeOptions = useMemo(
    () => deviceTypes.map((t) => ({ value: String(t.id), label: t.nama })),
    [deviceTypes],
  );

  const statusSelectOptions = useMemo(
    () => STATUS_OPTIONS.map((s) => ({ value: s, label: s })),
    [],
  );

  const userOptions = useMemo(
    () => users.map((u) => ({ value: String(u.id), label: u.nama })),
    [users],
  );

  const companyOptions = useMemo(
    () => companies.map((c) => ({ value: String(c.id), label: c.nama })),
    [companies],
  );

  const branchOptions = useMemo(
    () => filteredBranches.map((b) => ({ value: String(b.id), label: b.nama })),
    [filteredBranches],
  );

  const jenisGaransiOptions = useMemo(
    () => JENIS_GARANSI_OPTIONS.map((j) => ({ value: j, label: j })),
    [],
  );

  const garansiPreview = {
    tglBeli: tglBeliInput || null,
    tglGaransiBerakhir: tglGaransiBerakhir || null,
    jenisGaransi: jenisGaransi || null,
    vendorGaransi: vendorGaransi || null,
  };

  const tanggalGaransiNonaktif = isGaransiTanpaTanggal(garansiPreview);

  function handleCompanyChange(nextCompanyId: string) {
    setCompanyId(nextCompanyId);
    if (!nextCompanyId) {
      setBranchId("");
      return;
    }
    const stillValid = branches.some(
      (b) => b.id === Number(branchId) && b.companyId === Number(nextCompanyId),
    );
    if (!stillValid) {
      setBranchId("");
    }
  }

  function attrValue(key: string): string {
    return device.attributes.find((a) => a.key === key)?.value ?? "";
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!isAdmin) return;

    const formData = new FormData(e.currentTarget);
    setSaving(true);
    setErrorMsg(null);
    const res = await updateDevice(formData);
    setSaving(false);

    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }

    setSavedTick((t) => t + 1);
    setCatatanStatus("");
    setTglStatusEfektif(getTodayDateInput());
    router.refresh();
  }

  return (
    <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <form onSubmit={handleSubmit} className="grid gap-4">
        <input type="hidden" name="id" value={device.id} />

        <div className="flex items-start gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm">
            <MonitorSmartphone className="h-7 w-7" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 flex-1">
                {isAdmin ? (
                  <div className={fieldWrap}>
                    <label className={fieldLabel}>Nama Perangkat</label>
                    <input
                      name="nama"
                      defaultValue={device.nama}
                      required
                      className={fieldInput + " text-lg font-bold"}
                    />
                  </div>
                ) : (
                  <div>
                    <label className={fieldLabel}>Nama Perangkat</label>
                    <p className="text-lg font-bold text-slate-800">
                      {device.nama}
                    </p>
                  </div>
                )}

                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span
                    className={
                      "inline-block rounded-full px-2.5 py-0.5 text-xs font-medium " +
                      statusColor(status)
                    }
                  >
                    {status}
                  </span>
                  <span
                    className={
                      "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium " +
                      warnaUsia
                    }
                  >
                    <Clock className="h-3 w-3" /> {usia}
                  </span>
                  <BadgeGaransi device={garansiPreview} />
                </div>
              </div>

              {isAdmin && (
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-indigo-500/30 transition-all hover:from-indigo-700 hover:to-violet-700 disabled:opacity-60"
                >
                  <Check className="h-4 w-4" />
                  {saving ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
              )}
            </div>
            {isAdmin && savedTick > 0 && !saving && !errorMsg && (
              <p className="mt-1 text-xs text-emerald-600">
                Perubahan tersimpan.
              </p>
            )}
            {isAdmin && errorMsg && !saving && (
              <p className="mt-1 text-xs font-medium text-red-600">
                {errorMsg}
              </p>
            )}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className={isAdmin ? fieldWrap : ""}>
            <label className={fieldLabel}>Jenis</label>
            {isAdmin ? (
              <SearchableSelect
                name="type_id"
                value={typeId}
                onChange={setTypeId}
                options={typeOptions}
                variant="underline"
                placeholder="Pilih jenis…"
              />
            ) : (
              <p className={readOnlyText}>{selectedTypeName ?? "-"}</p>
            )}
          </div>
          <div className={isAdmin ? fieldWrap : ""}>
            <label className={fieldLabel}>Merk</label>
            {isAdmin ? (
              <input
                name="merk"
                defaultValue={device.merk ?? ""}
                placeholder="-"
                className={fieldInput}
              />
            ) : (
              <p className={readOnlyText}>{device.merk || "-"}</p>
            )}
          </div>
          <div className={isAdmin ? fieldWrap : ""}>
            <label className={fieldLabel}>Tipe/Model</label>
            {isAdmin ? (
              <input
                name="tipe"
                defaultValue={device.tipe ?? ""}
                placeholder="-"
                className={fieldInput}
              />
            ) : (
              <p className={readOnlyText}>{device.tipe || "-"}</p>
            )}
          </div>
          <div className={isAdmin ? fieldWrap : ""}>
            <label className={fieldLabel}>No. Seri</label>
            {isAdmin ? (
              <input
                name="serial_number"
                defaultValue={device.serialNumber ?? ""}
                placeholder="-"
                className={fieldInput}
              />
            ) : (
              <p className={readOnlyText}>{device.serialNumber || "-"}</p>
            )}
          </div>
        </div>

        {dynamicFields.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="mb-2 flex items-center gap-2">
              <ListChecks className="h-4 w-4 text-indigo-500" />
              <p className="text-xs font-semibold text-slate-500">
                Spesifikasi {selectedTypeName}
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {dynamicFields.map((field) => (
                <div key={field} className={isAdmin ? fieldWrap : ""}>
                  <label className={fieldLabel}>{field}</label>
                  {isAdmin ? (
                    <input
                      name={"attr_" + field}
                      defaultValue={attrValue(field)}
                      placeholder="-"
                      className={fieldInput + " bg-white"}
                    />
                  ) : (
                    <p className={readOnlyText}>{attrValue(field) || "-"}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className={isAdmin ? fieldWrap : ""}>
            <label className={fieldLabel}>Status</label>
            {isAdmin ? (
              <SearchableSelect
                name="status"
                value={status}
                onChange={(val) => setStatus(val || device.status)}
                options={statusSelectOptions}
                variant="underline"
                allowClear={false}
                placeholder="Pilih status…"
              />
            ) : (
              <p className={readOnlyText}>{status}</p>
            )}
          </div>
          <div className={isAdmin ? fieldWrap : ""}>
            <label className={fieldLabel}>Tgl Beli</label>
            {isAdmin ? (
              <input
                name="tgl_beli"
                type="date"
                value={tglBeliInput}
                onChange={(e) => setTglBeliInput(e.target.value)}
                className={fieldInput}
              />
            ) : (
              <p className={readOnlyText}>
                {formatDateReadOnly(device.tglBeli)}
              </p>
            )}
          </div>
          <div className={isAdmin ? fieldWrap : ""}>
            <label className={fieldLabel}>Harga Beli</label>
            {isAdmin ? (
              <RupiahInput
                key={`detail-harga-${device.id}-${device.hargaBeli ?? ""}`}
                name="harga_beli"
                defaultValue={device.hargaBeli}
                variant="underline"
                placeholder="10.000.000"
              />
            ) : (
              <p className={readOnlyText}>
                {device.hargaBeli !== null
                  ? `Rp ${device.hargaBeli.toLocaleString("id-ID")}`
                  : "-"}
              </p>
            )}
          </div>
          <div className={isAdmin ? fieldWrap : ""}>
            <label className={fieldLabel}>Pengguna</label>
            {isAdmin ? (
              <SearchableSelect
                name="user_id"
                value={userId}
                onChange={setUserId}
                options={userOptions}
                variant="underline"
                placeholder="Belum ada"
              />
            ) : (
              <p className={readOnlyText}>{userName}</p>
            )}
          </div>
        </div>

        {isAdmin && status !== device.status && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3">
            <p className="mb-2 text-xs font-semibold text-amber-800">
              Perubahan Status: {device.status} → {status}
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-amber-900/80">
                  Tanggal Efektif Perubahan Status
                </label>
                <DateInputWithToday
                  name="tgl_status_efektif"
                  value={tglStatusEfektif}
                  onChange={setTglStatusEfektif}
                  variant="box"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-amber-900/80">
                  Catatan Perubahan (Opsional)
                </label>
                <input
                  name="catatan_status"
                  type="text"
                  value={catatanStatus}
                  onChange={(e) => setCatatanStatus(e.target.value)}
                  placeholder="mis. Rusak total motherboard / Dihibahkan ke cabang..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
          </div>
        )}

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-indigo-500" />
              <p className="text-xs font-semibold text-slate-600">
                Informasi Garansi
              </p>
            </div>
            <BadgeGaransi device={garansiPreview} compact />
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className={isAdmin ? fieldWrap : ""}>
              <label className={fieldLabel}>Tgl Akhir Garansi</label>
              {isAdmin ? (
                <input
                  name="tgl_garansi_berakhir"
                  type="date"
                  value={tanggalGaransiNonaktif ? "" : tglGaransiBerakhir}
                  onChange={(e) => setTglGaransiBerakhir(e.target.value)}
                  disabled={tanggalGaransiNonaktif}
                  className={
                    fieldInput +
                    " bg-white/80 disabled:cursor-not-allowed disabled:opacity-50"
                  }
                />
              ) : (
                <p className={readOnlyText}>
                  {formatTanggalGaransiId(hitungTglGaransiBerakhirKey(device))}
                </p>
              )}
            </div>

            <div className={isAdmin ? fieldWrap : ""}>
              <label className={fieldLabel}>Jenis Garansi</label>
              {isAdmin ? (
                <SearchableSelect
                  name="jenis_garansi"
                  value={jenisGaransi}
                  onChange={(val) => {
                    setJenisGaransi(val);
                    if (isGaransiTanpaTanggal({ jenisGaransi: val })) {
                      setTglGaransiBerakhir("");
                    }
                  }}
                  options={jenisGaransiOptions}
                  variant="underline"
                  placeholder="Pilih jenis garansi…"
                />
              ) : (
                <p className={readOnlyText}>{device.jenisGaransi || "-"}</p>
              )}
            </div>

            <div className={isAdmin ? fieldWrap : ""}>
              <label className={fieldLabel}>Vendor / Service Center</label>
              {isAdmin ? (
                <input
                  name="vendor_garansi"
                  value={vendorGaransi}
                  onChange={(e) => setVendorGaransi(e.target.value)}
                  placeholder="mis. Lenovo Resmi / PT ABC"
                  className={fieldInput + " bg-white/80"}
                />
              ) : (
                <p className={readOnlyText}>{device.vendorGaransi || "-"}</p>
              )}
            </div>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className={isAdmin ? fieldWrap : ""}>
            <label className={fieldLabel}>Perusahaan</label>
            {isAdmin ? (
              <SearchableSelect
                name="company_id"
                value={companyId}
                onChange={handleCompanyChange}
                options={companyOptions}
                variant="underline"
                placeholder="Belum ditempatkan"
              />
            ) : (
              <p className={readOnlyText}>{companyName}</p>
            )}
          </div>
          <div className={isAdmin ? fieldWrap : ""}>
            <label className={fieldLabel}>Cabang</label>
            {isAdmin ? (
              <SearchableSelect
                name="branch_id"
                value={branchId}
                onChange={setBranchId}
                options={branchOptions}
                disabled={!companyId}
                variant="underline"
                placeholder={companyId ? "Pilih cabang…" : "Pilih PT dulu"}
              />
            ) : (
              <p className={readOnlyText}>{branchName}</p>
            )}
          </div>
        </div>

        <div className={isAdmin ? fieldWrap : ""}>
          <label className={fieldLabel}>Keterangan</label>
          {isAdmin ? (
            <textarea
              name="keterangan"
              rows={2}
              defaultValue={device.keterangan ?? ""}
              placeholder="-"
              className={fieldTextarea}
            />
          ) : (
            <p className="whitespace-pre-line text-sm font-medium text-slate-800">
              {device.keterangan || "-"}
            </p>
          )}
        </div>
      </form>
    </section>
  );
}
