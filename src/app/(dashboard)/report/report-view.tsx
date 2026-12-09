// src/app/(dashboard)/report/report-view.tsx
"use client";

import { useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  BarChart3,
  Building2,
  Calendar,
  Clock,
  History,
  Laptop,
  ListChecks,
  MonitorSmartphone,
  MousePointerClick,
  Network,
  Presentation,
  Scale,
  ShieldCheck,
  Wrench,
  TrendingUp,
  TrendingDown,
  Minus,
} from "lucide-react";
import {
  getLaporanDevices,
  getLaporanRekonsiliasi,
  getLaporanTiket,
  getLaporanUsiaDevices,
  type LaporanDevice,
  type LaporanRekonsiliasi,
  type LaporanTiket,
  type Breakdown,
  type OpsiFilter,
  type DeviceBaruItem,
  type TiketLaporanItem,
  type TrenBulanan,
} from "./actions";
import { DevicesDetailSection } from "./devices-detail-section";
import {
  PerangkatBaruTabSection,
  PerangkatBaruModal,
} from "./perangkat-baru-section";
import {
  TiketDaftarTabSection,
  TiketDetailModal,
} from "./tiket-detail-section";
import { UsiaDeviceSection } from "./usia-device-section";
import { GaransiDeviceSection } from "./garansi-device-section";
import { PresentasiSection } from "./presentasi-section";
import { RekonsiliasiSection } from "./rekonsiliasi-section";
import { evaluasiGaransi } from "@/lib/garansi";

type Tab = "devices" | "troubleshooting" | "presentasi";
type DeviceSubTab =
  | "ringkasan"
  | "perangkat-baru"
  | "mutasi"
  | "usia-device"
  | "garansi"
  | "rekonsiliasi";
type TiketSubTab = "ringkasan" | "daftar-tiket";
type Preset =
  | "bulan-ini"
  | "6-bulan"
  | "tahun-ini"
  | "tahun-lalu"
  | "12-bulan"
  | "kustom";

type ModalPerangkatState = {
  title: string;
  subtitle?: string;
  items: DeviceBaruItem[];
  hideJenisFilter?: boolean;
};

type ModalTiketState = {
  title: string;
  subtitle?: string;
  items: TiketLaporanItem[];
  hideKategoriFilter?: boolean;
};

type BarClickPayload = {
  payload?: TrenBulanan;
  tahun?: number;
  bulanIndex?: number;
  bulan?: string;
};

type PieClickPayload = {
  payload?: Breakdown;
  nama?: string;
  name?: string;
};

const WARNA_CHART = [
  "#6366f1",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#06b6d4",
  "#ec4899",
];
const NAMA_BULAN_PANJANG = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

function formatTanggalInput(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

const WIB_YM_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function getWibYearMonth(value: Date | string): { tahun: number; bulan: number } {
  const [yStr, mStr] = WIB_YM_FORMATTER.format(new Date(value)).split("-");
  return { tahun: Number(yStr), bulan: Number(mStr) - 1 };
}

function fmtTanggalSingkat(value: string): string {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(value.trim())
    ? new Date(`${value.trim()}T00:00:00+07:00`)
    : new Date(value);
  return d.toLocaleDateString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function hitungPresetRange(preset: Preset): { start: string; end: string } {
  const now = new Date();
  let start: Date;
  let end: Date = now;

  switch (preset) {
    case "bulan-ini":
      start = new Date(now.getFullYear(), now.getMonth(), 1);
      break;
    case "6-bulan":
      start = new Date(now.getFullYear(), now.getMonth() - 5, 1);
      break;
    case "tahun-ini":
      start = new Date(now.getFullYear(), 0, 1);
      break;
    case "tahun-lalu":
      start = new Date(now.getFullYear() - 1, 0, 1);
      end = new Date(now.getFullYear() - 1, 11, 31);
      break;
    case "12-bulan":
      start = new Date(now.getFullYear(), now.getMonth() - 11, 1);
      break;
    default:
      start = new Date(now.getFullYear(), 0, 1);
  }

  return { start: formatTanggalInput(start), end: formatTanggalInput(end) };
}

function formatRupiah(n: number): string {
  return "Rp " + n.toLocaleString("id-ID");
}

function hitungPersenPerubahan(
  sekarang: number,
  sebelumnya: number,
): number | null {
  if (sebelumnya === 0) return sekarang === 0 ? 0 : null;
  return ((sekarang - sebelumnya) / sebelumnya) * 100;
}

function parseFilterId(value: string): number | null {
  const n = Number(value);
  return value && !Number.isNaN(n) && n > 0 ? n : null;
}

const PRESET_LIST: { value: Preset; label: string }[] = [
  { value: "bulan-ini", label: "Bulan Ini" },
  { value: "6-bulan", label: "6 Bulan Terakhir" },
  { value: "tahun-ini", label: "Tahun Ini" },
  { value: "tahun-lalu", label: "Tahun Lalu" },
  { value: "12-bulan", label: "12 Bulan Terakhir" },
  { value: "kustom", label: "Kustom" },
];

export function ReportView({
  initialStartDate,
  initialEndDate,
  defaultYear,
  initialDevices,
  initialTiket,
  initialUsiaDevices,
  initialRekonsiliasi,
  initialOpsiFilter,
}: {
  initialStartDate: string;
  initialEndDate: string;
  defaultYear: number;
  initialDevices: LaporanDevice;
  initialTiket: LaporanTiket;
  initialUsiaDevices: DeviceBaruItem[];
  initialRekonsiliasi: LaporanRekonsiliasi;
  initialOpsiFilter: OpsiFilter;
}) {
  const [tab, setTab] = useState<Tab>("devices");
  const [deviceSubTab, setDeviceSubTab] = useState<DeviceSubTab>("ringkasan");
  const [subTabJenisAwal, setSubTabJenisAwal] = useState<string>("ALL");

  const [tiketSubTab, setTiketSubTab] = useState<TiketSubTab>("ringkasan");
  const [subTabKategoriAwal, setSubTabKategoriAwal] = useState<string>("ALL");

  const [preset, setPreset] = useState<Preset>("tahun-ini");
  const [startDate, setStartDate] = useState(initialStartDate);
  const [endDate, setEndDate] = useState(initialEndDate);
  const [bandingkan, setBandingkan] = useState(true);

  const [companyIdStr, setCompanyIdStr] = useState("");
  const [branchIdStr, setBranchIdStr] = useState("");
  const [opsiFilter] = useState<OpsiFilter>(initialOpsiFilter);

  const companyId = parseFilterId(companyIdStr);
  const branchId = parseFilterId(branchIdStr);
  const cabangTersaring = companyId
    ? opsiFilter.branches.filter((b) => b.companyId === companyId)
    : opsiFilter.branches;

  const [loading, setLoading] = useState(false);
  const [dataDevices, setDataDevices] = useState<LaporanDevice | null>(
    initialDevices,
  );
  const [dataUsiaDevices, setDataUsiaDevices] =
    useState<DeviceBaruItem[]>(initialUsiaDevices);
  const [dataRekonsiliasi, setDataRekonsiliasi] =
    useState<LaporanRekonsiliasi>(initialRekonsiliasi);
  const [dataTiket, setDataTiket] = useState<LaporanTiket | null>(initialTiket);
  const [error, setError] = useState<string | null>(null);

  const [modalData, setModalData] = useState<ModalPerangkatState | null>(null);
  const [modalTiketData, setModalTiketData] = useState<ModalTiketState | null>(
    null,
  );

  async function muatData(
    s: string,
    e: string,
    b: boolean,
    cId: number | null,
    bId: number | null,
  ) {
    if (!s || !e) return;
    setLoading(true);
    setError(null);
    const tahunRek = Number(e.slice(0, 4)) || defaultYear;
    try {
      const [devices, tiket, usiaDevices, rekonsiliasi] = await Promise.all([
        getLaporanDevices(s, e, b, cId, bId),
        getLaporanTiket(s, e, b, cId, bId),
        getLaporanUsiaDevices(cId, bId),
        getLaporanRekonsiliasi(tahunRek, null, cId, bId),
      ]);
      setDataDevices(devices);
      setDataTiket(tiket);
      setDataUsiaDevices(usiaDevices);
      setDataRekonsiliasi(rekonsiliasi);
    } catch (err) {
      console.error("Gagal memuat data laporan:", err);
      setError("Gagal memuat data laporan. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  function terapkanPreset(p: Preset) {
    setPreset(p);
    if (p !== "kustom") {
      const range = hitungPresetRange(p);
      setStartDate(range.start);
      setEndDate(range.end);
      muatData(range.start, range.end, bandingkan, companyId, branchId);
    }
  }

  function terapkanFilter() {
    muatData(startDate, endDate, bandingkan, companyId, branchId);
  }

  const labelLokasiAktif = (() => {
    const namaCompany = opsiFilter.companies.find(
      (c) => c.id === companyId,
    )?.nama;
    const namaBranch = opsiFilter.branches.find((b) => b.id === branchId)?.nama;
    if (namaCompany && namaBranch) return `${namaCompany} — ${namaBranch}`;
    if (namaCompany) return namaCompany;
    return "Semua Perusahaan & Cabang";
  })();

  // ==================== HANDLER MODAL DEVICES ====================
  function bukaModalBulan(
    tahun: number,
    bulanIndex: number,
    isTahunLalu: boolean,
  ) {
    if (!dataDevices) return;
    const sumber = isTahunLalu
      ? dataDevices.devicesSebelumnya
      : dataDevices.devicesPeriodeIni;

    const items = sumber.filter((d) => {
      if (!d.tglBeli) return false;
      const ym = getWibYearMonth(d.tglBeli);
      return ym.tahun === tahun && ym.bulan === bulanIndex;
    });

    const namaBulan = NAMA_BULAN_PANJANG[bulanIndex] ?? "";
    setModalData({
      title: `Perangkat Baru — ${namaBulan} ${tahun}${isTahunLalu ? " (Setahun Lalu)" : ""}`,
      subtitle: `Lokasi: ${labelLokasiAktif}`,
      items,
    });
  }

  function bukaModalPeriodeIni() {
    if (!dataDevices) return;
    setModalData({
      title: `Daftar Perangkat Baru (${fmtTanggalSingkat(startDate)} – ${fmtTanggalSingkat(endDate)})`,
      subtitle: `Lokasi: ${labelLokasiAktif}`,
      items: dataDevices.devicesPeriodeIni,
    });
  }

  function bukaModalJenis(namaJenis: string) {
    if (!dataDevices) return;
    const items = dataDevices.devicesPeriodeIni.filter(
      (d) => d.jenis === namaJenis,
    );
    setModalData({
      title: `Perangkat Baru — Jenis: ${namaJenis}`,
      subtitle: `Periode ${fmtTanggalSingkat(startDate)} – ${fmtTanggalSingkat(endDate)} · ${labelLokasiAktif}`,
      items,
      hideJenisFilter: true,
    });
  }

  function bukaModalPerusahaan(namaPerusahaan: string) {
    if (!dataDevices) return;
    const items = dataDevices.devicesPeriodeIni.filter(
      (d) => d.perusahaan === namaPerusahaan,
    );
    setModalData({
      title: `Perangkat Baru — Perusahaan: ${namaPerusahaan}`,
      subtitle: `Periode ${fmtTanggalSingkat(startDate)} – ${fmtTanggalSingkat(endDate)}`,
      items,
    });
  }

  function bukaModalStatus(namaStatus: string) {
    if (!dataDevices) return;
    const items =
      namaStatus === "AKTIF_AVAILABLE"
        ? dataDevices.devicesPeriodeIni.filter(
            (d) => d.status === "Aktif" || d.status === "Available",
          )
        : namaStatus === "BERMASALAH"
          ? dataDevices.devicesPeriodeIni.filter(
              (d) =>
                d.status === "Rusak" ||
                d.status === "Perbaikan" ||
                d.status === "Hilang",
            )
          : dataDevices.devicesPeriodeIni.filter(
              (d) => d.status === namaStatus,
            );
    const label =
      namaStatus === "AKTIF_AVAILABLE"
        ? "Aktif / Available"
        : namaStatus === "BERMASALAH"
          ? "Bermasalah (Rusak / Perbaikan)"
          : namaStatus;
    setModalData({
      title: `Perangkat Baru — Status: ${label}`,
      subtitle: `Periode ${fmtTanggalSingkat(startDate)} – ${fmtTanggalSingkat(endDate)} · ${labelLokasiAktif}`,
      items,
    });
  }

  // ==================== HANDLER MODAL TROUBLESHOOTING ====================
  function bukaModalTiketSemua() {
    if (!dataTiket) return;
    setModalTiketData({
      title: `Daftar Tiket Troubleshooting (${fmtTanggalSingkat(startDate)} – ${fmtTanggalSingkat(endDate)})`,
      subtitle: `Lokasi: ${labelLokasiAktif}`,
      items: dataTiket.tiketPeriodeIni,
    });
  }

  function bukaModalTiketStatus(filterStatus: "Selesai" | "AKTIF" | string) {
    if (!dataTiket) return;
    const items =
      filterStatus === "AKTIF"
        ? dataTiket.tiketPeriodeIni.filter((t) => t.status !== "Selesai")
        : dataTiket.tiketPeriodeIni.filter((t) => t.status === filterStatus);

    const label =
      filterStatus === "AKTIF" ? "Tiket Aktif" : `Status: ${filterStatus}`;

    setModalTiketData({
      title: `Tiket Troubleshooting — ${label}`,
      subtitle: `Periode ${fmtTanggalSingkat(startDate)} – ${fmtTanggalSingkat(endDate)} · ${labelLokasiAktif}`,
      items,
    });
  }

  function bukaModalTiketUrgency(namaUrgency: string) {
    if (!dataTiket) return;
    const items = dataTiket.tiketPeriodeIni.filter(
      (t) => t.prioritas === namaUrgency,
    );
    setModalTiketData({
      title: `Tiket Troubleshooting — Urgency: ${namaUrgency}`,
      subtitle: `Periode ${fmtTanggalSingkat(startDate)} – ${fmtTanggalSingkat(endDate)} · ${labelLokasiAktif}`,
      items,
    });
  }

  function bukaModalTiketKategori(namaKategori: string) {
    if (!dataTiket) return;
    const items = dataTiket.tiketPeriodeIni.filter(
      (t) => t.kategori === namaKategori,
    );
    setModalTiketData({
      title: `Tiket Troubleshooting — Kategori: ${namaKategori}`,
      subtitle: `Periode ${fmtTanggalSingkat(startDate)} – ${fmtTanggalSingkat(endDate)} · ${labelLokasiAktif}`,
      items,
      hideKategoriFilter: true,
    });
  }

  function bukaModalTiketDivisi(namaDivisi: string) {
    if (!dataTiket) return;
    const items = dataTiket.tiketPeriodeIni.filter(
      (t) => t.divisi === namaDivisi,
    );
    setModalTiketData({
      title: `Tiket Troubleshooting — Divisi: ${namaDivisi}`,
      subtitle: `Periode ${fmtTanggalSingkat(startDate)} – ${fmtTanggalSingkat(endDate)} · ${labelLokasiAktif}`,
      items,
    });
  }

  function bukaModalTiketBulan(
    tahun: number,
    bulanIndex: number,
    isTahunLalu: boolean,
  ) {
    if (!dataTiket) return;
    const sumber = isTahunLalu
      ? dataTiket.tiketSebelumnya
      : dataTiket.tiketPeriodeIni;

    const items = sumber.filter((t) => {
      const ym = getWibYearMonth(t.tglLapor);
      return ym.tahun === tahun && ym.bulan === bulanIndex;
    });

    const namaBulan = NAMA_BULAN_PANJANG[bulanIndex] ?? "";
    setModalTiketData({
      title: `Tiket Troubleshooting — ${namaBulan} ${tahun}${isTahunLalu ? " (Setahun Lalu)" : ""}`,
      subtitle: `Lokasi: ${labelLokasiAktif}`,
      items,
    });
  }

  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-sm">
          <BarChart3 className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Laporan</h1>
          <p className="text-sm text-slate-500">
            Analisis Devices dan Troubleshooting berdasarkan periode &amp;
            lokasi, dengan perbandingan tahun sebelumnya.
          </p>
        </div>
      </div>

      {/* Filter periode + lokasi */}
      <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print:hidden">
        <div className="mb-3 flex items-center gap-2">
          <Calendar className="h-4 w-4 text-slate-400" />
          <p className="text-sm font-semibold text-slate-700">
            Periode Laporan
          </p>
        </div>

        <div className="mb-4 flex flex-wrap gap-2">
          {PRESET_LIST.map((p) => (
            <button
              key={p.value}
              type="button"
              onClick={() => terapkanPreset(p.value)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                preset === p.value
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="mb-4 flex flex-wrap items-end gap-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Dari Tanggal
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPreset("kustom");
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Sampai Tanggal
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPreset("kustom");
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <label className="flex items-center gap-2 pb-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={bandingkan}
              onChange={(e) => setBandingkan(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Bandingkan dengan periode setahun sebelumnya
          </label>
        </div>

        {/* Filter Perusahaan & Cabang */}
        <div className="mb-2 flex items-center gap-2 border-t border-slate-100 pt-4">
          <Building2 className="h-4 w-4 text-slate-400" />
          <p className="text-sm font-semibold text-slate-700">
            Filter Perusahaan &amp; Cabang
          </p>
        </div>
        <p className="mb-3 text-xs text-slate-500">
          Pilih satu Perusahaan untuk melihat seluruh cabangnya, pilih Cabang
          spesifik untuk data lebih rinci, atau biarkan keduanya kosong untuk
          melihat seluruh Perusahaan &amp; Cabang.
        </p>

        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Perusahaan
            </label>
            <select
              value={companyIdStr}
              onChange={(e) => {
                setCompanyIdStr(e.target.value);
                setBranchIdStr("");
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">Semua Perusahaan</option>
              {opsiFilter.companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nama}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Cabang
            </label>
            <select
              value={branchIdStr}
              onChange={(e) => setBranchIdStr(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">Semua Cabang</option>
              {cabangTersaring.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.nama}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={terapkanFilter}
            disabled={loading}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {loading ? "Memuat..." : "Terapkan"}
          </button>
        </div>
      </div>

      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

      {/* Tab Utama */}
      <div className="mb-4 inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1 print:hidden">
        <button
          type="button"
          onClick={() => setTab("devices")}
          className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition ${
            tab === "devices"
              ? "bg-white text-indigo-600 shadow-sm"
              : "text-slate-500 hover:text-slate-700"
          }`}
        >
          <MonitorSmartphone className="h-4 w-4" /> Devices
        </button>
        <button
          type="button"
          onClick={() => setTab("troubleshooting")}
          className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition ${
            tab === "troubleshooting"
              ? "bg-white text-rose-600 shadow-sm"
              : "text-slate-500 hover:text-slate-700"
          }`}
        >
          <Wrench className="h-4 w-4" /> Troubleshooting
        </button>
        <button
          type="button"
          onClick={() => setTab("presentasi")}
          className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition ${
            tab === "presentasi"
              ? "bg-white text-violet-600 shadow-sm"
              : "text-slate-500 hover:text-slate-700"
          }`}
        >
          <Presentation className="h-4 w-4" /> Presentasi PPT
        </button>
      </div>

      {/* Sub-Menu khusus Tab Devices */}
      {tab === "devices" && (
        <div className="mb-6 flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3 print:hidden">
          <button
            type="button"
            onClick={() => setDeviceSubTab("ringkasan")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              deviceSubTab === "ringkasan"
                ? "bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            Ringkasan &amp; Grafik
          </button>

          <button
            type="button"
            onClick={() => {
              setSubTabJenisAwal("ALL");
              setDeviceSubTab("perangkat-baru");
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              deviceSubTab === "perangkat-baru"
                ? "bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Laptop className="h-3.5 w-3.5" />
            Daftar Perangkat / Laptop Baru
            {dataDevices && (
              <span className="rounded-full bg-indigo-600 px-1.5 py-0.2 text-[10px] text-white">
                {dataDevices.ringkasan.totalPerangkatBaru}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setDeviceSubTab("mutasi")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              deviceSubTab === "mutasi"
                ? "bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <History className="h-3.5 w-3.5" />
            Mutasi &amp; Riwayat Perubahan
          </button>

          <button
            type="button"
            onClick={() => setDeviceSubTab("usia-device")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              deviceSubTab === "usia-device"
                ? "bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            Usia Perangkat
            {dataUsiaDevices.length > 0 && (
              <span className="rounded-full bg-slate-200 px-1.5 py-0.2 text-[10px] text-slate-700">
                {dataUsiaDevices.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setDeviceSubTab("garansi")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
              deviceSubTab === "garansi"
                ? "bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Garansi Perangkat
            {(() => {
              const segeraHabis = dataUsiaDevices.filter(
                (d) => evaluasiGaransi(d).kode === "segera_habis",
              ).length;
              return segeraHabis > 0 ? (
                <span
                  title={`${segeraHabis} perangkat segera habis garansi`}
                  className="rounded-full bg-amber-500 px-1.5 py-0.2 text-[10px] text-white"
                >
                  {segeraHabis}
                </span>
              ) : null;
            })()}
          </button>

          <button
            type="button"
            onClick={() => setDeviceSubTab("rekonsiliasi")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
              deviceSubTab === "rekonsiliasi"
                ? "bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Scale className="h-3.5 w-3.5" />
            Rekonsiliasi Tahunan
            {dataRekonsiliasi.ringkasan.selisih !== 0 && (
              <span className="rounded-full bg-red-600 px-1.5 py-0.2 text-[10px] text-white">
                !
              </span>
            )}
          </button>
        </div>
      )}

      {/* Sub-Menu khusus Tab Troubleshooting */}
      {tab === "troubleshooting" && (
        <div className="mb-6 flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3 print:hidden">
          <button
            type="button"
            onClick={() => setTiketSubTab("ringkasan")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              tiketSubTab === "ringkasan"
                ? "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            Ringkasan &amp; Grafik
          </button>

          <button
            type="button"
            onClick={() => {
              setSubTabKategoriAwal("ALL");
              setTiketSubTab("daftar-tiket");
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              tiketSubTab === "daftar-tiket"
                ? "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <ListChecks className="h-3.5 w-3.5" />
            Daftar Tiket Troubleshooting
            {dataTiket && (
              <span className="rounded-full bg-rose-600 px-1.5 py-0.2 text-[10px] text-white">
                {dataTiket.ringkasan.totalTiket}
              </span>
            )}
          </button>
        </div>
      )}

      {/* Indikator filter lokasi aktif */}
      {(companyId || branchId) && (
        <div className="mb-4 inline-flex items-center gap-2 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700">
          <Network className="h-3.5 w-3.5" />
          Menampilkan:{" "}
          {opsiFilter.companies.find((c) => c.id === companyId)?.nama ??
            "Semua Perusahaan"}
          {branchId &&
            ` — ${opsiFilter.branches.find((b) => b.id === branchId)?.nama ?? ""}`}
        </div>
      )}

      {loading && !dataDevices && !dataTiket ? (
        <p className="py-12 text-center text-sm text-slate-400">
          Memuat data laporan...
        </p>
      ) : tab === "devices" ? (
        dataDevices && (
          <>
            {deviceSubTab === "ringkasan" && (
              <LaporanDevicesView
                data={dataDevices}
                bandingkan={bandingkan}
                onKlikPerangkatBaru={bukaModalPeriodeIni}
                onKlikBulan={bukaModalBulan}
                onKlikJenis={bukaModalJenis}
                onKlikPerusahaan={bukaModalPerusahaan}
                onKlikStatus={bukaModalStatus}
              />
            )}

            {deviceSubTab === "perangkat-baru" && (
              <PerangkatBaruTabSection
                devices={dataDevices.devicesPeriodeIni}
                startDate={startDate}
                endDate={endDate}
                initialJenis={subTabJenisAwal}
                onDeviceUpdated={() =>
                  muatData(startDate, endDate, bandingkan, companyId, branchId)
                }
              />
            )}

            {deviceSubTab === "mutasi" && (
              <DevicesDetailSection
                startDate={startDate}
                endDate={endDate}
                companyId={companyId}
                branchId={branchId}
              />
            )}

            {deviceSubTab === "usia-device" && (
              <UsiaDeviceSection devices={dataUsiaDevices} />
            )}

            {deviceSubTab === "garansi" && (
              <GaransiDeviceSection
                devices={dataUsiaDevices}
                labelLokasi={labelLokasiAktif}
                onDeviceUpdated={() =>
                  muatData(startDate, endDate, bandingkan, companyId, branchId)
                }
              />
            )}

            {deviceSubTab === "rekonsiliasi" && (
              <RekonsiliasiSection
                initialData={dataRekonsiliasi}
                defaultYear={defaultYear}
                companyId={companyId}
                branchId={branchId}
                labelLokasi={labelLokasiAktif}
                onDeviceUpdated={() =>
                  muatData(startDate, endDate, bandingkan, companyId, branchId)
                }
              />
            )}
          </>
        )
      ) : tab === "presentasi" ? (
        dataDevices &&
        dataTiket && (
          <PresentasiSection
            startDate={startDate}
            endDate={endDate}
            bandingkan={bandingkan}
            labelLokasi={labelLokasiAktif}
            dataDevices={dataDevices}
            dataTiket={dataTiket}
            dataUsiaDevices={dataUsiaDevices}
            dataRekonsiliasi={dataRekonsiliasi}
          />
        )
      ) : (
        dataTiket && (
          <>
            {tiketSubTab === "ringkasan" && (
              <LaporanTiketView
                data={dataTiket}
                bandingkan={bandingkan}
                onKlikTotalTiket={bukaModalTiketSemua}
                onKlikTiketSelesai={() => bukaModalTiketStatus("Selesai")}
                onKlikTiketAktif={() => bukaModalTiketStatus("AKTIF")}
                onKlikTiketKritis={() =>
                  bukaModalTiketUrgency("Pekerjaan berhenti")
                }
                onKlikBulan={bukaModalTiketBulan}
                onKlikKategori={bukaModalTiketKategori}
                onKlikUrgency={bukaModalTiketUrgency}
                onKlikStatus={(st) => bukaModalTiketStatus(st)}
                onKlikDivisi={bukaModalTiketDivisi}
              />
            )}

            {tiketSubTab === "daftar-tiket" && (
              <TiketDaftarTabSection
                tickets={dataTiket.tiketPeriodeIni}
                startDate={startDate}
                endDate={endDate}
                initialKategori={subTabKategoriAwal}
                onDeviceUpdated={() =>
                  muatData(startDate, endDate, bandingkan, companyId, branchId)
                }
              />
            )}
          </>
        )
      )}

      {/* Modal Detail Perangkat saat grafik / KPI diklik */}
      {modalData && (
        <PerangkatBaruModal
          title={modalData.title}
          subtitle={modalData.subtitle}
          items={modalData.items}
          hideJenisFilter={modalData.hideJenisFilter}
          onClose={() => setModalData(null)}
          onBukaSubMenu={(jenisTerpilih) => {
            setSubTabJenisAwal(jenisTerpilih);
            setDeviceSubTab("perangkat-baru");
          }}
          onDeviceUpdated={() =>
            muatData(startDate, endDate, bandingkan, companyId, branchId)
          }
        />
      )}

      {/* Modal Detail Tiket Troubleshooting saat grafik / KPI diklik */}
      {modalTiketData && (
        <TiketDetailModal
          title={modalTiketData.title}
          subtitle={modalTiketData.subtitle}
          items={modalTiketData.items}
          hideKategoriFilter={modalTiketData.hideKategoriFilter}
          onClose={() => setModalTiketData(null)}
          onBukaSubMenu={(kategoriTerpilih) => {
            setSubTabKategoriAwal(kategoriTerpilih);
            setTiketSubTab("daftar-tiket");
          }}
          onDeviceUpdated={() =>
            muatData(startDate, endDate, bandingkan, companyId, branchId)
          }
        />
      )}
    </div>
  );
}

function KpiCard({
  label,
  value,
  sebelumnya,
  bandingkan,
  format,
  onClick,
  hint,
}: {
  label: string;
  value: number;
  sebelumnya: number | null;
  bandingkan: boolean;
  format?: (n: number) => string;
  onClick?: () => void;
  hint?: string;
}) {
  const tampilkanValue = format ? format(value) : value.toLocaleString("id-ID");
  const persen =
    bandingkan && sebelumnya !== null
      ? hitungPersenPerubahan(value, sebelumnya)
      : null;

  return (
    <div
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={`rounded-xl border border-slate-200 bg-white p-4 transition ${
        onClick
          ? "cursor-pointer hover:border-indigo-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
          : ""
      }`}
    >
      <div className="flex items-center justify-between gap-1">
        <p className="text-xs font-medium text-slate-400">{label}</p>
        {hint && (
          <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-indigo-600">
            <MousePointerClick className="h-3 w-3" /> {hint}
          </span>
        )}
      </div>
      <p className="mt-1 text-2xl font-bold text-slate-800">{tampilkanValue}</p>
      {bandingkan && sebelumnya !== null && (
        <div className="mt-2 flex items-center gap-1 text-xs">
          {persen === null ? (
            <span className="text-slate-400">Baru (periode lalu: 0)</span>
          ) : persen > 0 ? (
            <span className="flex items-center gap-0.5 text-emerald-600">
              <TrendingUp className="h-3 w-3" /> {persen.toFixed(1)}% vs tahun
              lalu
            </span>
          ) : persen < 0 ? (
            <span className="flex items-center gap-0.5 text-red-600">
              <TrendingDown className="h-3 w-3" /> {Math.abs(persen).toFixed(1)}
              % vs tahun lalu
            </span>
          ) : (
            <span className="flex items-center gap-0.5 text-slate-400">
              <Minus className="h-3 w-3" /> Sama dengan tahun lalu
            </span>
          )}
        </div>
      )}
    </div>
  );
}

function BreakdownCard({
  title,
  items,
  onSelectItem,
}: {
  title: string;
  items: Breakdown[];
  onSelectItem?: (nama: string) => void;
}) {
  const total = items.reduce((sum, item) => sum + item.jumlah, 0);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
        {onSelectItem && items.length > 0 && (
          <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
            <MousePointerClick className="h-3 w-3 text-indigo-500" /> Klik untuk
            detail
          </span>
        )}
      </div>
      {items.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-400">
          Belum ada data.
        </p>
      ) : (
        <>
          <ResponsiveContainer width="100%" height={180}>
            <PieChart>
              <Pie
                data={items}
                dataKey="jumlah"
                nameKey="nama"
                cx="50%"
                cy="50%"
                innerRadius={40}
                outerRadius={70}
                paddingAngle={2}
                onClick={(entry: unknown) => {
                  if (!onSelectItem) return;
                  const raw = entry as PieClickPayload | undefined;
                  const nama = raw?.payload?.nama ?? raw?.nama ?? raw?.name;
                  if (nama) onSelectItem(String(nama));
                }}
              >
                {items.map((item, idx) => (
                  <Cell
                    key={idx}
                    fill={WARNA_CHART[idx % WARNA_CHART.length]}
                    onClick={() => onSelectItem?.(item.nama)}
                    style={{ cursor: onSelectItem ? "pointer" : undefined }}
                  />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
          <ul className="mt-3 space-y-1">
            {items.map((item, idx) => (
              <li
                key={item.nama}
                onClick={() => onSelectItem?.(item.nama)}
                className={`-mx-2 flex items-center justify-between rounded-lg px-2 py-1 text-xs ${
                  onSelectItem
                    ? "cursor-pointer transition-colors hover:bg-indigo-50/70"
                    : ""
                }`}
              >
                <span className="flex items-center gap-1.5 text-slate-600">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{
                      backgroundColor: WARNA_CHART[idx % WARNA_CHART.length],
                    }}
                  />
                  <span className="truncate">{item.nama}</span>
                </span>
                <span className="shrink-0 font-medium text-slate-700">
                  {item.jumlah} (
                  {total > 0 ? ((item.jumlah / total) * 100).toFixed(0) : 0}%)
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function LaporanDevicesView({
  data,
  bandingkan,
  onKlikPerangkatBaru,
  onKlikBulan,
  onKlikJenis,
  onKlikPerusahaan,
  onKlikStatus,
}: {
  data: LaporanDevice;
  bandingkan: boolean;
  onKlikPerangkatBaru: () => void;
  onKlikBulan: (
    tahun: number,
    bulanIndex: number,
    isTahunLalu: boolean,
  ) => void;
  onKlikJenis: (namaJenis: string) => void;
  onKlikPerusahaan: (namaPerusahaan: string) => void;
  onKlikStatus: (namaStatus: string) => void;
}) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          label="Perangkat Baru"
          value={data.ringkasan.totalPerangkatBaru}
          sebelumnya={data.ringkasanSebelumnya?.totalPerangkatBaru ?? null}
          bandingkan={bandingkan}
          onClick={onKlikPerangkatBaru}
          hint="Lihat daftar"
        />
        <KpiCard
          label="Nilai Pembelian"
          value={data.ringkasan.totalNilaiPembelian}
          sebelumnya={data.ringkasanSebelumnya?.totalNilaiPembelian ?? null}
          bandingkan={bandingkan}
          format={formatRupiah}
        />
        <KpiCard
          label="Perangkat Aktif / Available"
          value={data.ringkasan.totalAktif}
          sebelumnya={data.ringkasanSebelumnya?.totalAktif ?? null}
          bandingkan={bandingkan}
          onClick={() => onKlikStatus("AKTIF_AVAILABLE")}
        />
        <KpiCard
          label="Bermasalah (Rusak/Perbaikan)"
          value={data.ringkasan.totalBermasalah}
          sebelumnya={data.ringkasanSebelumnya?.totalBermasalah ?? null}
          bandingkan={bandingkan}
          onClick={() => onKlikStatus("BERMASALAH")}
        />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-800">
            Tren Perangkat Baru per Bulan
            {bandingkan ? " (Periode Ini vs Setahun Lalu)" : ""}
          </h3>
          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-medium text-indigo-600">
            <MousePointerClick className="h-3 w-3" /> Klik batang grafik untuk
            lihat daftar perangkat
          </span>
        </div>
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={data.trenBulanan}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="bulan" tick={{ fontSize: 12 }} />
            <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
            <Tooltip />
            <Legend />
            <Bar
              dataKey="periodeIni"
              name="Periode Ini"
              fill="#6366f1"
              radius={[4, 4, 0, 0]}
              cursor="pointer"
              onClick={(entry: unknown) => {
                const raw = entry as BarClickPayload | undefined;
                const item = raw?.payload ?? raw;
                if (
                  typeof item?.tahun === "number" &&
                  typeof item?.bulanIndex === "number"
                ) {
                  onKlikBulan(item.tahun, item.bulanIndex, false);
                }
              }}
            />
            {bandingkan && (
              <Bar
                dataKey="periodeSebelumnya"
                name="Setahun Lalu"
                fill="#cbd5e1"
                radius={[4, 4, 0, 0]}
                cursor="pointer"
                onClick={(entry: unknown) => {
                  const raw = entry as BarClickPayload | undefined;
                  const item = raw?.payload ?? raw;
                  if (
                    typeof item?.tahun === "number" &&
                    typeof item?.bulanIndex === "number"
                  ) {
                    onKlikBulan(item.tahun - 1, item.bulanIndex, true);
                  }
                }}
              />
            )}
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <BreakdownCard
          title="Per Jenis"
          items={data.perJenis}
          onSelectItem={onKlikJenis}
        />
        <BreakdownCard
          title="Per Perusahaan"
          items={data.perPerusahaan}
          onSelectItem={onKlikPerusahaan}
        />
        <BreakdownCard
          title="Per Status"
          items={data.perStatus}
          onSelectItem={onKlikStatus}
        />
      </div>
    </div>
  );
}

function LaporanTiketView({
  data,
  bandingkan,
  onKlikTotalTiket,
  onKlikTiketSelesai,
  onKlikTiketAktif,
  onKlikTiketKritis,
  onKlikBulan,
  onKlikKategori,
  onKlikUrgency,
  onKlikStatus,
  onKlikDivisi,
}: {
  data: LaporanTiket;
  bandingkan: boolean;
  onKlikTotalTiket: () => void;
  onKlikTiketSelesai: () => void;
  onKlikTiketAktif: () => void;
  onKlikTiketKritis: () => void;
  onKlikBulan: (
    tahun: number,
    bulanIndex: number,
    isTahunLalu: boolean,
  ) => void;
  onKlikKategori: (namaKategori: string) => void;
  onKlikUrgency: (namaUrgency: string) => void;
  onKlikStatus: (namaStatus: string) => void;
  onKlikDivisi: (namaDivisi: string) => void;
}) {
  const avgDurasi = data.ringkasan.rataRataDurasiHari;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <KpiCard
          label="Total Tiket"
          value={data.ringkasan.totalTiket}
          sebelumnya={data.ringkasanSebelumnya?.totalTiket ?? null}
          bandingkan={bandingkan}
          onClick={onKlikTotalTiket}
          hint="Lihat daftar"
        />
        <KpiCard
          label="Tiket Selesai"
          value={data.ringkasan.totalSelesai}
          sebelumnya={data.ringkasanSebelumnya?.totalSelesai ?? null}
          bandingkan={bandingkan}
          onClick={onKlikTiketSelesai}
          hint="Lihat daftar"
        />
        <KpiCard
          label="Tiket Aktif"
          value={data.ringkasan.totalAktif}
          sebelumnya={data.ringkasanSebelumnya?.totalAktif ?? null}
          bandingkan={bandingkan}
          onClick={onKlikTiketAktif}
          hint="Lihat daftar"
        />
        <KpiCard
          label="Tiket Kritis"
          value={data.ringkasan.totalKritis}
          sebelumnya={data.ringkasanSebelumnya?.totalKritis ?? null}
          bandingkan={bandingkan}
          onClick={onKlikTiketKritis}
          hint="Lihat daftar"
        />
        <div className="col-span-2 rounded-xl border border-slate-200 bg-white p-4 lg:col-span-1">
          <p className="text-xs font-medium text-slate-400">
            Rata-Rata Selesai
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-800">
            {avgDurasi === null
              ? "-"
              : avgDurasi === 0
                ? "Hari sama"
                : `${avgDurasi} hari`}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            {data.ringkasan.totalSelesaiHariSama} tiket selesai di hari sama
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-800">
            Tren Tiket per Bulan
            {bandingkan ? " (Periode Ini vs Setahun Lalu)" : ""}
          </h3>
          <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-medium text-rose-600">
            <MousePointerClick className="h-3 w-3" /> Klik batang grafik untuk
            lihat daftar tiket
          </span>
        </div>
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={data.trenBulanan}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="bulan" tick={{ fontSize: 12 }} />
            <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
            <Tooltip />
            <Legend />
            <Bar
              dataKey="periodeIni"
              name="Periode Ini"
              fill="#f43f5e"
              radius={[4, 4, 0, 0]}
              cursor="pointer"
              onClick={(entry: unknown) => {
                const raw = entry as BarClickPayload | undefined;
                const item = raw?.payload ?? raw;
                if (
                  typeof item?.tahun === "number" &&
                  typeof item?.bulanIndex === "number"
                ) {
                  onKlikBulan(item.tahun, item.bulanIndex, false);
                }
              }}
            />
            {bandingkan && (
              <Bar
                dataKey="periodeSebelumnya"
                name="Setahun Lalu"
                fill="#cbd5e1"
                radius={[4, 4, 0, 0]}
                cursor="pointer"
                onClick={(entry: unknown) => {
                  const raw = entry as BarClickPayload | undefined;
                  const item = raw?.payload ?? raw;
                  if (
                    typeof item?.tahun === "number" &&
                    typeof item?.bulanIndex === "number"
                  ) {
                    onKlikBulan(item.tahun - 1, item.bulanIndex, true);
                  }
                }}
              />
            )}
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        <BreakdownCard
          title="Per Kategori"
          items={data.perKategori}
          onSelectItem={onKlikKategori}
        />
        <BreakdownCard
          title="Per Urgency"
          items={data.perUrgency}
          onSelectItem={onKlikUrgency}
        />
        <BreakdownCard
          title="Per Status"
          items={data.perStatus}
          onSelectItem={onKlikStatus}
        />
        <BreakdownCard
          title="Per Divisi"
          items={data.perDivisi}
          onSelectItem={onKlikDivisi}
        />
      </div>
    </div>
  );
}
