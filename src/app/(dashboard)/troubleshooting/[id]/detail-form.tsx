"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Wrench, Check, Tag } from "lucide-react";
import { updateTiket } from "../actions";
import {
  KATEGORI_MASALAH,
  URGENCY_OPTIONS,
  STATUS_OPTIONS,
  urgencyColor,
  statusColor,
} from "@/config/ticket-fields";
import { SearchableSelect } from "@/components/searchable-select";

type Option = { id: number; nama: string };
type Branch = Option & { companyId: number | null };
type UserOpt = Option & {
  divisi: string | null;
  companyId: number | null;
  branchId?: number | null;
  status: string;
};
type DeviceOpt = Option & {
  userId: number | null;
  kodeInventaris?: string | null;
  merk?: string | null;
  tipe?: string | null;
};

type TicketData = {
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
  tglLapor: Date | string;
  deviceId: number | null;
  userId: number | null;
  userTerkendalaId: number | null;
  teknisiId: number | null;
  companyId: number | null;
  branchId: number | null;
};

function toDateInputValue(value: Date | string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

const fieldWrap =
  "group relative -mx-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-slate-50 focus-within:bg-indigo-50/60";
const fieldLabel = "mb-0.5 block text-[11px] font-medium text-slate-400";
const fieldInput =
  "w-full border-0 border-b border-dashed border-slate-200 bg-transparent p-0 pb-0.5 text-sm font-medium text-slate-800 focus:border-solid focus:border-indigo-400 focus:outline-none focus:ring-0";
const fieldTextarea = fieldInput + " resize-y";

export function DetailFormTiket({
  ticket,
  companies,
  branches,
  users,
  devices,
}: {
  ticket: TicketData;
  companies: Option[];
  branches: Branch[];
  users: UserOpt[];
  devices: DeviceOpt[];
}) {
  const [kategori, setKategori] = useState(ticket.kategori ?? "");
  const [urgency, setUrgency] = useState(ticket.prioritas);
  const [status, setStatus] = useState(ticket.status);
  const [companyId, setCompanyId] = useState(
    ticket.companyId ? String(ticket.companyId) : "",
  );
  const [branchId, setBranchId] = useState(
    ticket.branchId ? String(ticket.branchId) : "",
  );
  const [userId, setUserId] = useState(
    ticket.userId ? String(ticket.userId) : "",
  );
  const [userTerkendalaId, setUserTerkendalaId] = useState(
    ticket.userTerkendalaId ? String(ticket.userTerkendalaId) : "",
  );
  const [deviceId, setDeviceId] = useState(
    ticket.deviceId ? String(ticket.deviceId) : "",
  );
  const [teknisiId, setTeknisiId] = useState(
    ticket.teknisiId ? String(ticket.teknisiId) : "",
  );
  const [divisi, setDivisi] = useState(ticket.divisi ?? "");
  const [saving, setSaving] = useState(false);
  const [savedTick, setSavedTick] = useState(0);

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
        ? devices.filter((d) => d.userId === Number(userTerkendalaId))
        : devices,
    [devices, userTerkendalaId],
  );

  // User aktif + user yang sudah terpasang pada tiket ini agar tidak hilang
  const selectableUsers = useMemo(
    () =>
      users.filter(
        (u) =>
          (u.status ?? "").trim().toLowerCase() === "aktif" ||
          u.id === ticket.userId ||
          u.id === ticket.userTerkendalaId,
      ),
    [users, ticket.userId, ticket.userTerkendalaId],
  );

  // Teknisi: Aktif & Divisi IT-CI-BD (+ teknisi yang sudah terpilih sebelumnya)
  const selectableTeknisi = useMemo(
    () =>
      users.filter(
        (u) =>
          ((u.status ?? "").trim().toLowerCase() === "aktif" &&
            (u.divisi ?? "").trim().toUpperCase() === "IT-CI-BD") ||
          u.id === ticket.teknisiId,
      ),
    [users, ticket.teknisiId],
  );

  const kategoriOptions = useMemo(
    () => KATEGORI_MASALAH.map((k) => ({ value: k, label: k })),
    [],
  );

  const urgencySelectOptions = useMemo(
    () => URGENCY_OPTIONS.map((u) => ({ value: u, label: u })),
    [],
  );

  const statusSelectOptions = useMemo(
    () => STATUS_OPTIONS.map((s) => ({ value: s, label: s })),
    [],
  );

  const userOptions = useMemo(
    () =>
      selectableUsers.map((u) => ({
        value: String(u.id),
        label: u.nama,
        sublabel: u.divisi ?? undefined,
      })),
    [selectableUsers],
  );

  const teknisiOptions = useMemo(
    () =>
      selectableTeknisi.map((u) => ({
        value: String(u.id),
        label: u.nama,
        sublabel: u.divisi ?? undefined,
      })),
    [selectableTeknisi],
  );

  const deviceOptions = useMemo(
    () =>
      filteredDevices.map((d) => ({
        value: String(d.id),
        label: d.nama,
        sublabel:
          [d.kodeInventaris, d.merk, d.tipe].filter(Boolean).join(" · ") ||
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

  function handleUserTerkendalaChange(value: string) {
    setUserTerkendalaId(value);
    const u = users.find((x) => String(x.id) === value);
    if (u) {
      setDivisi(u.divisi ?? "");
      setCompanyId(u.companyId ? String(u.companyId) : "");
      setBranchId(u.branchId ? String(u.branchId) : "");
    }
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

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    setSaving(true);
    await updateTiket(formData);
    setSaving(false);
    setSavedTick((t) => t + 1);
  }

  return (
    <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <form onSubmit={handleSubmit} className="grid gap-4">
        <input type="hidden" name="id" value={ticket.id} />

        <div className="flex items-start gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 to-orange-600 text-white shadow-sm">
            <Wrench className="h-7 w-7" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 flex-1">
                <div className={fieldWrap}>
                  <label className={fieldLabel}>Judul</label>
                  <input
                    name="judul"
                    defaultValue={ticket.judul}
                    required
                    className={fieldInput + " text-lg font-bold"}
                  />
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {ticket.noTiket && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-800 px-2.5 py-0.5 font-mono text-xs font-medium text-white">
                      <Tag className="h-3 w-3" /> {ticket.noTiket}
                    </span>
                  )}
                  <span
                    className={
                      "inline-block rounded-full px-2.5 py-0.5 text-xs font-medium " +
                      urgencyColor(urgency)
                    }
                  >
                    {urgency}
                  </span>
                  <span
                    className={
                      "inline-block rounded-full px-2.5 py-0.5 text-xs font-medium " +
                      statusColor(status)
                    }
                  >
                    {status}
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-indigo-500/30 transition-all hover:from-indigo-700 hover:to-violet-700 disabled:opacity-60 cursor-pointer"
              >
                <Check className="h-4 w-4" />
                {saving ? "Menyimpan..." : "Simpan Perubahan"}
              </button>
            </div>
            {savedTick > 0 && !saving && (
              <p className="mt-1 text-xs text-emerald-600">
                Perubahan tersimpan.
              </p>
            )}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className={fieldWrap}>
            <label className={fieldLabel}>Kategori</label>
            <SearchableSelect
              name="kategori"
              value={kategori}
              onChange={setKategori}
              options={kategoriOptions}
              variant="underline"
              placeholder="Ketik atau pilih kategori…"
            />
          </div>
          <div className={fieldWrap}>
            <label className={fieldLabel}>Urgency</label>
            <SearchableSelect
              name="urgency"
              value={urgency}
              onChange={(val) => setUrgency(val || ticket.prioritas)}
              options={urgencySelectOptions}
              variant="underline"
              allowClear={false}
              placeholder="Pilih urgency…"
            />
          </div>
          <div className={fieldWrap}>
            <label className={fieldLabel}>Status</label>
            <SearchableSelect
              name="status"
              value={status}
              onChange={(val) => setStatus(val || ticket.status)}
              options={statusSelectOptions}
              variant="underline"
              allowClear={false}
              placeholder="Pilih status…"
            />
          </div>
        </div>

        <div className={fieldWrap}>
          <label className={fieldLabel}>Waktu Laporan</label>
          <input
            name="waktu_lapor"
            type="date"
            defaultValue={toDateInputValue(ticket.tglLapor)}
            className={fieldInput}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className={fieldWrap}>
            <label className={fieldLabel}>Pelapor</label>
            <SearchableSelect
              name="user_id"
              value={userId}
              onChange={setUserId}
              options={userOptions}
              variant="underline"
              placeholder="Ketik nama pelapor…"
            />
          </div>
          <div className={fieldWrap}>
            <label className={fieldLabel}>User Terkendala</label>
            <SearchableSelect
              name="user_terkendala_id"
              value={userTerkendalaId}
              onChange={handleUserTerkendalaChange}
              options={userOptions}
              variant="underline"
              placeholder="Ketik nama user…"
            />
          </div>
        </div>

        <div className={fieldWrap}>
          <label className={fieldLabel}>Perangkat Terkendala</label>
          <SearchableSelect
            name="device_id"
            value={deviceId}
            onChange={setDeviceId}
            options={deviceOptions}
            variant="underline"
            placeholder="Ketik nama atau kode perangkat…"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className={fieldWrap}>
            <label className={fieldLabel}>Divisi</label>
            <input
              name="divisi"
              value={divisi}
              onChange={(e) => setDivisi(e.target.value)}
              placeholder="-"
              className={fieldInput}
            />
          </div>
          <div className={fieldWrap}>
            <label className={fieldLabel}>Perusahaan</label>
            <SearchableSelect
              name="company_id"
              value={companyId}
              onChange={handleCompanyChange}
              options={companyOptions}
              variant="underline"
              placeholder="Ketik perusahaan…"
            />
          </div>
          <div className={fieldWrap}>
            <label className={fieldLabel}>Cabang</label>
            <SearchableSelect
              name="branch_id"
              value={branchId}
              onChange={setBranchId}
              options={branchOptions}
              disabled={!companyId}
              variant="underline"
              placeholder={companyId ? "Ketik cabang…" : "Pilih PT dulu"}
            />
          </div>
        </div>

        <div className={fieldWrap}>
          <label className={fieldLabel}>Kendala</label>
          <textarea
            name="kendala"
            rows={3}
            defaultValue={ticket.kendala ?? ""}
            placeholder="-"
            className={fieldTextarea}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className={fieldWrap}>
            <label className={fieldLabel}>Teknisi</label>
            <SearchableSelect
              name="teknisi_id"
              value={teknisiId}
              onChange={setTeknisiId}
              options={teknisiOptions}
              variant="underline"
              placeholder="Ketik nama teknisi…"
            />
          </div>
          <div className={fieldWrap}>
            <label className={fieldLabel}>Diagnosa</label>
            <input
              name="diagnosa"
              defaultValue={ticket.diagnosa ?? ""}
              placeholder="-"
              className={fieldInput}
            />
          </div>
        </div>

        <div className={fieldWrap}>
          <label className={fieldLabel}>Solusi</label>
          <textarea
            name="solusi"
            rows={2}
            defaultValue={ticket.solusi ?? ""}
            placeholder="-"
            className={fieldTextarea}
          />
        </div>
        <div className={fieldWrap}>
          <label className={fieldLabel}>Catatan Teknisi</label>
          <textarea
            name="catatan_teknisi"
            rows={2}
            defaultValue={ticket.catatanTeknisi ?? ""}
            placeholder="-"
            className={fieldTextarea}
          />
        </div>
      </form>
    </section>
  );
}
