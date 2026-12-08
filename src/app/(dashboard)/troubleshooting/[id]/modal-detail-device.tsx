"use client";

import { useMemo, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  X,
  Pencil,
  Laptop,
  History,
  Wrench,
  ExternalLink,
  Check,
  AlertCircle,
} from "lucide-react";
import { urgencyColor, statusColor } from "@/config/ticket-fields";
import { SearchableSelect } from "@/components/searchable-select";
import { updateDeviceFromTroubleshoot } from "./device-actions";

export type DeviceModalData = {
  id: number;
  nama: string;
  kodeInventaris: string | null;
  merk: string | null;
  tipe: string | null;
  status: string;
  typeId: number | null;
  userId: number | null;
  companyId: number | null;
  branchId: number | null;
  type: { nama: string } | null;
  user: { id: number; nama: string; divisi: string | null } | null;
  company: { nama: string } | null;
  branch: { nama: string } | null;
  assignments: {
    id: number;
    tglMulai: string | null;
    tglSelesai: string | null;
    user: { id: number; nama: string; divisi: string | null } | null;
  }[];
  tickets: {
    id: number;
    noTiket: string | null;
    judul: string;
    status: string;
    prioritas: string;
    tglLapor: string;
  }[];
};

type Option = { id: number; nama: string };
type BranchOption = Option & { companyId: number | null };
type UserOption = Option & {
  divisi: string | null;
  companyId: number | null;
  branchId: number | null;
  status: string;
};

const DEFAULT_DEVICE_STATUS = [
  "Aktif",
  "Available",
  "Rusak",
  "Perbaikan",
  "Tidak dipakai",
  "Hilang",
  "Dihibahkan",
];

function formatTanggal(isoDate: string | null | undefined): string {
  if (!isoDate) return "Sekarang";
  const dt = new Date(isoDate);
  if (Number.isNaN(dt.getTime())) return "-";
  return dt.toLocaleDateString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function ModalDetailDevice({
  device,
  open,
  onClose,
  deviceTypes = [],
  users = [],
  companies = [],
  branches = [],
  isAdmin = false,
}: {
  device: DeviceModalData | null;
  open: boolean;
  onClose: () => void;
  deviceTypes?: Option[];
  users?: UserOption[];
  companies?: Option[];
  branches?: BranchOption[];
  isAdmin?: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [selectedTypeId, setSelectedTypeId] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("Aktif");
  const [selectedUserId, setSelectedUserId] = useState("");
  const [selectedCompanyId, setSelectedCompanyId] = useState("");
  const [selectedBranchId, setSelectedBranchId] = useState("");

  const typeOptions = useMemo(
    () => deviceTypes.map((t) => ({ value: String(t.id), label: t.nama })),
    [deviceTypes],
  );

  const statusOptions = useMemo(() => {
    const set = new Set(DEFAULT_DEVICE_STATUS);
    if (device?.status?.trim()) set.add(device.status.trim());
    return Array.from(set).map((s) => ({ value: s, label: s }));
  }, [device?.status]);

  const userOptions = useMemo(
    () =>
      users
        .filter(
          (u) =>
            (u.status ?? "").trim().toLowerCase() === "aktif" ||
            u.id === device?.userId,
        )
        .map((u) => ({
          value: String(u.id),
          label: u.nama,
          sublabel: u.divisi ?? undefined,
        })),
    [users, device?.userId],
  );

  const companyOptions = useMemo(
    () => companies.map((c) => ({ value: String(c.id), label: c.nama })),
    [companies],
  );

  const branchOptions = useMemo(() => {
    const list = selectedCompanyId
      ? branches.filter((b) => String(b.companyId) === selectedCompanyId)
      : branches;
    return list.map((b) => ({ value: String(b.id), label: b.nama }));
  }, [branches, selectedCompanyId]);

  if (!open || !device || typeof document === "undefined") return null;

  const tiketAktifCount = device.tickets.filter(
    (t) =>
      t.status.toLowerCase() !== "selesai" &&
      t.status.toLowerCase() !== "closed",
  ).length;

  function mulaiEdit() {
    if (!device) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setSelectedTypeId(device.typeId ? String(device.typeId) : "");
    setSelectedStatus(device.status || "Aktif");
    setSelectedUserId(device.userId ? String(device.userId) : "");
    setSelectedCompanyId(device.companyId ? String(device.companyId) : "");
    setSelectedBranchId(device.branchId ? String(device.branchId) : "");
    setEditing(true);
  }

  function tutupModal() {
    if (saving) return;
    setEditing(false);
    setErrorMsg(null);
    setSuccessMsg(null);
    onClose();
  }

  function handleUserChange(nextUserId: string) {
    setSelectedUserId(nextUserId);
    const u = users.find((x) => String(x.id) === nextUserId);
    if (u) {
      setSelectedCompanyId(u.companyId ? String(u.companyId) : "");
      setSelectedBranchId(u.branchId ? String(u.branchId) : "");
    }
  }

  function handleCompanyChange(nextCompanyId: string) {
    setSelectedCompanyId(nextCompanyId);
    if (!nextCompanyId) {
      setSelectedBranchId("");
      return;
    }
    const stillValid = branches.some(
      (b) =>
        String(b.id) === selectedBranchId &&
        String(b.companyId) === nextCompanyId,
    );
    if (!stillValid) {
      setSelectedBranchId("");
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!device || saving) return;
    setSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const formData = new FormData(e.currentTarget);
      const res = await updateDeviceFromTroubleshoot(device.id, formData);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setEditing(false);
      setSuccessMsg("Data perangkat berhasil diperbarui.");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  const inputClass =
    "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none";

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      onClick={tutupModal}
    >
      <div
        className={`flex max-h-[90vh] w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl transition-all ${
          editing ? "max-w-2xl" : "max-w-4xl"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Pop-up */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Laptop className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                {editing ? `Edit Perangkat · ${device.nama}` : device.nama}
              </h2>
              <p className="text-xs text-slate-500">
                {device.type?.nama || "Perangkat"}
                {device.kodeInventaris
                  ? ` · ${device.kodeInventaris}`
                  : ""} ·{" "}
                <span className="font-medium text-indigo-600">
                  {device.status}
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={tutupModal}
            aria-label="Tutup pop-up"
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700 disabled:opacity-50 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode Form Edit di dalam Pop-up */}
        {editing ? (
          <form
            onSubmit={handleSubmit}
            className="flex flex-1 flex-col overflow-hidden"
          >
            <div className="space-y-4 overflow-y-auto p-6">
              {errorMsg && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Nama Perangkat
                </label>
                <input
                  type="text"
                  name="nama"
                  defaultValue={device.nama}
                  required
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Jenis Perangkat
                  </label>
                  <SearchableSelect
                    name="typeId"
                    value={selectedTypeId}
                    onChange={setSelectedTypeId}
                    options={typeOptions}
                    placeholder="Pilih jenis perangkat..."
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Status
                  </label>
                  <SearchableSelect
                    name="status"
                    value={selectedStatus}
                    onChange={(val) => setSelectedStatus(val || "Aktif")}
                    options={statusOptions}
                    allowClear={false}
                    placeholder="Pilih status..."
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Merk
                  </label>
                  <input
                    type="text"
                    name="merk"
                    defaultValue={device.merk ?? ""}
                    placeholder="mis. Lenovo"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Tipe / Model
                  </label>
                  <input
                    type="text"
                    name="tipe"
                    defaultValue={device.tipe ?? ""}
                    placeholder="mis. Ideapad 3 14ITL6"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Pemegang Saat Ini
                </label>
                <SearchableSelect
                  name="userId"
                  value={selectedUserId}
                  onChange={handleUserChange}
                  options={userOptions}
                  placeholder="Ketik nama pemegang perangkat..."
                />
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Perusahaan
                  </label>
                  <SearchableSelect
                    name="companyId"
                    value={selectedCompanyId}
                    onChange={handleCompanyChange}
                    options={companyOptions}
                    placeholder="Ketik nama perusahaan..."
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Cabang
                  </label>
                  <SearchableSelect
                    name="branchId"
                    value={selectedBranchId}
                    onChange={setSelectedBranchId}
                    disabled={!selectedCompanyId}
                    options={branchOptions}
                    placeholder={
                      selectedCompanyId
                        ? "Ketik nama cabang..."
                        : "Pilih perusahaan dulu"
                    }
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-6 py-3.5">
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setEditing(false);
                  setErrorMsg(null);
                }}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
              >
                <Check className="h-4 w-4" />
                {saving ? "Menyimpan..." : "Simpan Perubahan"}
              </button>
            </div>
          </form>
        ) : (
          <>
            {/* Body Pop-up Read-Only */}
            <div className="space-y-6 overflow-y-auto p-6">
              {successMsg && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-700">
                  {successMsg}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200/80 bg-slate-50/40 p-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <span className="text-xs font-medium text-slate-400">
                    Kode Inventaris
                  </span>
                  <p className="mt-0.5 font-mono text-sm font-medium text-slate-800">
                    {device.kodeInventaris || "-"}
                  </p>
                </div>
                <div>
                  <span className="text-xs font-medium text-slate-400">
                    Jenis Perangkat
                  </span>
                  <p className="mt-0.5 text-sm font-medium text-slate-800">
                    {device.type?.nama || "-"}
                  </p>
                </div>
                <div>
                  <span className="text-xs font-medium text-slate-400">
                    Merk / Tipe
                  </span>
                  <p className="mt-0.5 text-sm font-medium text-slate-800">
                    {[device.merk, device.tipe].filter(Boolean).join(" · ") ||
                      "-"}
                  </p>
                </div>
                <div>
                  <span className="text-xs font-medium text-slate-400">
                    Pengguna Saat Ini
                  </span>
                  <p className="mt-0.5 text-sm font-medium text-slate-800">
                    {device.user?.id ? (
                      <a
                        href={`/users/${device.user.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-indigo-600 hover:underline"
                      >
                        {device.user.nama}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      "Belum ditugaskan"
                    )}
                    {device.user?.divisi ? (
                      <span className="block text-xs font-normal text-slate-400">
                        {device.user.divisi}
                      </span>
                    ) : null}
                  </p>
                </div>
                <div>
                  <span className="text-xs font-medium text-slate-400">
                    Penempatan
                  </span>
                  <p className="mt-0.5 flex flex-wrap items-center gap-1 text-sm font-medium text-slate-800">
                    {device.company?.nama ? (
                      device.companyId ? (
                        <a
                          href={`/perusahaan/${device.companyId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-indigo-600 hover:underline"
                        >
                          {device.company.nama}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <span>{device.company.nama}</span>
                      )
                    ) : null}
                    {device.company?.nama && device.branch?.nama ? (
                      <span className="text-slate-400">·</span>
                    ) : null}
                    {device.branch?.nama ? (
                      device.branchId ? (
                        <a
                          href={`/cabang/${device.branchId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-indigo-600 hover:underline"
                        >
                          {device.branch.nama}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <span>{device.branch.nama}</span>
                      )
                    ) : null}
                    {!device.company?.nama && !device.branch?.nama ? "-" : null}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-center">
                  <span className="block text-[11px] font-medium text-slate-400">
                    Total Tiket / Aktif
                  </span>
                  <span className="text-sm font-bold text-slate-800">
                    {device.tickets.length} / {tiketAktifCount}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="mb-3 flex items-center gap-2">
                    <History className="h-4 w-4 text-indigo-600" />
                    <h3 className="text-sm font-semibold text-slate-800">
                      Riwayat Pengguna ({device.assignments.length})
                    </h3>
                  </div>

                  {device.assignments.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-400">
                      Belum ada riwayat pengguna untuk perangkat ini.
                    </p>
                  ) : (
                    <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
                      {device.assignments.map((item) => (
                        <div
                          key={item.id}
                          className="py-2.5 first:pt-0 last:pb-0"
                        >
                          <p className="text-sm font-semibold text-slate-800">
                            {item.user?.id ? (
                              <a
                                href={`/users/${item.user.id}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-indigo-600 hover:underline"
                              >
                                {item.user.nama}
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            ) : (
                              item.user?.nama || "User tidak diketahui"
                            )}
                          </p>
                          {item.user?.divisi && (
                            <p className="text-xs text-slate-500">
                              {item.user.divisi}
                            </p>
                          )}
                          <p className="mt-0.5 text-xs text-slate-400">
                            {item.tglMulai ? formatTanggal(item.tglMulai) : "-"}{" "}
                            sampai {formatTanggal(item.tglSelesai)}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="mb-3 flex items-center gap-2">
                    <Wrench className="h-4 w-4 text-rose-500" />
                    <h3 className="text-sm font-semibold text-slate-800">
                      Riwayat Troubleshooting ({device.tickets.length})
                    </h3>
                  </div>

                  {device.tickets.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-400">
                      Belum ada tiket troubleshooting untuk perangkat ini.
                    </p>
                  ) : (
                    <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
                      {device.tickets.map((tiket) => (
                        <div
                          key={tiket.id}
                          className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                        >
                          <div className="min-w-0">
                            <a
                              href={`/troubleshooting/${tiket.id}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 hover:underline"
                            >
                              <span className="truncate">{tiket.judul}</span>
                              <ExternalLink className="h-3 w-3 shrink-0" />
                            </a>
                            <p className="text-[11px] text-slate-400">
                              {formatTanggal(tiket.tglLapor)}
                              {tiket.noTiket ? ` · ${tiket.noTiket}` : ""}
                            </p>
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-1">
                            <span
                              className={
                                "rounded-full px-2 py-0.5 text-[10px] font-medium " +
                                statusColor(tiket.status)
                              }
                            >
                              {tiket.status}
                            </span>
                            <span
                              className={
                                "rounded-full px-2 py-0.5 text-[10px] font-medium " +
                                urgencyColor(tiket.prioritas)
                              }
                            >
                              {tiket.prioritas}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Footer Pop-up */}
            <div className="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-6 py-3.5">
              <a
                href={`/devices/${device.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                <ExternalLink className="h-4 w-4 text-slate-500" />
                Buka Halaman
              </a>
              {isAdmin && (
                <button
                  type="button"
                  onClick={mulaiEdit}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-indigo-700 cursor-pointer"
                >
                  <Pencil className="h-4 w-4" />
                  Edit
                </button>
              )}
              <button
                type="button"
                onClick={tutupModal}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
