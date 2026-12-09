// src/app/(dashboard)/report/presentasi-section.tsx
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  Maximize2,
  Minimize2,
  Palette,
  Play,
  Plus,
  Presentation,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import type {
  DeviceBaruItem,
  LaporanDevice,
  LaporanRekonsiliasi,
  LaporanTiket,
} from "./actions";
import {
  DEFAULT_SELECTED_SLIDES,
  PRESENTATION_THEMES,
  SLIDE_CATALOG,
  buildPresentationMetrics,
  type PresentationConfig,
  type SlideId,
  type ThemeId,
} from "@/lib/report-presentation";
import { PresentationSlide, ScaledSlideCanvas } from "./presentasi-slides";

const PRESET_RINGKAS: SlideId[] = [
  "cover",
  "ringkasan",
  "tren-device",
  "rekonsiliasi",
  "tren-tiket",
  "kesimpulan",
];

export function PresentasiSection({
  startDate,
  endDate,
  bandingkan,
  labelLokasi,
  dataDevices,
  dataTiket,
  dataUsiaDevices,
  dataRekonsiliasi,
}: {
  startDate: string;
  endDate: string;
  bandingkan: boolean;
  labelLokasi: string;
  dataDevices: LaporanDevice;
  dataTiket: LaporanTiket;
  dataUsiaDevices: DeviceBaruItem[];
  dataRekonsiliasi: LaporanRekonsiliasi;
}) {
  const [judul, setJudul] = useState("Laporan Inventaris & IT Support");
  const [subjudul, setSubjudul] = useState(
    "Ringkasan Performa Perangkat IT, Garansi, Rekonsiliasi Aset & Troubleshooting",
  );
  const [penyaji, setPenyaji] = useState("Tim IT — Pradawa Grup");
  const [themeId, setThemeId] = useState<ThemeId>("pradawa");
  const [selectedSlides, setSelectedSlides] = useState<SlideId[]>(
    DEFAULT_SELECTED_SLIDES,
  );
  const [catatanKustom, setCatatanKustom] = useState<string[]>([]);
  const [catatanInput, setCatatanInput] = useState("");

  const [currentIdx, setCurrentIdx] = useState(0);
  const [showSettings, setShowSettings] = useState(true);
  const [isPresenting, setIsPresenting] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [downloading, setDownloading] = useState(false);
  const [downloadMsg, setDownloadMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const presenterRootRef = useRef<HTMLDivElement>(null);

  const metrics = useMemo(
    () =>
      buildPresentationMetrics({
        startDate,
        endDate,
        bandingkan,
        labelLokasi,
        dataDevices,
        dataTiket,
        dataUsiaDevices,
        dataRekonsiliasi,
      }),
    [
      startDate,
      endDate,
      bandingkan,
      labelLokasi,
      dataDevices,
      dataTiket,
      dataUsiaDevices,
      dataRekonsiliasi,
    ],
  );

  // Jaga urutan slide mengikuti SLIDE_CATALOG
  const activeSlides = useMemo(() => {
    const ordered = SLIDE_CATALOG.map((s) => s.id).filter((id) =>
      selectedSlides.includes(id),
    );
    return ordered.length > 0 ? ordered : (["cover"] as SlideId[]);
  }, [selectedSlides]);

  const safeIdx = Math.min(currentIdx, activeSlides.length - 1);
  const activeSlideId = activeSlides[safeIdx];
  const activeSlideMeta =
    SLIDE_CATALOG.find((s) => s.id === activeSlideId) ?? SLIDE_CATALOG[0];

  const config: PresentationConfig = useMemo(
    () => ({
      judul,
      subjudul,
      penyaji,
      themeId,
      selectedSlides: activeSlides,
      catatanKustom,
    }),
    [judul, subjudul, penyaji, themeId, activeSlides, catatanKustom],
  );

  function toggleSlide(id: SlideId) {
    setSelectedSlides((prev) => {
      if (prev.includes(id)) {
        if (prev.length <= 1) return prev;
        return prev.filter((item) => item !== id);
      }
      return [...prev, id];
    });
  }

  function tambahCatatan() {
    const trimmed = catatanInput.trim();
    if (!trimmed || catatanKustom.length >= 3) return;
    setCatatanKustom((prev) => [...prev, trimmed]);
    setCatatanInput("");
  }

  function hapusCatatan(idx: number) {
    setCatatanKustom((prev) => prev.filter((_, i) => i !== idx));
  }

  const goNext = useCallback(() => {
    setCurrentIdx((prev) => Math.min(activeSlides.length - 1, prev + 1));
  }, [activeSlides.length]);

  const goPrev = useCallback(() => {
    setCurrentIdx((prev) => Math.max(0, prev - 1));
  }, []);

  const exitPresentation = useCallback(() => {
    if (typeof document !== "undefined" && document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    setIsPresenting(false);
    setIsFullscreen(false);
  }, []);

  const toggleBrowserFullscreen = useCallback(() => {
    if (typeof document === "undefined") return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      const target = presenterRootRef.current ?? document.documentElement;
      target.requestFullscreen?.().catch(() => {});
    }
  }, []);

  function startPresentation(fromIndex?: number) {
    if (typeof fromIndex === "number") {
      setCurrentIdx(fromIndex);
    }
    setIsPresenting(true);
    if (typeof document !== "undefined") {
      requestAnimationFrame(() => {
        const target = presenterRootRef.current ?? document.documentElement;
        target.requestFullscreen?.().catch(() => {});
      });
    }
  }

  // Pantau status fullscreen browser
  useEffect(() => {
    if (!isPresenting) return;

    function onFullscreenChange() {
      setIsFullscreen(Boolean(document.fullscreenElement));
    }

    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", onFullscreenChange);
    };
  }, [isPresenting]);

  // Navigasi keyboard saat mode presentasi penuh
  useEffect(() => {
    if (!isPresenting) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") {
        e.preventDefault();
        goNext();
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        goPrev();
      } else if (e.key === "Home") {
        e.preventDefault();
        setCurrentIdx(0);
      } else if (e.key === "End") {
        e.preventDefault();
        setCurrentIdx(activeSlides.length - 1);
      } else if (e.key === "Escape") {
        e.preventDefault();
        exitPresentation();
      } else if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        toggleBrowserFullscreen();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    isPresenting,
    goNext,
    goPrev,
    exitPresentation,
    toggleBrowserFullscreen,
    activeSlides.length,
  ]);

  // Kunci scroll body saat presenter aktif
  useEffect(() => {
    if (!isPresenting) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isPresenting]);

  async function handleDownloadPptx() {
    if (downloading) return;
    setDownloading(true);
    setDownloadMsg(null);

    try {
      const res = await fetch("/api/report/pptx", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config, metrics }),
      });

      if (!res.ok) {
        const errJson = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(
          errJson?.error || "Gagal membuat file PowerPoint (.pptx).",
        );
      }

      const blob = await res.blob();
      const disposition = res.headers.get("Content-Disposition") ?? "";
      const match = disposition.match(/filename="([^"]+)"/);
      const fileName =
        match?.[1] || `Laporan-IT-Pradawa_${startDate}_sd_${endDate}.pptx`;

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      setDownloadMsg({
        type: "success",
        text: `File "${fileName}" berhasil diunduh (${activeSlides.length} slide).`,
      });
    } catch (err) {
      setDownloadMsg({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan saat mengunduh PowerPoint.",
      });
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm">
            <Presentation className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-slate-800">
                Studio Presentasi Laporan (PowerPoint)
              </h2>
              <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                {activeSlides.length} Slide
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Data otomatis mengikuti filter laporan ({metrics.periodeLabel} ·{" "}
              {metrics.labelLokasi}). Presentasikan langsung layar penuh atau
              unduh file <span className="font-semibold">.pptx</span>.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSettings((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
              showSettings
                ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            {showSettings ? "Sembunyikan Pengaturan" : "Atur Slide"}
          </button>

          <button
            type="button"
            onClick={() => startPresentation(0)}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:from-indigo-700 hover:to-violet-700 cursor-pointer"
          >
            <Play className="h-4 w-4 fill-current" />
            Mulai Presentasi
          </button>

          <button
            type="button"
            onClick={handleDownloadPptx}
            disabled={downloading}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-amber-700 disabled:cursor-not-allowed disabled:bg-slate-300 cursor-pointer"
          >
            {downloading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            {downloading ? "Menyiapkan PPT..." : "Download PPT (.pptx)"}
          </button>
        </div>
      </div>

      {downloadMsg && (
        <div
          className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs font-medium ${
            downloadMsg.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          <span>{downloadMsg.text}</span>
          <button
            type="button"
            onClick={() => setDownloadMsg(null)}
            className="rounded p-0.5 hover:bg-black/5"
            aria-label="Tutup pesan"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Main Studio Grid */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left Settings Panel */}
        {showSettings && (
          <div className="space-y-4 lg:col-span-4">
            {/* Informasi Sampul */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <h3 className="mb-3 text-xs font-bold tracking-wider text-slate-500 uppercase">
                Informasi Sampul
              </h3>
              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Judul Presentasi
                  </label>
                  <input
                    type="text"
                    value={judul}
                    onChange={(e) => setJudul(e.target.value)}
                    placeholder="Laporan Inventaris & IT Support"
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Subjudul
                  </label>
                  <textarea
                    rows={2}
                    value={subjudul}
                    onChange={(e) => setSubjudul(e.target.value)}
                    className="w-full resize-none rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Nama Penyaji / Departemen
                  </label>
                  <input
                    type="text"
                    value={penyaji}
                    onChange={(e) => setPenyaji(e.target.value)}
                    placeholder="Tim IT — Pradawa Grup"
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>
            </div>

            {/* Tema Slide */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center gap-1.5">
                <Palette className="h-3.5 w-3.5 text-slate-400" />
                <h3 className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                  Tema Visual
                </h3>
              </div>
              <div className="grid gap-2">
                {(Object.keys(PRESENTATION_THEMES) as ThemeId[]).map((id) => {
                  const t = PRESENTATION_THEMES[id];
                  const active = themeId === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setThemeId(id)}
                      className={`flex items-center justify-between rounded-xl border p-2.5 text-left transition cursor-pointer ${
                        active
                          ? "border-indigo-500 bg-indigo-50/50 ring-1 ring-indigo-500"
                          : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="flex overflow-hidden rounded-lg border border-slate-200 shadow-2xs">
                          <span
                            className="h-6 w-5"
                            style={{ backgroundColor: `#${t.primary}` }}
                          />
                          <span
                            className="h-6 w-3"
                            style={{ backgroundColor: `#${t.accent}` }}
                          />
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-slate-800">
                            {t.nama}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {t.deskripsi}
                          </p>
                        </div>
                      </div>
                      {active && (
                        <Check className="h-4 w-4 shrink-0 text-indigo-600" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Pilihan Slide */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                  Daftar Slide ({activeSlides.length}/{SLIDE_CATALOG.length})
                </h3>
                <div className="flex gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setSelectedSlides(DEFAULT_SELECTED_SLIDES)}
                    className="font-medium text-indigo-600 hover:underline cursor-pointer"
                  >
                    Semua
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={() => setSelectedSlides(PRESET_RINGKAS)}
                    className="font-medium text-slate-500 hover:text-slate-800 hover:underline cursor-pointer"
                  >
                    Ringkas (6)
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                {SLIDE_CATALOG.map((slide) => {
                  const checked = selectedSlides.includes(slide.id);
                  const orderIdx = activeSlides.indexOf(slide.id);
                  return (
                    <label
                      key={slide.id}
                      className={`flex cursor-pointer items-start gap-2.5 rounded-lg border px-2.5 py-2 transition ${
                        checked
                          ? "border-slate-200 bg-slate-50/70"
                          : "border-transparent hover:bg-slate-50"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSlide(slide.id)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-semibold text-slate-700">
                            {slide.label}
                          </span>
                          {checked && (
                            <span className="rounded bg-slate-200/80 px-1.5 py-0.2 text-[10px] font-bold text-slate-600">
                              #{orderIdx + 1}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400">
                          {slide.desc}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Catatan Tambahan untuk Slide Kesimpulan */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <h3 className="mb-1 text-xs font-bold tracking-wider text-slate-500 uppercase">
                Catatan / Rekomendasi Kustom
              </h3>
              <p className="mb-2.5 text-[11px] text-slate-400">
                Opsional (maks. 3 poin). Akan tampil di slide Kesimpulan &amp;
                file PPT.
              </p>

              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={catatanInput}
                  onChange={(e) => setCatatanInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      tambahCatatan();
                    }
                  }}
                  disabled={catatanKustom.length >= 3}
                  placeholder="mis. Usulan peremajaan 5 laptop Q2..."
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs outline-none focus:border-indigo-500 disabled:bg-slate-100"
                />
                <button
                  type="button"
                  onClick={tambahCatatan}
                  disabled={!catatanInput.trim() || catatanKustom.length >= 3}
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:bg-slate-300 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              {catatanKustom.length > 0 && (
                <ul className="mt-2.5 space-y-1.5">
                  {catatanKustom.map((item, idx) => (
                    <li
                      key={idx}
                      className="flex items-start justify-between gap-2 rounded-lg bg-amber-50/70 px-2.5 py-1.5 text-xs text-slate-700"
                    >
                      <span className="leading-snug">{item}</span>
                      <button
                        type="button"
                        onClick={() => hapusCatatan(idx)}
                        className="shrink-0 text-slate-400 hover:text-red-600 cursor-pointer"
                        aria-label="Hapus catatan"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {/* Right Live Preview & Filmstrip */}
        <div
          className={`space-y-4 ${
            showSettings ? "lg:col-span-8" : "lg:col-span-12"
          }`}
        >
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-900/5 p-3 shadow-sm sm:p-4">
            {/* 16:9 Live Preview Stage */}
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
              <ScaledSlideCanvas>
                <PresentationSlide
                  slideId={activeSlideId}
                  config={config}
                  metrics={metrics}
                  slideNum={safeIdx + 1}
                  totalSlides={activeSlides.length}
                />
              </ScaledSlideCanvas>
            </div>

            {/* Preview Controls */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={goPrev}
                  disabled={safeIdx <= 0}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" /> Sebelumnya
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  disabled={safeIdx >= activeSlides.length - 1}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                >
                  Berikutnya <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <div className="text-xs font-semibold text-slate-600">
                Slide {safeIdx + 1} / {activeSlides.length} ·{" "}
                <span className="text-indigo-700">{activeSlideMeta.label}</span>
              </div>

              <button
                type="button"
                onClick={() => startPresentation(safeIdx)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 cursor-pointer"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                Layar Penuh dari Slide Ini
              </button>
            </div>
          </div>

          {/* Slide Filmstrip Thumbnails */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                Navigasi Slide (Klik untuk Pratinjau)
              </p>
              <span className="text-[11px] text-slate-400">
                Saat layar penuh gunakan tombol panah ← / → atau Spasi
              </span>
            </div>

            <div className="flex gap-3 overflow-x-auto pb-2">
              {activeSlides.map((id, idx) => {
                const meta = SLIDE_CATALOG.find((s) => s.id === id);
                const isSelected = idx === safeIdx;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setCurrentIdx(idx)}
                    className={`group w-44 shrink-0 text-left transition cursor-pointer ${
                      isSelected
                        ? "opacity-100"
                        : "opacity-80 hover:opacity-100"
                    }`}
                  >
                    <div
                      className={`overflow-hidden rounded-lg border-2 bg-white shadow-xs transition ${
                        isSelected
                          ? "border-indigo-600 ring-2 ring-indigo-500/20"
                          : "border-slate-200 group-hover:border-slate-300"
                      }`}
                    >
                      <ScaledSlideCanvas>
                        <PresentationSlide
                          slideId={id}
                          config={config}
                          metrics={metrics}
                          slideNum={idx + 1}
                          totalSlides={activeSlides.length}
                        />
                      </ScaledSlideCanvas>
                    </div>
                    <p
                      className={`mt-1.5 truncate text-[11px] font-semibold ${
                        isSelected ? "text-indigo-700" : "text-slate-600"
                      }`}
                    >
                      {idx + 1}. {meta?.shortLabel ?? id}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Fullscreen Live Slideshow Presenter */}
      {isPresenting &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={presenterRootRef}
            className="fixed inset-0 z-[100] flex flex-col bg-slate-950 text-white"
          >
            {/* Slide Stage */}
            <div className="relative flex-1 overflow-hidden p-3 sm:p-6">
              <ScaledSlideCanvas fitViewport>
                <div className="h-full w-full overflow-hidden rounded-lg shadow-2xl">
                  <PresentationSlide
                    slideId={activeSlideId}
                    config={config}
                    metrics={metrics}
                    slideNum={safeIdx + 1}
                    totalSlides={activeSlides.length}
                  />
                </div>
              </ScaledSlideCanvas>

              {/* Left / Right Subtle Hover Navigation Zones */}
              {safeIdx > 0 && (
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Slide sebelumnya"
                  className="absolute top-1/2 left-3 -translate-y-1/2 rounded-full bg-slate-900/60 p-3 text-white/80 opacity-40 backdrop-blur-xs transition hover:bg-slate-800 hover:text-white hover:opacity-100 cursor-pointer"
                >
                  <ChevronLeft className="h-6 w-6" />
                </button>
              )}

              {safeIdx < activeSlides.length - 1 && (
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Slide berikutnya"
                  className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full bg-slate-900/60 p-3 text-white/80 opacity-40 backdrop-blur-xs transition hover:bg-slate-800 hover:text-white hover:opacity-100 cursor-pointer"
                >
                  <ChevronRight className="h-6 w-6" />
                </button>
              )}
            </div>

            {/* Bottom Presenter Control HUD */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-slate-900/95 px-5 py-2.5 text-xs">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={goPrev}
                  disabled={safeIdx <= 0}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 font-medium text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-30 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" /> Prev
                </button>
                <span className="min-w-[74px] text-center font-mono font-semibold text-slate-200">
                  {safeIdx + 1} / {activeSlides.length}
                </span>
                <button
                  type="button"
                  onClick={goNext}
                  disabled={safeIdx >= activeSlides.length - 1}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 font-medium text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-30 cursor-pointer"
                >
                  Next <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              {/* Slide Jump Dots / Pills */}
              <div className="hidden items-center gap-1.5 md:flex">
                {activeSlides.map((id, idx) => {
                  const meta = SLIDE_CATALOG.find((s) => s.id === id);
                  const active = idx === safeIdx;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setCurrentIdx(idx)}
                      title={`${idx + 1}. ${meta?.label ?? id}`}
                      className={`rounded-md px-2 py-1 text-[11px] font-medium transition cursor-pointer ${
                        active
                          ? "bg-indigo-500 text-white"
                          : "bg-white/5 text-slate-400 hover:bg-white/15 hover:text-white"
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadPptx}
                  disabled={downloading}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/90 px-3 py-1.5 font-semibold text-slate-950 transition hover:bg-amber-400 disabled:opacity-50 cursor-pointer"
                >
                  {downloading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  Download PPT
                </button>

                <button
                  type="button"
                  onClick={toggleBrowserFullscreen}
                  title="Toggle Layar Penuh (F)"
                  className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-slate-200 transition hover:bg-white/20 cursor-pointer"
                >
                  {isFullscreen ? (
                    <Minimize2 className="h-4 w-4" />
                  ) : (
                    <Maximize2 className="h-4 w-4" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={exitPresentation}
                  className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white transition hover:bg-rose-500 cursor-pointer"
                >
                  <X className="h-4 w-4" /> Keluar (Esc)
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
