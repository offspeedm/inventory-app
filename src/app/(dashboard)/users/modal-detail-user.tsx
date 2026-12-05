// src/app/(dashboard)/users/modal-detail-user.tsx
"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  X,
  Pencil,
  Laptop,
  History,
  Wrench,
  Loader2,
  ExternalLink,
  Eye,
  EyeOff,
  Check,
} from "lucide-react";
import { updateUser } from "./actions";
import { SearchableSelect } from "@/components/searchable-select";
import { normalizeRole } from "@/lib/role";

export type UserSummary = {
  id: number;
  nama: string;
  email: string;
  jabatan?: string | null;
  role?: string;
  divisi: string | null;
  noTelp: string | null;
  status: string;
  companyId: number | null;
  branchId: number | null;
  company?: { id: number; nama: string } | null;
  branch?: { id: number; nama: string } | null;
};

type CompanyOption = { id: number; nama: string };
type BranchOption = { id: number; nama: string; companyId: number | null };

type UserDetailResponse = UserSummary & {
  devices: {
    id: number;
    nama: string;
    kodeInventaris: string | null;
    merk: string | null;
    tipe: string | null;
    status: string;
    type?: { nama: string } | null;
  }[];
  assignments: {
    id: number;
    tglMulai: string;
    tglSelesai: string | null;
    device: {
      id: number;
      nama: string;
      kodeInventaris: string | null;
      merk: string | null;
      tipe: string | null;
    };
  }[];
  tickets: {
    id: number;
    noTiket: string | null;
    judul?: string | null;
    status: string;
    tglLapor: string;
    device?: {
      id: number;
      nama: string;
      kodeInventaris: string | null;
    } | null;
  }[];
};

const DIVISI_LIST = [
  "Others",
  "Admin - HR",
  "Operational",
  "Finance - Accounting",
  "Billing",
  "IT-CI-BD",
  "Management",
  "Sales",
];

const ROLE_OPTIONS = [
  { value: "User", label: "User (Hanya Lihat)" },
  { value: "Admin", label: "Admin (Akses Penuh)" },
];

const STATUS_OPTIONS = [
  { value: "Aktif", label: "Aktif" },
  { value: "Non-Aktif", label: "Non-Aktif" },
];

function formatTanggal(isoDate: string | null | undefined): string {
  if (!isoDate) return "Sekarang";
  return new Date(isoDate).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getInisial(nama: string): string {
  return nama
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export default function ModalDetailUser({
  user,
  open,
  onClose,
  onEditClick,
  openInNewTab = false,
  companies = [],
  branches = [],
  isAdmin = true,
}: {
  user: UserSummary;
  open: boolean;
  onClose: () => void;
  onEditClick?: () => void;
  openInNewTab?: boolean;
  companies?: CompanyOption[];
  branches?: BranchOption[];
  isAdmin?: boolean;
}) {
  const router = useRouter();
  const [detail, setDetail] = useState<UserDetailResponse | null>(null);
  const [loadedUserId, setLoadedUserId] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [editing, setEditing] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [selectedDivisi, setSelectedDivisi] = useState(user.divisi ?? "");
  const [selectedCompanyId, setSelectedCompanyId] = useState(
    user.companyId ? String(user.companyId) : "",
  );
  const [selectedBranchId, setSelectedBranchId] = useState(
    user.branchId ? String(user.branchId) : "",
  );
  const [selectedRole, setSelectedRole] = useState(normalizeRole(user.role));
  const [selectedStatus, setSelectedStatus] = useState(user.status);
  const [editErrorMsg, setEditErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;

    let active = true;

    fetch(`/api/users/${user.id}`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Gagal memuat detail user.");
        return json as UserDetailResponse;
      })
      .then((data) => {
        if (active) {
          setDetail(data);
          setErrorMsg(null);
          setLoadedUserId(user.id);
        }
      })
      .catch((err: Error) => {
        if (active) {
          setErrorMsg(err.message);
          setLoadedUserId(user.id);
        }
      });

    return () => {
      active = false;
    };
  }, [open, user.id, reloadKey]);

  const activeDetail = detail?.id === user.id ? detail : null;
  const dataTampil = activeDetail ?? user;

  const divisiOptions = useMemo(() => {
    const set = new Set(DIVISI_LIST);
    if (dataTampil.divisi?.trim()) set.add(dataTampil.divisi.trim());
    return Array.from(set).map((d) => ({ value: d, label: d }));
  }, [dataTampil.divisi]);

  const companyOptions = useMemo(
    () => companies.map((c) => ({ value: String(c.id), label: c.nama })),
    [companies],
  );

  const branchOptions = useMemo(() => {
    const list = selectedCompanyId
      ? branches.filter(
          (b) =>
            b.companyId === null || String(b.companyId) === selectedCompanyId,
        )
      : branches;
    return list.map((b) => ({ value: String(b.id), label: b.nama }));
  }, [branches, selectedCompanyId]);

  if (!open) return null;

  const loading = loadedUserId !== user.id;
  const tiketAktifCount =
    activeDetail?.tickets.filter(
      (t) =>
        t.status.toLowerCase() !== "selesai" &&
        t.status.toLowerCase() !== "closed",
    ).length ?? 0;

  function mulaiEditInline() {
    setEditErrorMsg(null);
    setSuccessMsg(null);
    setShowPassword(false);
    setSelectedDivisi(dataTampil.divisi ?? "");
    setSelectedCompanyId(
      dataTampil.companyId ? String(dataTampil.companyId) : "",
    );
    setSelectedBranchId(dataTampil.branchId ? String(dataTampil.branchId) : "");
    setSelectedRole(normalizeRole(dataTampil.role));
    setSelectedStatus(dataTampil.status);
    setEditing(true);
  }

  function tutupModal() {
    if (submitting) return;
    setEditing(false);
    setEditErrorMsg(null);
    setSuccessMsg(null);
    onClose();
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
        (b.companyId === null || String(b.companyId) === nextCompanyId),
    );
    if (!stillValid) {
      setSelectedBranchId("");
    }
  }

  async function handleUpdateInline(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setEditErrorMsg(null);
    setSuccessMsg(null);

    try {
      const formData = new FormData(e.currentTarget);
      const res = await updateUser(user.id, formData);
      if (!res.ok) {
        setEditErrorMsg(res.error);
        return;
      }
      setEditing(false);
      setSuccessMsg(`Data user "${dataTampil.nama}" berhasil diperbarui.`);
      setReloadKey((k) => k + 1);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      onClick={tutupModal}
    >
      <div
        className={`flex max-h-[90vh] w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl transition-all ${
          editing ? "max-w-lg" : "max-w-4xl"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Pop-up */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-sm font-bold text-white">
              {getInisial(dataTampil.nama)}
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                {editing ? `Edit Data User` : dataTampil.nama}
              </h2>
              <p className="text-xs text-slate-500">
                {dataTampil.divisi || "User"} ·{" "}
                <span
                  className={
                    dataTampil.status === "Aktif"
                      ? "font-medium text-emerald-600"
                      : "font-medium text-rose-600"
                  }
                >
                  {dataTampil.status}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!openInNewTab && !editing && onEditClick && (
              <button
                type="button"
                onClick={() => {
                  tutupModal();
                  onEditClick();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-indigo-700"
              >
                <Pencil className="h-4 w-4" />
                Edit User
              </button>
            )}
            <button
              type="button"
              disabled={submitting}
              onClick={tutupModal}
              aria-label="Tutup pop-up"
              className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700 disabled:opacity-50 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Mode Form Edit User di dalam Pop-up */}
        {editing ? (
          <form
            onSubmit={handleUpdateInline}
            className="flex flex-1 flex-col overflow-hidden"
          >
            <div className="space-y-3.5 overflow-y-auto p-6">
              {editErrorMsg && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {editErrorMsg}
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  name="nama"
                  defaultValue={dataTampil.nama}
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Email
                  </label>
                  <input
                    type="email"
                    name="email"
                    defaultValue={dataTampil.email}
                    required
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    No. Telepon
                  </label>
                  <input
                    type="text"
                    name="noTelp"
                    defaultValue={dataTampil.noTelp ?? ""}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Jabatan
                  </label>
                  <input
                    type="text"
                    name="jabatan"
                    defaultValue={dataTampil.jabatan ?? ""}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Divisi
                  </label>
                  <SearchableSelect
                    name="divisi"
                    value={selectedDivisi}
                    onChange={setSelectedDivisi}
                    options={divisiOptions}
                    placeholder="Ketik atau pilih divisi..."
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Role
                  </label>
                  <SearchableSelect
                    name="role"
                    value={selectedRole}
                    onChange={(val) => setSelectedRole(val || "User")}
                    options={ROLE_OPTIONS}
                    allowClear={false}
                    placeholder="Pilih role..."
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Status
                  </label>
                  <SearchableSelect
                    name="status"
                    value={selectedStatus}
                    onChange={setSelectedStatus}
                    options={STATUS_OPTIONS}
                    allowClear={false}
                    placeholder="Pilih status..."
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Password Baru
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    name="password"
                    placeholder="Kosongkan jika tidak diubah"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 pr-10 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-6 py-3.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setEditing(false);
                  setEditErrorMsg(null);
                }}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
              >
                <Check className="h-4 w-4" />
                {submitting ? "Menyimpan..." : "Simpan Perubahan"}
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
                    Email
                  </span>
                  <p className="mt-0.5 text-sm font-medium text-slate-800 break-all">
                    {dataTampil.email}
                  </p>
                </div>
                <div>
                  <span className="text-xs font-medium text-slate-400">
                    No. Telepon
                  </span>
                  <p className="mt-0.5 text-sm font-medium text-slate-800">
                    {dataTampil.noTelp || "-"}
                  </p>
                </div>
                <div>
                  <span className="text-xs font-medium text-slate-400">
                    Divisi
                  </span>
                  <p className="mt-0.5 text-sm font-medium text-slate-800">
                    {dataTampil.divisi || "-"}
                  </p>
                </div>
                <div>
                  <span className="text-xs font-medium text-slate-400">
                    Perusahaan
                  </span>
                  <p className="mt-0.5 text-sm font-medium text-slate-800">
                    {dataTampil.company?.nama || "-"}
                  </p>
                </div>
                <div>
                  <span className="text-xs font-medium text-slate-400">
                    Cabang
                  </span>
                  <p className="mt-0.5 text-sm font-medium text-slate-800">
                    {dataTampil.branch?.nama || "-"}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-center">
                  <span className="block text-[11px] font-medium text-slate-400">
                    Perangkat / Tiket Aktif
                  </span>
                  <span className="text-sm font-bold text-slate-800">
                    {activeDetail
                      ? `${activeDetail.devices.length} / ${tiketAktifCount}`
                      : "..."}
                  </span>
                </div>
              </div>

              {loading ? (
                <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
                  <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
                  Memuat perangkat dan riwayat user...
                </div>
              ) : errorMsg ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                  {errorMsg}
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                      <div className="mb-3 flex items-center gap-2">
                        <Laptop className="h-4 w-4 text-indigo-600" />
                        <h3 className="text-sm font-semibold text-slate-800">
                          Perangkat Terdaftar Saat Ini (
                          {activeDetail?.devices.length ?? 0})
                        </h3>
                      </div>

                      {!activeDetail?.devices.length ? (
                        <p className="py-6 text-center text-xs text-slate-400">
                          Tidak ada perangkat yang terdaftar pada user ini.
                        </p>
                      ) : (
                        <div className="divide-y divide-slate-100">
                          {activeDetail.devices.map((dev) => (
                            <div
                              key={dev.id}
                              className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                            >
                              <div>
                                <Link
                                  href={`/devices/${dev.id}`}
                                  target={openInNewTab ? "_blank" : undefined}
                                  rel={
                                    openInNewTab
                                      ? "noopener noreferrer"
                                      : undefined
                                  }
                                  className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 hover:underline"
                                >
                                  {dev.nama}
                                  <ExternalLink className="h-3 w-3" />
                                </Link>

                                <p className="text-xs text-slate-400">
                                  {[dev.merk, dev.tipe]
                                    .filter(Boolean)
                                    .join(" · ") || "-"}
                                </p>
                              </div>
                              <div className="text-right">
                                <span className="block text-xs font-medium text-slate-600">
                                  {dev.type?.nama || "Perangkat"}
                                </span>
                                <span className="mt-1 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                                  {dev.status}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                      <div className="mb-3 flex items-center gap-2">
                        <History className="h-4 w-4 text-indigo-600" />
                        <h3 className="text-sm font-semibold text-slate-800">
                          Riwayat Penggunaan Perangkat (
                          {activeDetail?.assignments.length ?? 0})
                        </h3>
                      </div>

                      {!activeDetail?.assignments.length ? (
                        <p className="py-6 text-center text-xs text-slate-400">
                          Belum ada riwayat penggunaan perangkat.
                        </p>
                      ) : (
                        <div className="divide-y divide-slate-100">
                          {activeDetail.assignments.map((item) => (
                            <div
                              key={item.id}
                              className="py-2.5 first:pt-0 last:pb-0"
                            >
                              <Link
                                href={`/devices/${item.device.id}`}
                                target={openInNewTab ? "_blank" : undefined}
                                rel={
                                  openInNewTab
                                    ? "noopener noreferrer"
                                    : undefined
                                }
                                className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 hover:underline"
                              >
                                {item.device.nama}
                                <ExternalLink className="h-3 w-3" />
                              </Link>

                              <p className="mt-0.5 text-xs text-slate-400">
                                {formatTanggal(item.tglMulai)} sampai{" "}
                                {formatTanggal(item.tglSelesai)}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-4">
                    <div className="mb-3 flex items-center gap-2">
                      <Wrench className="h-4 w-4 text-rose-500" />
                      <h3 className="text-sm font-semibold text-slate-800">
                        Riwayat Troubleshooting (
                        {activeDetail?.tickets.length ?? 0})
                      </h3>
                    </div>

                    {!activeDetail?.tickets.length ? (
                      <p className="py-6 text-center text-xs text-slate-400">
                        Belum ada tiket troubleshooting yang berkaitan dengan
                        user ini.
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {activeDetail.tickets.map((tiket) => (
                          <div
                            key={tiket.id}
                            className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                          >
                            <div>
                              <Link
                                href={`/troubleshooting/${tiket.id}`}
                                target={openInNewTab ? "_blank" : undefined}
                                rel={
                                  openInNewTab
                                    ? "noopener noreferrer"
                                    : undefined
                                }
                                className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 hover:underline"
                              >
                                {tiket.judul ||
                                  tiket.noTiket ||
                                  `Tiket #${tiket.id}`}
                                <ExternalLink className="h-3 w-3" />
                              </Link>
                              {tiket.noTiket && (
                                <p className="text-xs font-mono text-slate-500">
                                  {tiket.noTiket}
                                </p>
                              )}
                              <p className="text-[11px] text-slate-400">
                                {formatTanggal(tiket.tglLapor)}
                                {tiket.device ? ` · ${tiket.device.nama}` : ""}
                              </p>
                            </div>
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                              {tiket.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Footer Pop-up */}
            <div className="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-6 py-3.5">
              {openInNewTab ? (
                <>
                  <a
                    href={`/users/${user.id}`}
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
                      onClick={mulaiEditInline}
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
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={tutupModal}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Tutup
                  </button>
                  {onEditClick && (
                    <button
                      type="button"
                      onClick={() => {
                        tutupModal();
                        onEditClick();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                    >
                      <Pencil className="h-4 w-4" />
                      Edit Data User
                    </button>
                  )}
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
