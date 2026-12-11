// src/app/(dashboard)/troubleshooting/baris-troubleshooting.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Pencil, Trash2, X, Wrench, History, Paperclip } from "lucide-react";
import { updateTiket, hapusTiket } from "./actions";
import {
  DEFAULT_DIVISI,
  KATEGORI_MASALAH,
  URGENCY_OPTIONS,
  STATUS_OPTIONS,
  urgencyColor,
  statusColor,
} from "@/config/ticket-fields";
import { SearchableSelect } from "@/components/searchable-select";
import {
  DateInputWithToday,
  formatDateToInput,
} from "@/components/date-input-with-today";
import {
  buildTroubleshootingDeviceOptions,
  getTroubleshootingDeviceFieldMeta,
  isKategoriPrinterScanner,
  type TroubleshootingDeviceOpt,
} from "@/lib/troubleshooting-device-options";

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
type DeviceOpt = TroubleshootingDeviceOpt;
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
  tglSelesai: Date | null;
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

const TANGGAL_TAMPIL_FORMATTER = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  day: "2-digit",
  month: "short",
  year: "numeric",
});

function formatTanggalSingkat(d: Date | string | null | undefined): string {
  if (!d) return "-";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return "-";
  return TANGGAL_TAMPIL_FORMATTER.format(dt);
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
  const [waktuLapor, setWaktuLapor] = useState(
    formatDateToInput(ticket.tglLapor),
  );
  const [waktuSelesai, setWaktuSelesai] = useState(
    formatDateToInput(ticket.tglSelesai),
  );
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
    setWaktuLapor(formatDateToInput(ticket.tglLapor));
    setWaktuSelesai(formatDateToInput(ticket.tglSelesai));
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

  const selectedUserTerkendala = useMemo(
    () => activeUsers.find((u) => String(u.id) === userTerkendalaId),
    [activeUsers, userTerkendalaId],
  );

  const deviceOptions = useMemo(
    () =>
      buildTroubleshootingDeviceOptions({
        devices,
        userTerkendalaId,
        currentDeviceId: ticket.deviceId,
        kategori,
        companyId,
        branchId,
        userCompanyId: selectedUserTerkendala?.companyId,
        userBranchId: selectedUserTerkendala?.branchId,
      }),
    [
      devices,
      userTerkendalaId,
      ticket.deviceId,
      kategori,
      companyId,
      branchId,
      selectedUserTerkendala,
    ],
  );

  const deviceFieldMeta = getTroubleshootingDeviceFieldMeta({
    kategori,
    userTerkendalaId,
    companyId,
    branchId,
    userCompanyId: selectedUserTerkendala?.companyId,
    userBranchId: selectedUserTerkendala?.branchId,
    optionsCount: deviceOptions.length,
  });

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

  function handleStatusChange(val: string) {
    const next = val || "Baru";
    setStatus(next);
    if (next !== "Selesai") {
      setWaktuSelesai("");
    }
  }

  function handleWaktuSelesaiChange(val: string) {
    setWaktuSelesai(val);
    if (val) {
      setStatus("Selesai");
    }
  }

  function syncLokasiDariPerangkat(targetDeviceId: string): boolean {
    const selectedDevice = devices.find((d) => String(d.id) === targetDeviceId);
    if (!selectedDevice) return false;

    const isOtherDevice =
      Boolean(userTerkendalaId) &&
      selectedDevice.userId !== Number(userTerkendalaId);

    if (isOtherDevice) {
      const nextCompanyId =
        companyId ||
        (selectedDevice.companyId ? String(selectedDevice.companyId) : "");
      if (!companyId && nextCompanyId) {
        setCompanyId(nextCompanyId);
      }
      if (
        !branchId &&
        nextCompanyId &&
        selectedDevice.branchId &&
        (!selectedDevice.companyId ||
          String(selectedDevice.companyId) === nextCompanyId)
      ) {
        setBranchId(String(selectedDevice.branchId));
      }
      return true;
    }

    setCompanyId(
      selectedDevice.companyId ? String(selectedDevice.companyId) : "",
    );
    setBranchId(selectedDevice.branchId ? String(selectedDevice.branchId) : "");
    return true;
  }

  function handlePelaporChange(value: string) {
    setUserId(value);
    if (!value) return;

    const pelapor = users.find((x) => String(x.id) === value);
    if (pelapor) {
      setDivisi(pelapor.divisi ?? "");
    }
    syncLokasiDariPerangkat(deviceId);
  }

  function handleDeviceChange(value: string) {
    setDeviceId(value);
    if (!value) return;
    syncLokasiDariPerangkat(value);
  }

  function handleKategoriChange(nextKategori: string) {
    setKategori(nextKategori);
    if (!deviceId) return;
    const nextOptions = buildTroubleshootingDeviceOptions({
      devices,
      userTerkendalaId,
      currentDeviceId: ticket.deviceId,
      kategori: nextKategori,
      companyId,
      branchId,
      userCompanyId: selectedUserTerkendala?.companyId,
      userBranchId: selectedUserTerkendala?.branchId,
    });
    if (!nextOptions.some((opt) => opt.value === deviceId)) {
      setDeviceId("");
    }
  }

  function handleUserTerkendalaChange(value: string) {
    setUserTerkendalaId(value);

    const u = activeUsers.find((x) => String(x.id) === value);
    if (!u) {
      setDeviceId("");
      setDivisi("");
      setCompanyId("");
      setBranchId("");
      return;
    }

    const nextCompanyId = u.companyId ? String(u.companyId) : "";
    const nextBranchId = u.branchId ? String(u.branchId) : "";

    if (deviceId) {
      const nextOptions = buildTroubleshootingDeviceOptions({
        devices,
        userTerkendalaId: value,
        currentDeviceId: ticket.deviceId,
        kategori,
        companyId: nextCompanyId,
        branchId: nextBranchId,
        userCompanyId: u.companyId,
        userBranchId: u.branchId,
      });
      if (!nextOptions.some((opt) => opt.value === deviceId)) {
        setDeviceId("");
      }
    }

    setDivisi(u.divisi ?? "");
    setCompanyId(nextCompanyId);
    setBranchId(nextBranchId);
  }

  function handleCompanyChange(nextCompanyId: string) {
    setCompanyId(nextCompanyId);
    let nextBranchId = "";
    if (nextCompanyId) {
      const stillValid = branches.some(
        (b) => b.id === Number(branchId) && b.companyId === Number(nextCompanyId),
      );
      nextBranchId = stillValid ? branchId : "";
    }
    if (nextBranchId !== branchId) {
      setBranchId(nextBranchId);
    }

    if (deviceId && isKategoriPrinterScanner(kategori)) {
      const nextOptions = buildTroubleshootingDeviceOptions({
        devices,
        userTerkendalaId,
        currentDeviceId: ticket.deviceId,
        kategori,
        companyId: nextCompanyId,
        branchId: nextBranchId,
        userCompanyId: selectedUserTerkendala?.companyId,
        userBranchId: selectedUserTerkendala?.branchId,
      });
      if (!nextOptions.some((opt) => opt.value === deviceId)) {
        setDeviceId("");
      }
    }
  }

  function handleBranchChange(nextBranchId: string) {
    setBranchId(nextBranchId);
    if (deviceId && isKategoriPrinterScanner(kategori)) {
      const nextOptions = buildTroubleshootingDeviceOptions({
        devices,
        userTerkendalaId,
        currentDeviceId: ticket.deviceId,
        kategori,
        companyId,
        branchId: nextBranchId,
        userCompanyId: selectedUserTerkendala?.companyId,
        userBranchId: selectedUserTerkendala?.branchId,
      });
      if (!nextOptions.some((opt) => opt.value === deviceId)) {
        setDeviceId("");
      }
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
    <tr className="border-t border-slate-200/70 divide-x divide-slate-100 hover:bg-slate-50/70 transition-colors">
      <td className="px-3 py-3 text-center text-slate-500 align-middle tabular-nums">
        {index + 1}
      </td>

      <td className="px-3.5 py-3 align-middle">
        <Link
          href={detailHref}
          onClick={simpanPosisiScroll}
          className="group flex w-full min-w-0 items-start gap-2.5"
        >
          <div className="shrink-0 w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Wrench className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                title={ticket.judul}
                className="font-medium text-slate-800 group-hover:text-indigo-600 truncate"
              >
                {ticket.judul}
              </span>
              {ticket.attachmentsCount > 0 && (
                <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] text-slate-400 font-normal">
                  <Paperclip className="w-3 h-3" /> {ticket.attachmentsCount}
                </span>
              )}
            </div>
            {ticket.noTiket && (
              <p className="text-[11px] font-mono text-indigo-500 truncate">
                {ticket.noTiket}
              </p>
            )}
            <p
              title={
                [ticket.device?.nama, ticket.kategori]
                  .filter(Boolean)
                  .join(" · ") || undefined
              }
              className="text-xs text-slate-400 truncate"
            >
              {ticket.device?.nama ? `🖥️ ${ticket.device.nama}` : "—"}
              {ticket.kategori ? ` · ${ticket.kategori}` : ""}
            </p>
          </div>
        </Link>
      </td>

      <td className="px-3 py-3 align-middle">
        <span
          className={
            "inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium " +
            urgencyColor(ticket.prioritas)
          }
        >
          {ticket.prioritas}
        </span>
      </td>

      <td className="px-3 py-3 text-center align-middle">
        <span
          className={
            "inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium " +
            statusColor(ticket.status)
          }
        >
          {ticket.status}
        </span>
      </td>

      <td className="px-3 py-3 whitespace-nowrap text-center text-xs align-middle tabular-nums">
        <p
          title="Tanggal laporan masuk"
          className="font-medium text-slate-700"
        >
          {formatTanggalSingkat(ticket.tglLapor)}
        </p>
        <p
          title="Tanggal selesai"
          className={
            "mt-0.5 " +
            (ticket.tglSelesai
              ? "font-medium text-emerald-700"
              : "text-slate-400")
          }
        >
          {ticket.tglSelesai ? formatTanggalSingkat(ticket.tglSelesai) : "-"}
        </p>
      </td>

      <td className="px-3.5 py-3 text-slate-600 align-middle">
        <p
          title={ticket.userTerkendala?.nama ?? ticket.user?.nama ?? undefined}
          className="truncate font-bold text-slate-800"
        >
          {ticket.userTerkendala?.nama ?? ticket.user?.nama ?? "-"}
        </p>
        {ticket.user &&
          ticket.userTerkendala &&
          ticket.user.nama !== ticket.userTerkendala.nama && (
            <p
              title={`Lapor: ${ticket.user.nama}`}
              className="truncate text-xs text-slate-400"
            >
              Lapor: {ticket.user.nama}
            </p>
          )}
        {(ticket.company?.nama || ticket.branch?.nama) && (
          <p
            title={[ticket.company?.nama, ticket.branch?.nama]
              .filter(Boolean)
              .join(" · ")}
            className="mt-0.5 truncate text-xs text-slate-600"
          >
            {ticket.company?.nama ?? "-"}
            {ticket.branch?.nama ? ` · ${ticket.branch.nama}` : ""}
          </p>
        )}
        {ticket.divisi && (
          <p title={ticket.divisi} className="truncate text-[11px] text-slate-400">
            {ticket.divisi}
          </p>
        )}
      </td>

      <td className="px-3 py-3 align-middle">
        <div className="flex items-center justify-center gap-1">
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
                      onChange={handleKategoriChange}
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
                      onChange={handleStatusChange}
                      options={statusOptions}
                      allowClear={false}
                      placeholder="Pilih status…"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">
                      Waktu Laporan Masuk
                    </label>
                    <DateInputWithToday
                      name="waktu_lapor"
                      value={waktuLapor}
                      onChange={setWaktuLapor}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">
                      Waktu Selesai{" "}
                      <span className="text-slate-400 font-normal text-xs">
                        (opsional)
                      </span>
                    </label>
                    <DateInputWithToday
                      name="waktu_selesai"
                      value={waktuSelesai}
                      onChange={handleWaktuSelesaiChange}
                      allowClear
                    />
                    <p className="mt-1 text-[11px] text-slate-400">
                      Memilih tanggal selesai otomatis mengubah status menjadi{" "}
                      <span className="font-medium text-emerald-600">
                        Selesai
                      </span>
                      .
                    </p>
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">
                      Pelapor
                    </label>
                    <SearchableSelect
                      name="user_id"
                      value={userId}
                      onChange={handlePelaporChange}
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
                    onChange={handleDeviceChange}
                    options={deviceOptions}
                    placeholder={deviceFieldMeta.placeholder}
                    emptyText={deviceFieldMeta.emptyText}
                  />
                  {deviceFieldMeta.warningText && (
                    <p className="text-xs text-amber-600 mt-1">
                      {deviceFieldMeta.warningText}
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
                      onChange={handleBranchChange}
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
