// src/app/(dashboard)/troubleshooting/baris-troubleshooting.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Pencil, Trash2, X, Wrench, History, Paperclip } from "lucide-react";
import { updateTiket, hapusTiket } from "./actions";
import {
  KATEGORI_MASALAH,
  URGENCY_OPTIONS,
  STATUS_OPTIONS,
  urgencyColor,
  statusColor,
} from "@/config/ticket-fields";
import { SearchableSelect } from "@/components/searchable-select";

const DEFAULT_DIVISI = [
  "Operational",
  "Finance - Accounting",
  "Admin - HR",
  "Billing",
  "IT-CI-BD",
  "Sales",
  "Management",
  "Others",
];

type Company = { id: number; nama: string };
type Branch = { id: number; nama: string; companyId: number | null };
type UserOpt = {
  id: number;
  nama: string;
  divisi: string | null;
  companyId: number | null;
  branchId: number | null;
  status?: string;
};
type DeviceOpt = {
  id: number;
  nama: string;
  userId: number | null;
  kodeInventaris?: string | null;
  merk?: string | null;
  tipe?: string | null;
};
type TicketRow = {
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
  tglLapor: Date;
  deviceId: number | null;
  userId: number | null;
  userTerkendalaId: number | null;
  teknisiId: number | null;
  companyId: number | null;
  branchId: number | null;
  device: { nama: string } | null;
  user: { nama: string } | null;
  userTerkendala: { nama: string } | null;
  teknisi: { nama: string } | null;
  company: { nama: string } | null;
  branch: { nama: string } | null;
  attachmentsCount: number;
};

function toDateInput(d: Date | string | null): string {
  if (!d) return "";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(dt);
}

export function BarisTiket({
  ticket,
  index,
  companies,
  branches,
  devices,
  users,
  autoEditId,
  detailQuery = "",
}: {
  ticket: TicketRow;
  index: number;
  companies: Company[];
  branches: Branch[];
  devices: DeviceOpt[];
  users: UserOpt[];
  autoEditId?: number | null;
  detailQuery?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [kategori, setKategori] = useState(ticket.kategori ?? "");
  const [urgency, setUrgency] = useState(
    ticket.prioritas || "Mengganggu pekerjaan",
  );
  const [status, setStatus] = useState(ticket.status || "Baru");
  const [userId, setUserId] = useState(
    ticket.userId ? String(ticket.userId) : "",
  );
  const [userTerkendalaId, setUserTerkendalaId] = useState(
    ticket.userTerkendalaId ? String(ticket.userTerkendalaId) : "",
  );
  const [teknisiId, setTeknisiId] = useState(
    ticket.teknisiId ? String(ticket.teknisiId) : "",
  );
  const [companyId, setCompanyId] = useState(
    ticket.companyId ? String(ticket.companyId) : "",
  );
  const [branchId, setBranchId] = useState(
    ticket.branchId ? String(ticket.branchId) : "",
  );
  const [deviceId, setDeviceId] = useState(
    ticket.deviceId ? String(ticket.deviceId) : "",
  );
  const [divisi, setDivisi] = useState(ticket.divisi ?? "");

  function bukaEdit() {
    setKategori(ticket.kategori ?? "");
    setUrgency(ticket.prioritas || "Mengganggu pekerjaan");
    setStatus(ticket.status || "Baru");
    setUserId(ticket.userId ? String(ticket.userId) : "");
    setUserTerkendalaId(
      ticket.userTerkendalaId ? String(ticket.userTerkendalaId) : "",
    );
    setTeknisiId(ticket.teknisiId ? String(ticket.teknisiId) : "");
    setCompanyId(ticket.companyId ? String(ticket.companyId) : "");
    setBranchId(ticket.branchId ? String(ticket.branchId) : "");
    setDeviceId(ticket.deviceId ? String(ticket.deviceId) : "");
    setDivisi(ticket.divisi ?? "");
    setEditing(true);
  }

  useEffect(() => {
    if (autoEditId && autoEditId === ticket.id) {
      bukaEdit();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoEditId, ticket.id]);

  const filteredBranches = useMemo(
    () =>
      companyId
        ? branches.filter((b) => b.companyId === Number(companyId))
        : [],
    [branches, companyId],
  );

  const filteredDevices = useMemo(
    () =>
      userTerkendalaId
        ? devices.filter((dv) => dv.userId === Number(userTerkendalaId))
        : devices,
    [devices, userTerkendalaId],
  );

  // Pelapor dan User Terkendala hanya menampilkan user aktif
  // (tetap sertakan user lama pada tiket bila statusnya sudah berubah).
  const activeUsers = useMemo(
    () =>
      users.filter(
        (user) =>
          !user.status ||
          user.status.trim().toLowerCase() === "aktif" ||
          user.id === ticket.userId ||
          user.id === ticket.userTerkendalaId,
      ),
    [users, ticket.userId, ticket.userTerkendalaId],
  );

  // Teknisi harus user aktif sekaligus berasal dari divisi IT-CI-BD
  // (tetap sertakan teknisi lama pada tiket bila ada).
  const teknisiUsers = useMemo(
    () =>
      users.filter((user) => {
        const isTeknisi =
          (user.divisi ?? "").trim().toUpperCase() === "IT-CI-BD";
        const isAktif =
          !user.status || user.status.trim().toLowerCase() === "aktif";
        return (isTeknisi && isAktif) || user.id === ticket.teknisiId;
      }),
    [users, ticket.teknisiId],
  );

  const kategoriOptions = useMemo(
    () => KATEGORI_MASALAH.map((k) => ({ value: k, label: k })),
    [],
  );

  const urgencyOptions = useMemo(
    () => URGENCY_OPTIONS.map((u) => ({ value: u, label: u })),
    [],
  );

  const statusOptions = useMemo(
    () => STATUS_OPTIONS.map((s) => ({ value: s, label: s })),
    [],
  );

  const activeUserOptions = useMemo(
    () =>
      activeUsers.map((u) => ({
        value: String(u.id),
        label: u.nama,
        sublabel: u.divisi ?? undefined,
      })),
    [activeUsers],
  );

  const teknisiOptions = useMemo(
    () =>
      teknisiUsers.map((u) => ({
        value: String(u.id),
        label: u.nama,
        sublabel: u.divisi ?? undefined,
      })),
    [teknisiUsers],
  );

  const deviceOptions = useMemo(
    () =>
      filteredDevices.map((dv) => ({
        value: String(dv.id),
        label: dv.nama,
        sublabel:
          [dv.kodeInventaris, dv.merk, dv.tipe].filter(Boolean).join(" · ") ||
          undefined,
      })),
    [filteredDevices],
  );

  const companyOptions = useMemo(
    () => companies.map((c) => ({ value: String(c.id), label: c.nama })),
    [companies],
  );

  const branchOptions = useMemo(
    () => filteredBranches.map((b) => ({ value: String(b.id), label: b.nama })),
    [filteredBranches],
  );

  const divisiOptions = useMemo(() => {
    const set = new Set<string>(DEFAULT_DIVISI);
    for (const u of users) {
      const d = u.divisi?.trim();
      if (d) set.add(d);
    }
    if (divisi.trim()) set.add(divisi.trim());
    return Array.from(set).map((d) => ({ value: d, label: d }));
  }, [users, divisi]);

  const inputClass =
    "w-full border border-slate-300 rounded-lg px-3 py-2 text-sm transition-shadow focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500";

  function handleUserTerkendalaChange(value: string) {
    setUserTerkendalaId(value);
    setDeviceId("");

    const u = activeUsers.find((x) => String(x.id) === value);
    if (!u) {
      setDivisi("");
      setCompanyId("");
      setBranchId("");
      return;
    }

    setDivisi(u.divisi ?? "");
    setCompanyId(u.companyId ? String(u.companyId) : "");
    setBranchId(u.branchId ? String(u.branchId) : "");
  }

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

  const detailHref = `/troubleshooting/${ticket.id}${detailQuery}`;

  function simpanPosisiScroll() {
    const main = document.querySelector("main");
    sessionStorage.setItem(
      "troubleshooting:scroll",
      JSON.stringify({
        y: main ? main.scrollTop : window.scrollY,
        search: window.location.search,
      }),
    );
  }

  return (
    <tr className="border-t border-slate-100 hover:bg-slate-50/60 transition-colors">
      <td className="px-4 py-3 text-slate-500">{index + 1}</td>

      <td className="px-4 py-3">
        <Link
          href={detailHref}
          onClick={simpanPosisiScroll}
          className="group inline-flex items-start gap-3"
        >
          <div className="shrink-0 w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Wrench className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="font-medium text-slate-800 group-hover:text-indigo-600 truncate flex items-center gap-1.5">
              {ticket.judul}
              {ticket.attachmentsCount > 0 && (
                <span className="inline-flex items-center gap-0.5 text-[11px] text-slate-400 font-normal">
                  <Paperclip className="w-3 h-3" /> {ticket.attachmentsCount}
                </span>
              )}
            </p>
            {ticket.noTiket && (
              <p className="text-[11px] font-mono text-indigo-500">
                {ticket.noTiket}
              </p>
            )}
            <p className="text-xs text-slate-400 truncate">
              {ticket.device?.nama ? `🖥️ ${ticket.device.nama}` : "—"}
              {ticket.kategori ? ` · ${ticket.kategori}` : ""}
            </p>
          </div>
        </Link>
      </td>

      <td className="px-4 py-3">
        <span
          className={
            "inline-block rounded-full px-2 py-0.5 text-xs font-medium " +
            urgencyColor(ticket.prioritas)
          }
        >
          {ticket.prioritas}
        </span>
      </td>

      <td className="px-4 py-3">
        <span
          className={
            "inline-block rounded-full px-2 py-0.5 text-xs font-medium " +
            statusColor(ticket.status)
          }
        >
          {ticket.status}
        </span>
      </td>

      <td className="px-4 py-3 text-slate-600">
        {ticket.userTerkendala?.nama ?? "-"}
        {ticket.user && ticket.user.nama !== ticket.userTerkendala?.nama && (
          <span className="block text-xs text-slate-400">
            Lapor: {ticket.user.nama}
          </span>
        )}
        {ticket.divisi && (
          <span className="block text-xs text-slate-400">{ticket.divisi}</span>
        )}
      </td>

      <td className="px-4 py-3 text-slate-600">
        {ticket.teknisi?.nama ?? (
          <span className="italic text-slate-400">Belum ada teknisi</span>
        )}
        {(ticket.company?.nama || ticket.branch?.nama) && (
          <span className="block text-xs text-slate-400">
            {[ticket.company?.nama, ticket.branch?.nama]
              .filter(Boolean)
              .join(" · ")}
          </span>
        )}
      </td>

      <td className="px-4 py-3">
        <div className="flex gap-1 justify-end">
          <Link
            href={detailHref}
            onClick={simpanPosisiScroll}
            title="Lihat detail"
            aria-label="Detail"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-500 hover:bg-slate-100 transition-colors"
          >
            <History className="w-4 h-4" />
          </Link>
          <button
            type="button"
            onClick={bukaEdit}
            title="Edit"
            aria-label="Edit"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-indigo-600 hover:bg-indigo-50 transition-colors"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <form action={hapusTiket}>
            <input type="hidden" name="id" value={ticket.id} />
            <button
              type="submit"
              title="Hapus"
              aria-label="Hapus"
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-red-600 hover:bg-red-50 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </form>
        </div>

        {editing && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
              onClick={() => setEditing(false)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200"
            />
            <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-2xl text-left animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto">
              <div className="sticky top-0 bg-white flex items-center justify-between px-6 py-4 border-b border-slate-100 z-10">
                <div className="flex items-center gap-3">
                  <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-indigo-100 text-indigo-600">
                    <Pencil className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-slate-800 leading-tight">
                      Edit Tiket
                    </h2>
                    <p className="text-xs text-slate-400">
                      {ticket.noTiket && (
                        <span className="font-mono">{ticket.noTiket}</span>
                      )}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  aria-label="Tutup"
                  className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form
                action={async (formData: FormData) => {
                  setSaving(true);
                  await updateTiket(formData);
                  setSaving(false);
                  setEditing(false);
                }}
                className="px-6 py-5 grid gap-4"
              >
                <input type="hidden" name="id" value={ticket.id} />
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    Judul
                  </label>
                  <input
                    name="judul"
                    defaultValue={ticket.judul}
                    required
                    className={inputClass}
                  />
                </div>
                <div className="grid sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">
                      Kategori
                    </label>
                    <SearchableSelect
                      name="kategori"
                      value={kategori}
                      onChange={setKategori}
                      options={kategoriOptions}
                      placeholder="Ketik atau pilih kategori…"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">
                      Urgency
                    </label>
                    <SearchableSelect
                      name="urgency"
                      value={urgency}
                      onChange={(val) =>
                        setUrgency(val || "Mengganggu pekerjaan")
                      }
                      options={urgencyOptions}
                      allowClear={false}
                      placeholder="Pilih urgency…"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">
                      Status
                    </label>
                    <SearchableSelect
                      name="status"
                      value={status}
                      onChange={(val) => setStatus(val || "Baru")}
                      options={statusOptions}
                      allowClear={false}
                      placeholder="Pilih status…"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    Waktu Laporan
                  </label>
                  <input
                    name="waktu_lapor"
                    type="date"
                    defaultValue={toDateInput(ticket.tglLapor)}
                    className={inputClass}
                  />
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">
                      Pelapor
                    </label>
                    <SearchableSelect
                      name="user_id"
                      value={userId}
                      onChange={setUserId}
                      options={activeUserOptions}
                      placeholder="Ketik nama pelapor…"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">
                      User Terkendala
                    </label>
                    <SearchableSelect
                      name="user_terkendala_id"
                      value={userTerkendalaId}
                      onChange={handleUserTerkendalaChange}
                      options={activeUserOptions}
                      placeholder="Ketik nama user…"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    Perangkat Terkendala{" "}
                    <span className="text-slate-400 font-normal">
                      (opsional)
                    </span>
                  </label>
                  <SearchableSelect
                    name="device_id"
                    value={deviceId}
                    onChange={setDeviceId}
                    options={deviceOptions}
                    placeholder={
                      userTerkendalaId
                        ? "Ketik perangkat user ini…"
                        : "Ketik nama atau kode perangkat…"
                    }
                  />
                  {userTerkendalaId && filteredDevices.length === 0 && (
                    <p className="text-xs text-amber-600 mt-1">
                      User ini belum memiliki perangkat terdaftar.
                    </p>
                  )}
                </div>
                <div className="grid sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">
                      Divisi
                    </label>
                    <SearchableSelect
                      name="divisi"
                      value={divisi}
                      onChange={setDivisi}
                      options={divisiOptions}
                      allowCustom
                      placeholder="Ketik atau pilih divisi…"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">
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
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">
                      Cabang
                    </label>
                    <SearchableSelect
                      name="branch_id"
                      value={branchId}
                      onChange={setBranchId}
                      options={branchOptions}
                      disabled={!companyId}
                      placeholder={
                        companyId ? "Ketik cabang…" : "Pilih PT dulu"
                      }
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    Kendala
                  </label>
                  <textarea
                    name="kendala"
                    rows={3}
                    defaultValue={ticket.kendala ?? ""}
                    className={inputClass + " resize-y"}
                  />
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">
                      Teknisi{" "}
                      <span className="text-slate-400 font-normal">
                        (opsional)
                      </span>
                    </label>
                    <SearchableSelect
                      name="teknisi_id"
                      value={teknisiId}
                      onChange={setTeknisiId}
                      options={teknisiOptions}
                      placeholder="Ketik nama teknisi…"
                    />
                    {teknisiUsers.length === 0 && (
                      <p className="mt-1 text-xs text-amber-600">
                        Belum ada user dengan divisi IT-CI-BD.
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">
                      Diagnosa{" "}
                      <span className="text-slate-400 font-normal">
                        (opsional)
                      </span>
                    </label>
                    <input
                      name="diagnosa"
                      defaultValue={ticket.diagnosa ?? ""}
                      placeholder="Hasil pemeriksaan teknisi"
                      className={inputClass}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    Solusi{" "}
                    <span className="text-slate-400 font-normal">
                      (opsional)
                    </span>
                  </label>
                  <textarea
                    name="solusi"
                    rows={2}
                    defaultValue={ticket.solusi ?? ""}
                    placeholder="Solusi yang diberikan…"
                    className={inputClass + " resize-y"}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    Catatan Teknisi{" "}
                    <span className="text-slate-400 font-normal">
                      (opsional)
                    </span>
                  </label>
                  <textarea
                    name="catatan_teknisi"
                    rows={2}
                    defaultValue={ticket.catatanTeknisi ?? ""}
                    placeholder="Catatan tambahan dari teknisi…"
                    className={inputClass + " resize-y"}
                  />
                </div>
                <div className="sticky bottom-0 bg-white flex justify-end gap-2 mt-1 border-t border-slate-100 -mx-6 px-6 pt-4">
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium rounded-lg px-4 py-2 transition-colors"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white text-sm font-medium rounded-lg px-5 py-2 shadow-sm transition-colors"
                  >
                    {saving ? "Menyimpan…" : "Simpan Perubahan"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </td>
    </tr>
  );
}
