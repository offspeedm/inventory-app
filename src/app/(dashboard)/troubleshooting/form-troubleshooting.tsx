"use client";

import { useMemo, useRef, useState } from "react";
import {
  Plus,
  X,
  Wrench,
  Upload,
  FileText,
  Image as ImageIcon,
  Video,
  Sparkles,
} from "lucide-react";
import { tambahTiket } from "./actions";
import {
  DEFAULT_DIVISI,
  KATEGORI_MASALAH,
  URGENCY_OPTIONS,
  STATUS_OPTIONS,
} from "@/config/ticket-fields";
import { SearchableSelect } from "@/components/searchable-select";
import { DateInputWithToday } from "@/components/date-input-with-today";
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
  status: string;
};
type DeviceOpt = TroubleshootingDeviceOpt;

export function FormTiket({
  companies,
  branches,
  devices,
  users,
}: {
  companies: Company[];
  branches: Branch[];
  devices: DeviceOpt[];
  users: UserOpt[];
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [kategori, setKategori] = useState("");
  const [urgency, setUrgency] = useState("Mengganggu pekerjaan");
  const [status, setStatus] = useState("Baru");
  const [waktuLapor, setWaktuLapor] = useState("");
  const [waktuSelesai, setWaktuSelesai] = useState("");
  const [userId, setUserId] = useState("");
  const [userTerkendalaId, setUserTerkendalaId] = useState("");
  const [teknisiId, setTeknisiId] = useState("");
  const [companyId, setCompanyId] = useState("");
  const [branchId, setBranchId] = useState("");
  const [deviceId, setDeviceId] = useState("");
  const [divisi, setDivisi] = useState("");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);

  const filteredBranches = useMemo(
    () =>
      companyId
        ? branches.filter((b) => b.companyId === Number(companyId))
        : [],
    [branches, companyId],
  );

  // Pelapor dan User Terkendala hanya menampilkan user aktif.
  const activeUsers = useMemo(
    () => users.filter((user) => user.status.trim().toLowerCase() === "aktif"),
    [users],
  );

  // Teknisi harus user aktif sekaligus berasal dari divisi IT-CI-BD.
  const teknisiUsers = useMemo(
    () =>
      activeUsers.filter(
        (user) => (user.divisi ?? "").trim().toUpperCase() === "IT-CI-BD",
      ),
    [activeUsers],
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
        kategori,
        companyId,
        branchId,
        userCompanyId: selectedUserTerkendala?.companyId,
        userBranchId: selectedUserTerkendala?.branchId,
      }),
    [
      devices,
      userTerkendalaId,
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

    const userTerpilih = activeUsers.find((user) => String(user.id) === value);

    if (!userTerpilih) {
      setDeviceId("");
      setDivisi("");
      setCompanyId("");
      setBranchId("");
      return;
    }

    const nextCompanyId = userTerpilih.companyId
      ? String(userTerpilih.companyId)
      : "";
    const nextBranchId = userTerpilih.branchId
      ? String(userTerpilih.branchId)
      : "";

    if (deviceId) {
      const nextOptions = buildTroubleshootingDeviceOptions({
        devices,
        userTerkendalaId: value,
        kategori,
        companyId: nextCompanyId,
        branchId: nextBranchId,
        userCompanyId: userTerpilih.companyId,
        userBranchId: userTerpilih.branchId,
      });
      if (!nextOptions.some((opt) => opt.value === deviceId)) {
        setDeviceId("");
      }
    }

    setDivisi(userTerpilih.divisi ?? "");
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

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    setSelectedFiles(Array.from(e.target.files ?? []));
  }

  function hapusPilihanFile(idx: number) {
    const sisa = selectedFiles.filter((_, i) => i !== idx);
    const dt = new DataTransfer();
    sisa.forEach((f) => dt.items.add(f));
    if (fileInputRef.current) fileInputRef.current.files = dt.files;
    setSelectedFiles(sisa);
  }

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

  function resetSemua() {
    formRef.current?.reset();
    setErrorMsg(null);
    setKategori("");
    setUrgency("Mengganggu pekerjaan");
    setStatus("Baru");
    setWaktuLapor("");
    setWaktuSelesai("");
    setUserId("");
    setUserTerkendalaId("");
    setTeknisiId("");
    setCompanyId("");
    setBranchId("");
    setDeviceId("");
    setDivisi("");
    setSelectedFiles([]);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex w-full shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-transparent bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:ring-offset-2 sm:w-auto"
      >
        <Plus className="h-4 w-4" />
        Tambah Tiket
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => {
              setOpen(false);
              resetSemua();
            }}
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200"
          />

          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-2xl text-left animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white flex items-center justify-between px-6 py-4 border-b border-slate-100 z-10">
              <div className="flex items-center gap-3">
                <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-indigo-100 text-indigo-600">
                  <Wrench className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-slate-800 leading-tight">
                    Tambah Tiket Troubleshooting
                  </h2>
                  <p className="text-xs text-slate-400">
                    Catat kendala perangkat/user
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  resetSemua();
                }}
                aria-label="Tutup"
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              ref={formRef}
              action={async (formData: FormData) => {
                setSaving(true);
                setErrorMsg(null);
                try {
                  await tambahTiket(formData);
                  resetSemua();
                  setOpen(false);
                } catch (err) {
                  setErrorMsg(
                    err instanceof Error
                      ? err.message
                      : "Gagal menyimpan tiket. Periksa lampiran yang diunggah.",
                  );
                } finally {
                  setSaving(false);
                }
              }}
              className="px-6 py-5 grid gap-4"
            >
              {errorMsg && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {errorMsg}
                </div>
              )}

              <div className="flex items-start gap-2 bg-indigo-50 text-indigo-700 rounded-lg px-3 py-2 text-xs">
                <Sparkles className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  No. tiket akan dibuat otomatis, format:{" "}
                  <strong>TKT-TANGGAL-URUT</strong>
                </span>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Judul
                </label>
                <input
                  name="judul"
                  placeholder="mis. Laptop tidak bisa menyala"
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
                    Waktu Laporan Masuk{" "}
                    <span className="text-slate-400 font-normal text-xs">
                      (kosongkan = hari ini)
                    </span>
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
                    <span className="font-medium text-emerald-600">Selesai</span>.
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
                  <span className="text-slate-400 font-normal">(opsional)</span>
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
                    placeholder={companyId ? "Ketik cabang…" : "Pilih PT dulu"}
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
                  placeholder="Jelaskan kendala yang dialami…"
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
                    placeholder="Hasil pemeriksaan teknisi"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Solusi{" "}
                  <span className="text-slate-400 font-normal">(opsional)</span>
                </label>
                <textarea
                  name="solusi"
                  rows={2}
                  placeholder="Solusi yang diberikan…"
                  className={inputClass + " resize-y"}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Catatan Teknisi{" "}
                  <span className="text-slate-400 font-normal">(opsional)</span>
                </label>
                <textarea
                  name="catatan_teknisi"
                  rows={2}
                  placeholder="Catatan tambahan dari teknisi…"
                  className={inputClass + " resize-y"}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Foto & Lampiran{" "}
                  <span className="text-slate-400 font-normal">
                    (opsional, bisa lebih dari satu)
                  </span>
                </label>
                <label className="flex flex-col items-center justify-center gap-1.5 border-2 border-dashed border-slate-300 rounded-xl py-5 cursor-pointer hover:border-indigo-400 hover:bg-indigo-50/40 transition-colors">
                  <Upload className="w-5 h-5 text-slate-400" />
                  <span className="text-xs text-slate-500 text-center px-4">
                    Klik untuk pilih foto, video, atau PDF (maks. 10 MB/file)
                  </span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    name="files"
                    multiple
                    accept="image/*,video/mp4,video/webm,video/quicktime,video/ogg,.mp4,.m4v,.webm,.mov,.ogv,.pdf"
                    className="hidden"
                    onChange={handleFileChange}
                  />
                </label>

                {selectedFiles.length > 0 && (
                  <div className="grid gap-2 mt-2">
                    {selectedFiles.map((f, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between gap-2 bg-slate-50 rounded-lg px-3 py-2 text-sm"
                      >
                        <span className="flex items-center gap-2 truncate">
                          {f.type.startsWith("image/") ? (
                            <ImageIcon className="w-4 h-4 text-indigo-500 shrink-0" />
                          ) : f.type.startsWith("video/") ? (
                            <Video className="w-4 h-4 text-indigo-500 shrink-0" />
                          ) : (
                            <FileText className="w-4 h-4 text-indigo-500 shrink-0" />
                          )}
                          <span className="truncate">{f.name}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => hapusPilihanFile(i)}
                          className="text-slate-400 hover:text-red-500 shrink-0"
                          aria-label="Batalkan file ini"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="sticky bottom-0 bg-white flex justify-end gap-2 mt-1 border-t border-slate-100 -mx-6 px-6 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    resetSemua();
                  }}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium rounded-lg px-4 py-2 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white text-sm font-medium rounded-lg px-5 py-2 shadow-sm transition-colors"
                >
                  {saving ? "Menyimpan…" : "Simpan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
