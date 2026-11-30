// src/app/(dashboard)/cabang/baris-cabang.tsx
"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { History, Network, Pencil, Trash2, X } from "lucide-react";
import { hapusCabang, updateCabang } from "./actions";

type Company = {
  id: number;
  nama: string;
};

type BranchRow = {
  id: number;
  nama: string;
  kota: string | null;
  companyId: number | null;
  company: { nama: string } | null;
  user: number;
  device: number;
};

export function BarisCabang({
  branch,
  nomor,
  companies,
  autoEditId,
  isAdmin = false,
  onNotify,
}: {
  branch: BranchRow;
  nomor: number;
  companies: Company[];
  autoEditId?: number | null;
  isAdmin?: boolean;
  onNotify?: (type: "success" | "error", message: string) => void;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (isAdmin && autoEditId && autoEditId === branch.id) {
      setErrorMsg(null);
      setEditing(true);
    }
  }, [isAdmin, autoEditId, branch.id]);

  function openEditModal() {
    if (!isAdmin) return;
    setErrorMsg(null);
    setEditing(true);
  }

  async function handleUpdate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const formData = new FormData(e.currentTarget);
      const res = await updateCabang(formData);
      if (!res.ok) {
        setErrorMsg(res.error);
        onNotify?.("error", res.error);
        return;
      }
      setEditing(false);
      onNotify?.(
        "success",
        `Data cabang "${branch.nama}" berhasil diperbarui.`,
      );
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleHapus() {
    if (deleting) return;
    if (!confirm(`Yakin ingin menghapus cabang "${branch.nama}"?`)) return;
    setDeleting(true);
    try {
      const formData = new FormData();
      formData.set("id", String(branch.id));
      const res = await hapusCabang(formData);
      if (!res.ok) {
        onNotify?.("error", res.error);
        return;
      }
      onNotify?.("success", `Cabang "${branch.nama}" berhasil dihapus.`);
      router.refresh();
    } finally {
      setDeleting(false);
    }
  }

  const inputClass =
    "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm transition-shadow focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500";

  return (
    <>
      <tr className="border-t border-slate-100 transition-colors hover:bg-slate-50/60">
        <td className="px-4 py-3 text-slate-500">{nomor}</td>

        <td className="px-4 py-3">
          <Link
            href={`/cabang/${branch.id}`}
            className="group flex min-w-0 items-center gap-2"
          >
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <Network className="h-4 w-4" />
            </span>
            <span className="min-w-0 truncate font-medium text-slate-800 group-hover:text-indigo-600">
              {branch.nama}
            </span>
          </Link>
        </td>

        <td className="truncate px-4 py-3 text-slate-600">
          {branch.kota ?? "-"}
        </td>

        <td className="truncate px-4 py-3 text-slate-600">
          {branch.company?.nama ?? "-"}
        </td>

        <td className="px-4 py-3 text-center tabular-nums text-slate-600">
          {branch.user}
        </td>

        <td className="px-4 py-3 text-center tabular-nums text-slate-600">
          {branch.device}
        </td>

        <td className="px-4 py-3">
          <div className="flex items-center justify-center gap-1">
            <Link
              href={`/cabang/${branch.id}`}
              title="Lihat detail & riwayat"
              aria-label="Detail"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100"
            >
              <History className="h-4 w-4" />
            </Link>

            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={openEditModal}
                  title="Edit"
                  aria-label="Edit"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-indigo-600 transition-colors hover:bg-indigo-50"
                >
                  <Pencil className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleHapus}
                  title="Hapus"
                  aria-label="Hapus"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-red-600 transition-colors hover:bg-red-50 disabled:opacity-40"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </>
            )}
          </div>
        </td>
      </tr>

      {isAdmin && editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Tutup modal"
            disabled={submitting}
            onClick={() => setEditing(false)}
            className="absolute inset-0 cursor-default bg-slate-900/40 backdrop-blur-sm"
          />

          <div className="relative w-full max-w-lg rounded-2xl bg-white text-left shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600">
                  <Network className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-semibold leading-tight text-slate-800">
                    Edit Cabang
                  </h2>
                  <p className="text-xs text-slate-400">
                    Perbarui informasi cabang
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={submitting}
                onClick={() => setEditing(false)}
                aria-label="Tutup"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleUpdate} className="grid gap-4 px-6 py-5">
              {errorMsg && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                  {errorMsg}
                </div>
              )}

              <input type="hidden" name="id" value={branch.id} />

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Nama Cabang
                </label>
                <input
                  name="nama"
                  defaultValue={branch.nama}
                  required
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Kota{" "}
                  <span className="font-normal text-slate-400">(opsional)</span>
                </label>
                <input
                  name="kota"
                  defaultValue={branch.kota ?? ""}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Perusahaan
                </label>
                <select
                  name="company_id"
                  defaultValue={branch.companyId ?? ""}
                  required
                  className={inputClass}
                >
                  <option value="" disabled>
                    Pilih perusahaan
                  </option>
                  {companies.map((company) => (
                    <option key={company.id} value={company.id}>
                      {company.nama}
                    </option>
                  ))}
                </select>
              </div>

              <div className="-mx-6 mt-1 flex justify-end gap-2 border-t border-slate-100 px-6 pt-4">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setEditing(false)}
                  className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-200 disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:opacity-60"
                >
                  {submitting ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
