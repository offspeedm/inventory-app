// src/app/(dashboard)/devices/[id]/riwayat-device.tsx
"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  User,
  Building2,
  Pencil,
  Trash2,
  Plus,
  Check,
  X,
  Wrench,
  ExternalLink,
  Calendar,
  Tag,
  History,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import {
  tambahRiwayatPengguna,
  updateRiwayatPengguna,
  hapusRiwayatPengguna,
  tambahRiwayatPenempatan,
  updateRiwayatPenempatan,
  hapusRiwayatPenempatan,
  tambahRiwayatStatus,
  updateRiwayatStatus,
  hapusRiwayatStatus,
} from "./actions";
import { SearchableSelect } from "@/components/searchable-select";
import { PaginasiRiwayat } from "./paginasi-riwayat";
import { urgencyColor, statusColor } from "@/config/ticket-fields";

type Option = { id: number; nama: string };
type Branch = Option & { companyId: number | null };

export type AssignmentItem = {
  id: number;
  userId: number | null;
  tglMulai: Date | string | null;
  tglSelesai: Date | string | null;
  user: { nama: string } | null;
};

export type PlacementItem = {
  id: number;
  companyId: number | null;
  branchId: number | null;
  tglMulai: Date | string;
  tglSelesai: Date | string | null;
  company: { nama: string } | null;
  branch: { nama: string } | null;
};

export type TicketItem = {
  id: number;
  noTiket: string | null;
  judul: string;
  kategori?: string | null;
  status: string;
  prioritas: string;
  tglLapor: Date | string;
  tglSelesai?: Date | string | null;
  deskripsi?: string | null;
  keluhan?: string | null;
  solusi?: string | null;
  tindakan?: string | null;
};

export type StatusHistoryItem = {
  id: number;
  statusLama: string | null;
  statusBaru: string;
  tglEfektif: Date | string;
  catatan: string | null;
  actor: { nama: string } | null;
};

const DEVICE_STATUS_LIST = [
  "Aktif",
  "Available",
  "Rusak",
  "Perbaikan",
  "Tidak dipakai",
  "Hilang",
  "Dihibahkan",
];

function deviceStatusBadge(status: string): string {
  switch (status) {
    case "Aktif":
      return "bg-emerald-100 text-emerald-700";
    case "Available":
      return "bg-sky-100 text-sky-700";
    case "Perbaikan":
      return "bg-amber-100 text-amber-700";
    case "Rusak":
      return "bg-orange-100 text-orange-700";
    case "Hilang":
      return "bg-red-100 text-red-700";
    case "Dihibahkan":
      return "bg-purple-100 text-purple-700";
    default:
      return "bg-slate-100 text-slate-600";
  }
}

function fmtTanggal(d: Date | string | null): string {
  if (!d) return "sekarang";
  return new Date(d).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function toDateInput(d: Date | string | null): string {
  if (!d) return "";
  return new Date(d).toISOString().slice(0, 10);
}

function hitungDurasi(
  mulai: Date | string | null,
  selesai: Date | string | null,
): string {
  if (!mulai) return "-";
  const start = new Date(mulai);
  const end = selesai ? new Date(selesai) : new Date();
  const diffDays = Math.max(
    0,
    Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)),
  );
  if (diffDays < 30) return `${diffDays} hari`;
  const bulan = Math.floor(diffDays / 30);
  const tahun = Math.floor(bulan / 12);
  const sisaBulan = bulan % 12;
  if (tahun > 0) {
    return sisaBulan > 0 ? `${tahun} thn ${sisaBulan} bln` : `${tahun} thn`;
  }
  return `${bulan} bln`;
}

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20";

// ============================================================================
// 1. KARTU RIWAYAT PENGGUNA
// ============================================================================
export function RiwayatPenggunaCard({
  deviceId,
  assignments,
  users,
  isAdmin = false,
}: {
  deviceId: number;
  assignments: AssignmentItem[];
  users: Option[];
  isAdmin?: boolean;
}) {
  const router = useRouter();
  const [editingId, setEditingId] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedAssignment, setSelectedAssignment] =
    useState<AssignmentItem | null>(null);

  const [userId, setUserId] = useState("");
  const [tglMulai, setTglMulai] = useState("");
  const [tglSelesai, setTglSelesai] = useState("");

  useEffect(() => {
    if (!selectedAssignment) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setSelectedAssignment(null);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedAssignment]);

  const userOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const u of users) {
      map.set(String(u.id), u.nama);
    }
    for (const a of assignments) {
      if (a.userId && a.user?.nama && !map.has(String(a.userId))) {
        map.set(String(a.userId), a.user.nama);
      }
    }
    return Array.from(map.entries()).map(([value, label]) => ({
      value,
      label,
    }));
  }, [users, assignments]);

  function mulaiEdit(item: AssignmentItem) {
    if (!isAdmin) return;
    setAdding(false);
    setEditingId(item.id);
    setUserId(item.userId ? String(item.userId) : "");
    setTglMulai(toDateInput(item.tglMulai));
    setTglSelesai(toDateInput(item.tglSelesai));
  }

  function mulaiTambah() {
    if (!isAdmin) return;
    setEditingId(null);
    setAdding(true);
    setUserId("");
    setTglMulai(new Date().toISOString().slice(0, 10));
    setTglSelesai("");
  }

  function batalForm() {
    setEditingId(null);
    setAdding(false);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!isAdmin) return;
    const formData = new FormData(e.currentTarget);
    setSaving(true);
    try {
      const res = adding
        ? await tambahRiwayatPengguna(formData)
        : await updateRiwayatPengguna(formData);
      if (!res.ok) {
        alert(res.error);
        return;
      }
      batalForm();
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    if (!isAdmin) return;
    if (!confirm("Hapus catatan riwayat pengguna ini?")) return;
    const formData = new FormData();
    formData.set("id", String(id));
    formData.set("device_id", String(deviceId));
    const res = await hapusRiwayatPengguna(formData);
    if (!res.ok) {
      alert(res.error);
      return;
    }
    if (editingId === id) batalForm();
    router.refresh();
  }

  function renderForm(id?: number) {
    return (
      <form
        onSubmit={handleSubmit}
        className="space-y-2.5 rounded-xl border border-amber-200 bg-amber-50/40 p-3"
      >
        {id !== undefined && <input type="hidden" name="id" value={id} />}
        <input type="hidden" name="device_id" value={deviceId} />

        <div>
          <label className="mb-1 block text-[11px] font-medium text-slate-600">
            Pengguna
          </label>
          <SearchableSelect
            name="user_id"
            value={userId}
            onChange={setUserId}
            options={userOptions}
            placeholder="Ketik nama pengguna…"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-600">
              Tanggal Mulai
            </label>
            <input
              type="date"
              name="tgl_mulai"
              value={tglMulai}
              onChange={(e) => setTglMulai(e.target.value)}
              required
              className={inputClass}
            />
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-[11px] font-medium text-slate-600">
                Tanggal Selesai
              </label>
              {tglSelesai && (
                <button
                  type="button"
                  onClick={() => setTglSelesai("")}
                  className="text-[10px] font-medium text-indigo-600 hover:underline"
                >
                  Sekarang
                </button>
              )}
            </div>
            <input
              type="date"
              name="tgl_selesai"
              value={tglSelesai}
              onChange={(e) => setTglSelesai(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>
        <p className="text-[10px] text-slate-400">
          Kosongkan tanggal selesai jika perangkat masih digunakan saat ini.
        </p>

        <div className="flex justify-end gap-1.5 pt-1">
          <button
            type="button"
            onClick={batalForm}
            disabled={saving}
            className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-medium text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100"
          >
            <X className="h-3.5 w-3.5" /> Batal
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            <Check className="h-3.5 w-3.5" />
            {saving ? "Menyimpan..." : "Simpan"}
          </button>
        </div>
      </form>
    );
  }

  return (
    <>
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <User className="h-4 w-4" />
            </span>
            <h2 className="font-semibold text-slate-800">Riwayat Pengguna</h2>
          </div>

          {isAdmin && !adding && (
            <button
              type="button"
              onClick={mulaiTambah}
              className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700 transition-colors hover:bg-amber-100"
            >
              <Plus className="h-3.5 w-3.5" /> Tambah
            </button>
          )}
        </div>

        {isAdmin && adding && <div className="mb-4">{renderForm()}</div>}

        {assignments.length === 0 && !adding ? (
          <p className="py-4 text-center text-sm text-slate-400">
            Belum ada riwayat pengguna.
          </p>
        ) : (
          <ul className="max-h-80 space-y-3 overflow-y-auto pr-1">
            {assignments.map((a) => (
              <li
                key={a.id}
                className="group relative border-l-2 border-slate-100 pl-4"
              >
                <span className="absolute -left-[5px] top-1.5 h-2 w-2 rounded-full bg-amber-500" />

                {isAdmin && editingId === a.id ? (
                  renderForm(a.id)
                ) : (
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => setSelectedAssignment(a)}
                        className="text-left text-sm font-medium text-slate-700 transition-colors hover:text-indigo-600 hover:underline cursor-pointer"
                      >
                        {a.user?.nama ?? "Tidak diketahui"}
                      </button>
                      <p className="text-xs text-slate-400">
                        {fmtTanggal(a.tglMulai)} — {fmtTanggal(a.tglSelesai)}
                      </p>
                    </div>

                    {isAdmin && (
                      <div className="flex shrink-0 items-center gap-0.5 opacity-70 transition-opacity group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={() => mulaiEdit(a)}
                          title="Edit riwayat pengguna"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-indigo-50 hover:text-indigo-600"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(a.id)}
                          title="Hapus riwayat pengguna"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Pop-up Detail User (Read-Only, 2 Tombol) */}
      {selectedAssignment && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setSelectedAssignment(null)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  <User className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-slate-800">
                    Detail Riwayat Pengguna
                  </h3>
                  <p className="text-xs text-slate-400">
                    Informasi penggunaan perangkat
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAssignment(null)}
                aria-label="Tutup pop-up"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-5 text-sm">
              <div>
                <p className="text-xs text-slate-400">Nama Pengguna</p>
                <p className="mt-0.5 text-base font-bold text-slate-800">
                  {selectedAssignment.user?.nama ?? "Tidak diketahui"}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={
                    "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium " +
                    (!selectedAssignment.tglSelesai
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-slate-100 text-slate-600")
                  }
                >
                  {!selectedAssignment.tglSelesai
                    ? "Pengguna Saat Ini"
                    : "Riwayat Sebelumnya"}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700">
                  Durasi:{" "}
                  {hitungDurasi(
                    selectedAssignment.tglMulai,
                    selectedAssignment.tglSelesai,
                  )}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                <div>
                  <p className="flex items-center gap-1 text-[11px] text-slate-400">
                    <Calendar className="h-3 w-3" /> Tanggal Mulai
                  </p>
                  <p className="mt-0.5 font-semibold text-slate-700">
                    {fmtTanggal(selectedAssignment.tglMulai)}
                  </p>
                </div>
                <div>
                  <p className="flex items-center gap-1 text-[11px] text-slate-400">
                    <Calendar className="h-3 w-3" /> Tanggal Selesai
                  </p>
                  <p className="mt-0.5 font-semibold text-slate-700">
                    {selectedAssignment.tglSelesai
                      ? fmtTanggal(selectedAssignment.tglSelesai)
                      : "Sekarang"}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3.5">
              {selectedAssignment.userId && (
                <Link
                  href={`/users/${selectedAssignment.userId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Ke Halaman User
                </Link>
              )}
              <button
                type="button"
                onClick={() => setSelectedAssignment(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// ============================================================================
// 2. KARTU RIWAYAT PENEMPATAN
// ============================================================================
export function RiwayatPenempatanCard({
  deviceId,
  placements,
  companies,
  branches,
  isAdmin = false,
}: {
  deviceId: number;
  placements: PlacementItem[];
  companies: Option[];
  branches: Branch[];
  isAdmin?: boolean;
}) {
  const router = useRouter();
  const [editingId, setEditingId] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);

  const [companyId, setCompanyId] = useState("");
  const [branchId, setBranchId] = useState("");
  const [tglMulai, setTglMulai] = useState("");
  const [tglSelesai, setTglSelesai] = useState("");

  const filteredBranches = useMemo(
    () =>
      companyId
        ? branches.filter((b) => b.companyId === Number(companyId))
        : [],
    [branches, companyId],
  );

  const companyOptions = useMemo(
    () => companies.map((c) => ({ value: String(c.id), label: c.nama })),
    [companies],
  );

  const branchOptions = useMemo(
    () => filteredBranches.map((b) => ({ value: String(b.id), label: b.nama })),
    [filteredBranches],
  );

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

  function mulaiEdit(item: PlacementItem) {
    if (!isAdmin) return;
    setAdding(false);
    setEditingId(item.id);
    setCompanyId(item.companyId ? String(item.companyId) : "");
    setBranchId(item.branchId ? String(item.branchId) : "");
    setTglMulai(toDateInput(item.tglMulai));
    setTglSelesai(toDateInput(item.tglSelesai));
  }

  function mulaiTambah() {
    if (!isAdmin) return;
    setEditingId(null);
    setAdding(true);
    setCompanyId("");
    setBranchId("");
    setTglMulai(new Date().toISOString().slice(0, 10));
    setTglSelesai("");
  }

  function batalForm() {
    setEditingId(null);
    setAdding(false);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!isAdmin) return;
    const formData = new FormData(e.currentTarget);
    setSaving(true);
    try {
      const res = adding
        ? await tambahRiwayatPenempatan(formData)
        : await updateRiwayatPenempatan(formData);
      if (!res.ok) {
        alert(res.error);
        return;
      }
      batalForm();
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    if (!isAdmin) return;
    if (!confirm("Hapus catatan riwayat penempatan ini?")) return;
    const formData = new FormData();
    formData.set("id", String(id));
    formData.set("device_id", String(deviceId));
    const res = await hapusRiwayatPenempatan(formData);
    if (!res.ok) {
      alert(res.error);
      return;
    }
    if (editingId === id) batalForm();
    router.refresh();
  }

  function renderForm(id?: number) {
    return (
      <form
        onSubmit={handleSubmit}
        className="space-y-2.5 rounded-xl border border-emerald-200 bg-emerald-50/40 p-3"
      >
        {id !== undefined && <input type="hidden" name="id" value={id} />}
        <input type="hidden" name="device_id" value={deviceId} />

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-600">
              Perusahaan
            </label>
            <SearchableSelect
              name="company_id"
              value={companyId}
              onChange={handleCompanyChange}
              options={companyOptions}
              placeholder="Ketik perusahaan…"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-600">
              Cabang
            </label>
            <SearchableSelect
              name="branch_id"
              value={branchId}
              onChange={setBranchId}
              options={branchOptions}
              disabled={!companyId}
              placeholder={companyId ? "Ketik cabang…" : "Pilih PT dulu"}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-600">
              Tanggal Mulai
            </label>
            <input
              type="date"
              name="tgl_mulai"
              value={tglMulai}
              onChange={(e) => setTglMulai(e.target.value)}
              required
              className={inputClass}
            />
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-[11px] font-medium text-slate-600">
                Tanggal Selesai
              </label>
              {tglSelesai && (
                <button
                  type="button"
                  onClick={() => setTglSelesai("")}
                  className="text-[10px] font-medium text-indigo-600 hover:underline"
                >
                  Sekarang
                </button>
              )}
            </div>
            <input
              type="date"
              name="tgl_selesai"
              value={tglSelesai}
              onChange={(e) => setTglSelesai(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>
        <p className="text-[10px] text-slate-400">
          Kosongkan tanggal selesai jika masih ditempatkan di lokasi ini.
        </p>

        <div className="flex justify-end gap-1.5 pt-1">
          <button
            type="button"
            onClick={batalForm}
            disabled={saving}
            className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-medium text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100"
          >
            <X className="h-3.5 w-3.5" /> Batal
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            <Check className="h-3.5 w-3.5" />
            {saving ? "Menyimpan..." : "Simpan"}
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
            <Building2 className="h-4 w-4" />
          </span>
          <h2 className="font-semibold text-slate-800">Riwayat Penempatan</h2>
        </div>

        {isAdmin && !adding && (
          <button
            type="button"
            onClick={mulaiTambah}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 transition-colors hover:bg-emerald-100"
          >
            <Plus className="h-3.5 w-3.5" /> Tambah
          </button>
        )}
      </div>

      {isAdmin && adding && <div className="mb-4">{renderForm()}</div>}

      {placements.length === 0 && !adding ? (
        <p className="py-4 text-center text-sm text-slate-400">
          Belum ada riwayat penempatan.
        </p>
      ) : (
        <ul className="max-h-80 space-y-3 overflow-y-auto pr-1">
          {placements.map((p) => (
            <li
              key={p.id}
              className="group relative border-l-2 border-slate-100 pl-4"
            >
              <span className="absolute -left-[5px] top-1.5 h-2 w-2 rounded-full bg-emerald-500" />

              {isAdmin && editingId === p.id ? (
                renderForm(p.id)
              ) : (
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-700">
                      {p.company?.nama ?? "-"}
                      {p.branch ? ` — ${p.branch.nama}` : ""}
                    </p>
                    <p className="text-xs text-slate-400">
                      {fmtTanggal(p.tglMulai)} — {fmtTanggal(p.tglSelesai)}
                    </p>
                  </div>

                  {isAdmin && (
                    <div className="flex shrink-0 items-center gap-0.5 opacity-70 transition-opacity group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => mulaiEdit(p)}
                        title="Edit riwayat penempatan"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-indigo-50 hover:text-indigo-600"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(p.id)}
                        title="Hapus riwayat penempatan"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ============================================================================
// 3. KARTU RIWAYAT TROUBLESHOOTING + POP-UP DETAIL (2 TOMBOL)
// ============================================================================
export function RiwayatTroubleshootingCard({
  tickets,
}: {
  tickets: TicketItem[];
}) {
  const [selectedTicket, setSelectedTicket] = useState<TicketItem | null>(null);

  useEffect(() => {
    if (!selectedTicket) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setSelectedTicket(null);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedTicket]);

  const detailDeskripsi =
    selectedTicket?.deskripsi || selectedTicket?.keluhan || null;
  const detailSolusi =
    selectedTicket?.solusi || selectedTicket?.tindakan || null;

  return (
    <>
      <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
            <Wrench className="h-4 w-4" />
          </span>
          <h2 className="font-semibold text-slate-800">
            Riwayat Troubleshooting{" "}
            <span className="text-sm font-normal text-slate-400">
              ({tickets.length})
            </span>
          </h2>
        </div>

        <PaginasiRiwayat emptyText="Belum ada tiket troubleshoot.">
          {tickets.map((t) => (
            <li
              key={t.id}
              className="relative border-l-2 border-slate-100 pl-4"
            >
              <span className="absolute -left-[5px] top-1.5 h-2 w-2 rounded-full bg-rose-500" />
              <button
                type="button"
                onClick={() => setSelectedTicket(t)}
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
        </PaginasiRiwayat>
      </div>

      {/* Pop-up Detail Riwayat Trouble (Read-Only, 2 Tombol) */}
      {selectedTicket && (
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
                    {selectedTicket.tglSelesai
                      ? fmtTanggal(selectedTicket.tglSelesai)
                      : "-"}
                  </p>
                </div>
              </div>

              {detailDeskripsi && (
                <div>
                  <p className="text-xs font-medium text-slate-400">
                    Deskripsi / Keluhan
                  </p>
                  <p className="mt-1 whitespace-pre-line rounded-xl border border-slate-100 bg-slate-50/50 p-3 text-xs leading-relaxed text-slate-700">
                    {detailDeskripsi}
                  </p>
                </div>
              )}

              {detailSolusi && (
                <div>
                  <p className="text-xs font-medium text-slate-400">
                    Solusi / Penanganan
                  </p>
                  <p className="mt-1 whitespace-pre-line rounded-xl border border-emerald-100 bg-emerald-50/40 p-3 text-xs leading-relaxed text-slate-700">
                    {detailSolusi}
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
        </div>
      )}
    </>
  );
}

// ============================================================================
// 4. KARTU RIWAYAT STATUS PERANGKAT (UNTUK AUDIT & REKONSILIASI TAHUNAN)
// ============================================================================
export function RiwayatStatusCard({
  deviceId,
  histories,
  isAdmin = false,
}: {
  deviceId: number;
  histories: StatusHistoryItem[];
  isAdmin?: boolean;
}) {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const pageSize = 5;
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [newStatus, setNewStatus] = useState("Aktif");
  const [newDate, setNewDate] = useState(() =>
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date()),
  );
  const [newCatatan, setNewCatatan] = useState("");

  const [editStatus, setEditStatus] = useState("Aktif");
  const [editDate, setEditDate] = useState("");
  const [editCatatan, setEditCatatan] = useState("");

  const totalPages = Math.max(1, Math.ceil(histories.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = useMemo(
    () => histories.slice((safePage - 1) * pageSize, safePage * pageSize),
    [histories, safePage, pageSize],
  );

  function mulaiEdit(item: StatusHistoryItem) {
    setAdding(false);
    setErrorMsg(null);
    setEditingId(item.id);
    setEditStatus(item.statusBaru);
    setEditDate(toDateInput(item.tglEfektif));
    setEditCatatan(item.catatan ?? "");
  }

  async function handleTambah(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!isAdmin) return;
    setSaving(true);
    setErrorMsg(null);
    const fd = new FormData();
    fd.set("device_id", String(deviceId));
    fd.set("status_baru", newStatus);
    fd.set("tgl_efektif", newDate);
    fd.set("catatan", newCatatan);
    const res = await tambahRiwayatStatus(fd);
    setSaving(false);
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    setAdding(false);
    setNewCatatan("");
    router.refresh();
  }

  async function handleUpdate(e: FormEvent<HTMLFormElement>, id: number) {
    e.preventDefault();
    if (!isAdmin) return;
    setSaving(true);
    setErrorMsg(null);
    const fd = new FormData();
    fd.set("id", String(id));
    fd.set("device_id", String(deviceId));
    fd.set("status_baru", editStatus);
    fd.set("tgl_efektif", editDate);
    fd.set("catatan", editCatatan);
    const res = await updateRiwayatStatus(fd);
    setSaving(false);
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    setEditingId(null);
    router.refresh();
  }

  async function handleHapus(id: number) {
    if (!isAdmin) return;
    if (!window.confirm("Hapus catatan riwayat status ini?")) return;
    setSaving(true);
    setErrorMsg(null);
    const fd = new FormData();
    fd.set("id", String(id));
    fd.set("device_id", String(deviceId));
    const res = await hapusRiwayatStatus(fd);
    setSaving(false);
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    router.refresh();
  }

  return (
    <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
            <History className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-semibold text-slate-800">
              Riwayat Status Perangkat{" "}
              <span className="text-sm font-normal text-slate-400">
                ({histories.length})
              </span>
            </h2>
            <p className="text-xs text-slate-400">
              Dasar perhitungan Laporan Rekonsiliasi &amp; Mutasi Aset Tahunan.
            </p>
          </div>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              setEditingId(null);
              setErrorMsg(null);
              setAdding((v) => !v);
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-700 transition hover:bg-violet-100 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            {adding ? "Batal" : "Tambah Catatan Status"}
          </button>
        )}
      </div>

      {errorMsg && (
        <p className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-600">
          {errorMsg}
        </p>
      )}

      {isAdmin && adding && (
        <form
          onSubmit={handleTambah}
          className="mb-4 grid gap-3 rounded-xl border border-violet-200 bg-violet-50/40 p-3 sm:grid-cols-4"
        >
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-600">
              Status Baru
            </label>
            <select
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value)}
              className={inputClass}
            >
              {DEVICE_STATUS_LIST.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-600">
              Tanggal Efektif
            </label>
            <input
              type="date"
              required
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-600">
              Catatan
            </label>
            <input
              type="text"
              value={newCatatan}
              onChange={(e) => setNewCatatan(e.target.value)}
              placeholder="Opsional..."
              className={inputClass}
            />
          </div>
          <div className="flex items-end gap-1.5">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-50 cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" /> Simpan
            </button>
            <button
              type="button"
              onClick={() => setAdding(false)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </form>
      )}

      {histories.length === 0 ? (
        <p className="py-6 text-center text-xs text-slate-400">
          Belum ada catatan riwayat perubahan status.
        </p>
      ) : (
        <>
          <div className="divide-y divide-slate-100">
            {paged.map((item) =>
              editingId === item.id && isAdmin ? (
                <form
                  key={item.id}
                  onSubmit={(e) => handleUpdate(e, item.id)}
                  className="grid gap-2.5 bg-violet-50/40 p-3 sm:grid-cols-4"
                >
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600">
                      Status
                    </label>
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value)}
                      className={inputClass}
                    >
                      {DEVICE_STATUS_LIST.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600">
                      Tanggal Efektif
                    </label>
                    <input
                      type="date"
                      required
                      value={editDate}
                      onChange={(e) => setEditDate(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600">
                      Catatan
                    </label>
                    <input
                      type="text"
                      value={editCatatan}
                      onChange={(e) => setEditCatatan(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div className="flex items-end gap-1.5">
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-50 cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" /> Simpan
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </form>
              ) : (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {item.statusLama ? (
                        <>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${deviceStatusBadge(item.statusLama)}`}
                          >
                            {item.statusLama}
                          </span>
                          <ArrowRight className="h-3 w-3 text-slate-400" />
                        </>
                      ) : (
                        <span className="text-[11px] text-slate-400">Awal:</span>
                      )}
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${deviceStatusBadge(item.statusBaru)}`}
                      >
                        {item.statusBaru}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600">
                        <Calendar className="h-3 w-3 text-slate-400" />
                        {fmtTanggal(item.tglEfektif)}
                      </span>
                      {item.actor?.nama && (
                        <span className="text-[11px] text-slate-400">
                          oleh {item.actor.nama}
                        </span>
                      )}
                    </div>
                    {item.catatan && (
                      <p className="text-xs text-slate-500">{item.catatan}</p>
                    )}
                  </div>

                  {isAdmin && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => mulaiEdit(item)}
                        title="Ubah tanggal efektif atau catatan"
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-indigo-50 hover:text-indigo-600 cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      {histories.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleHapus(item.id)}
                          title="Hapus catatan riwayat"
                          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ),
            )}
          </div>

          {histories.length > pageSize && (
            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
              <span>
                {(safePage - 1) * pageSize + 1}–
                {Math.min(safePage * pageSize, histories.length)} dari{" "}
                {histories.length}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  aria-label="Halaman sebelumnya"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <span className="px-1 font-medium text-slate-700">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  aria-label="Halaman berikutnya"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
