// src/app/(dashboard)/report/presentasi-slides.tsx
"use client";

import { useEffect, useRef, useState } from "react";
import {
  PRESENTATION_THEMES,
  formatRataDurasi,
  formatRupiah,
  formatRupiahRingkas,
  formatYoYLabel,
  type Breakdown,
  type PresentationConfig,
  type PresentationMetrics,
  type PresentationTheme,
  type SlideId,
  type TrenBulanan,
} from "@/lib/report-presentation";

const BASE_W = 1280;
const BASE_H = 720;

const hex = (c: string) => `#${c}`;

/**
 * Membungkus slide 1280×720 dengan skala proporsional agar proporsi teks,
 * kartu, grafik, dan tabel selalu identik di preview, thumbnail, maupun fullscreen.
 */
export function ScaledSlideCanvas({
  children,
  className = "",
  fitViewport = false,
}: {
  children: React.ReactNode;
  className?: string;
  fitViewport?: boolean;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number }>({
    w: BASE_W,
    h: BASE_H,
  });

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize({ w: rect.width, h: rect.height });
      }
    };
    update();

    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const scale = fitViewport
    ? Math.min(size.w / BASE_W, size.h / BASE_H)
    : size.w / BASE_W;

  const scaledW = BASE_W * scale;
  const scaledH = BASE_H * scale;

  return (
    <div
      ref={hostRef}
      className={
        fitViewport
          ? `relative flex h-full w-full items-center justify-center overflow-hidden ${className}`
          : `relative aspect-video w-full overflow-hidden ${className}`
      }
    >
      <div
        style={{
          width: scaledW,
          height: scaledH,
          position: "relative",
          flexShrink: 0,
        }}
      >
        <div
          style={{
            width: BASE_W,
            height: BASE_H,
            transform: `scale(${scale})`,
            transformOrigin: "top left",
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

export function PresentationSlide({
  slideId,
  config,
  metrics,
  slideNum,
  totalSlides,
}: {
  slideId: SlideId;
  config: PresentationConfig;
  metrics: PresentationMetrics;
  slideNum: number;
  totalSlides: number;
}) {
  const theme = PRESENTATION_THEMES[config.themeId] ?? PRESENTATION_THEMES.pradawa;

  switch (slideId) {
    case "cover":
      return <CoverSlide theme={theme} config={config} metrics={metrics} />;
    case "ringkasan":
      return (
        <RingkasanSlide
          theme={theme}
          config={config}
          metrics={metrics}
          slideNum={slideNum}
          totalSlides={totalSlides}
        />
      );
    case "tren-device":
      return (
        <TrenSlide
          theme={theme}
          config={config}
          metrics={metrics}
          mode="devices"
          slideNum={slideNum}
          totalSlides={totalSlides}
        />
      );
    case "distribusi-device":
      return (
        <DistribusiDeviceSlide
          theme={theme}
          config={config}
          metrics={metrics}
          slideNum={slideNum}
          totalSlides={totalSlides}
        />
      );
    case "daftar-device":
      return (
        <DaftarDeviceSlide
          theme={theme}
          config={config}
          metrics={metrics}
          slideNum={slideNum}
          totalSlides={totalSlides}
        />
      );
    case "usia-device":
      return (
        <UsiaDeviceSlide
          theme={theme}
          config={config}
          metrics={metrics}
          slideNum={slideNum}
          totalSlides={totalSlides}
        />
      );
    case "garansi-device":
      return (
        <GaransiDeviceSlide
          theme={theme}
          config={config}
          metrics={metrics}
          slideNum={slideNum}
          totalSlides={totalSlides}
        />
      );
    case "rekonsiliasi":
      return (
        <RekonsiliasiSlide
          theme={theme}
          config={config}
          metrics={metrics}
          slideNum={slideNum}
          totalSlides={totalSlides}
        />
      );
    case "tren-tiket":
      return (
        <TrenSlide
          theme={theme}
          config={config}
          metrics={metrics}
          mode="tiket"
          slideNum={slideNum}
          totalSlides={totalSlides}
        />
      );
    case "distribusi-tiket":
      return (
        <DistribusiTiketSlide
          theme={theme}
          config={config}
          metrics={metrics}
          slideNum={slideNum}
          totalSlides={totalSlides}
        />
      );
    case "kesimpulan":
      return (
        <KesimpulanSlide
          theme={theme}
          config={config}
          metrics={metrics}
          slideNum={slideNum}
          totalSlides={totalSlides}
        />
      );
  }
}

function SlideFrame({
  theme,
  config,
  metrics,
  sectionLabel,
  title,
  slideNum,
  totalSlides,
  children,
}: {
  theme: PresentationTheme;
  config: PresentationConfig;
  metrics: PresentationMetrics;
  sectionLabel: string;
  title: string;
  slideNum: number;
  totalSlides: number;
  children: React.ReactNode;
}) {
  return (
    <div
      className="relative flex h-full w-full flex-col select-none overflow-hidden"
      style={{ backgroundColor: hex(theme.surface), color: hex(theme.textDark) }}
    >
      {/* Top Accent Bar */}
      <div className="h-2 w-full shrink-0" style={{ backgroundColor: hex(theme.primary) }} />

      {/* Header */}
      <div className="flex items-center justify-between px-12 pt-5 pb-3">
        <div className="min-w-0 pr-6">
          <p
            className="text-xs font-bold tracking-[0.14em] uppercase"
            style={{ color: hex(theme.accent) }}
          >
            {sectionLabel}
          </p>
          <h2
            className="mt-0.5 truncate text-[28px] font-bold leading-tight"
            style={{ color: hex(theme.primary) }}
          >
            {title}
          </h2>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-xs font-semibold" style={{ color: hex(theme.textDark) }}>
            {metrics.periodeLabel}
          </p>
          <p
            className="max-w-[320px] truncate text-[11px]"
            style={{ color: hex(theme.textMuted) }}
          >
            {metrics.labelLokasi}
          </p>
        </div>
      </div>

      <div className="mx-12 h-px shrink-0" style={{ backgroundColor: hex(theme.border) }} />

      {/* Main Content */}
      <div className="flex-1 overflow-hidden px-12 py-4">{children}</div>

      {/* Footer */}
      <div
        className="mx-12 flex items-center justify-between border-t py-2.5 text-[11px]"
        style={{
          borderColor: hex(theme.border),
          color: hex(theme.textMuted),
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo-pradawa.png"
            alt="Logo Pradawa"
            className="h-5 w-5 object-contain shrink-0"
          />
          <span className="truncate">
            Pradawa Grup · {config.judul} · {metrics.periodeLabel}
          </span>
        </div>
        <span className="font-bold shrink-0" style={{ color: hex(theme.primary) }}>
          {slideNum} / {totalSlides}
        </span>
      </div>
    </div>
  );
}

function SlideKpiCard({
  theme,
  label,
  value,
  subtext,
  subColor,
  stripeColor,
  compact = false,
}: {
  theme: PresentationTheme;
  label: string;
  value: string;
  subtext?: string;
  subColor?: string;
  stripeColor: string;
  compact?: boolean;
}) {
  return (
    <div
      className="relative flex flex-col justify-between overflow-hidden rounded-xl border bg-white shadow-2xs"
      style={{
        borderColor: hex(theme.border),
        padding: compact ? "12px 16px" : "16px 18px",
      }}
    >
      <div
        className="absolute inset-x-3 top-0 h-1 rounded-b-full"
        style={{ backgroundColor: hex(stripeColor) }}
      />
      <p className="text-xs font-semibold" style={{ color: hex(theme.textMuted) }}>
        {label}
      </p>
      <p
        className={`mt-1 truncate font-bold leading-tight ${
          value.length > 13 ? "text-2xl" : compact ? "text-[26px]" : "text-3xl"
        }`}
        style={{ color: hex(theme.textDark) }}
      >
        {value}
      </p>
      {subtext && (
        <p
          className="mt-1.5 truncate text-[11px] font-medium"
          style={{ color: hex(subColor ?? theme.textMuted) }}
        >
          {subtext}
        </p>
      )}
    </div>
  );
}

function toneHex(
  tone: "up" | "down" | "flat" | "none",
  theme: PresentationTheme,
  invertGood = false,
): string {
  if (tone === "up") return invertGood ? theme.danger : theme.success;
  if (tone === "down") return invertGood ? theme.success : theme.danger;
  return theme.textMuted;
}

/* ==================== SLIDE 1: COVER ==================== */
function CoverSlide({
  theme,
  config,
  metrics,
}: {
  theme: PresentationTheme;
  config: PresentationConfig;
  metrics: PresentationMetrics;
}) {
  const rek = metrics.rekonsiliasi;
  const nettStr =
    rek.ringkasan.nettPerubahan > 0
      ? `+${rek.ringkasan.nettPerubahan}`
      : String(rek.ringkasan.nettPerubahan);

  const highlights = [
    {
      label: "Total Perangkat Aktif",
      value: `${metrics.usia.totalAktif.toLocaleString("id-ID")} unit`,
      sub: `Nett ${nettStr} vs ${rek.tahunSebelumnya} · usia ${metrics.usia.rataRataUsiaTahun.toFixed(1)} thn`,
    },
    {
      label: "Pengadaan Perangkat Baru",
      value: `${metrics.devices.ringkasan.totalPerangkatBaru.toLocaleString("id-ID")} unit`,
      sub: `Nilai ${formatRupiahRingkas(metrics.devices.ringkasan.totalNilaiPembelian)}`,
    },
    {
      label: "Tiket Troubleshooting",
      value: `${metrics.tiket.ringkasan.totalTiket.toLocaleString("id-ID")} tiket`,
      sub: `${metrics.tiket.tingkatPenyelesaian}% selesai · ${metrics.tiket.ringkasan.totalKritis} kritis`,
    },
  ];

  return (
    <div
      className="relative flex h-full w-full select-none overflow-hidden text-white"
      style={{ backgroundColor: hex(theme.primary) }}
    >
      {/* Left Main Content */}
      <div className="flex w-[67%] flex-col justify-between p-14">
        <div className="flex items-center gap-4">
          <div className="flex h-[76px] w-[76px] items-center justify-center rounded-2xl bg-white p-2.5 shadow-lg">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-pradawa.png"
              alt="Logo Pradawa"
              className="h-full w-full object-contain"
            />
          </div>
          <div>
            <p
              className="text-sm font-bold tracking-[0.22em]"
              style={{ color: hex(theme.accent) }}
            >
              PRADAWA GRUP
            </p>
            <p className="mt-0.5 text-xs tracking-wider text-slate-300">
              IT INVENTORY &amp; SUPPORT REPORT
            </p>
          </div>
        </div>

        <div className="my-auto py-4">
          <h1 className="text-[44px] font-extrabold leading-[1.14] tracking-tight text-white">
            {config.judul || "Laporan Inventaris & IT Support"}
          </h1>
          <p className="mt-4 max-w-[680px] text-lg leading-relaxed text-slate-300">
            {config.subjudul ||
              "Ringkasan Performa Perangkat IT, Analisis Usia Aset & Layanan Troubleshooting"}
          </p>
          <div
            className="mt-6 h-1.5 w-36 rounded-full"
            style={{ backgroundColor: hex(theme.accent) }}
          />
        </div>

        <div className="grid grid-cols-[120px_1fr] gap-y-2 text-sm">
          <span className="font-bold tracking-wider" style={{ color: hex(theme.accent) }}>
            PERIODE
          </span>
          <span className="text-slate-100">{metrics.periodeLabel}</span>

          <span className="font-bold tracking-wider" style={{ color: hex(theme.accent) }}>
            CAKUPAN
          </span>
          <span className="truncate text-slate-100">{metrics.labelLokasi}</span>

          <span className="font-bold tracking-wider" style={{ color: hex(theme.accent) }}>
            PENYAJI
          </span>
          <span className="text-slate-100">
            {config.penyaji || "Tim IT — Pradawa Grup"}
          </span>

          <span className="font-bold tracking-wider" style={{ color: hex(theme.accent) }}>
            TANGGAL
          </span>
          <span className="text-slate-100">{metrics.tanggalBuat}</span>
        </div>
      </div>

      {/* Accent Stripe */}
      <div className="w-2 shrink-0" style={{ backgroundColor: hex(theme.accent) }} />

      {/* Right Summary Column */}
      <div
        className="flex flex-1 flex-col justify-center gap-5 px-10 py-12"
        style={{ backgroundColor: hex(theme.secondary) }}
      >
        <p
          className="text-xs font-bold tracking-[0.18em]"
          style={{ color: hex(theme.accent) }}
        >
          SEKILAS DATA PERIODE INI
        </p>

        {highlights.map((h) => (
          <div
            key={h.label}
            className="rounded-2xl border p-6 shadow-md"
            style={{
              backgroundColor: hex(theme.primary),
              borderColor: `${hex(theme.accent)}55`,
            }}
          >
            <p className="text-xs font-medium text-slate-300">{h.label}</p>
            <p className="mt-1.5 text-[34px] font-bold leading-none text-white">
              {h.value}
            </p>
            <p
              className="mt-2.5 text-xs font-semibold"
              style={{ color: hex(theme.accent) }}
            >
              {h.sub}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ==================== SLIDE 2: EXECUTIVE SUMMARY ==================== */
function RingkasanSlide({
  theme,
  config,
  metrics,
  slideNum,
  totalSlides,
}: {
  theme: PresentationTheme;
  config: PresentationConfig;
  metrics: PresentationMetrics;
  slideNum: number;
  totalSlides: number;
}) {
  const d = metrics.devices.ringkasan;
  const dPrev = metrics.devices.ringkasanSebelumnya;
  const t = metrics.tiket.ringkasan;
  const tPrev = metrics.tiket.ringkasanSebelumnya;

  const devYoy = formatYoYLabel(
    d.totalPerangkatBaru,
    dPrev?.totalPerangkatBaru,
    metrics.bandingkan,
  );
  const valYoy = formatYoYLabel(
    d.totalNilaiPembelian,
    dPrev?.totalNilaiPembelian,
    metrics.bandingkan,
  );
  const tktYoy = formatYoYLabel(
    t.totalTiket,
    tPrev?.totalTiket,
    metrics.bandingkan,
  );
  const krtYoy = formatYoYLabel(
    t.totalKritis,
    tPrev?.totalKritis,
    metrics.bandingkan,
  );

  return (
    <SlideFrame
      theme={theme}
      config={config}
      metrics={metrics}
      sectionLabel="Ringkasan Eksekutif"
      title="Ikhtisar Inventaris IT & Layanan Support"
      slideNum={slideNum}
      totalSlides={totalSlides}
    >
      <div className="flex h-full flex-col gap-4">
        <div className="grid grid-cols-4 gap-4">
          <SlideKpiCard
            theme={theme}
            label="Perangkat Baru"
            value={d.totalPerangkatBaru.toLocaleString("id-ID")}
            subtext={devYoy.text || "Periode berjalan"}
            subColor={toneHex(devYoy.tone, theme)}
            stripeColor={theme.primary}
          />
          <SlideKpiCard
            theme={theme}
            label="Nilai Pembelian"
            value={formatRupiahRingkas(d.totalNilaiPembelian)}
            subtext={valYoy.text || formatRupiah(d.totalNilaiPembelian)}
            subColor={toneHex(valYoy.tone, theme)}
            stripeColor={theme.accent}
          />
          <SlideKpiCard
            theme={theme}
            label="Total Aset Aktif"
            value={metrics.usia.totalAktif.toLocaleString("id-ID")}
            subtext={`${metrics.usia.diAtas5Tahun} unit > 5 thn · Selisih rek: ${metrics.rekonsiliasi.ringkasan.selisih === 0 ? "0" : metrics.rekonsiliasi.ringkasan.selisih > 0 ? `+${metrics.rekonsiliasi.ringkasan.selisih}` : metrics.rekonsiliasi.ringkasan.selisih}`}
            subColor={
              metrics.rekonsiliasi.ringkasan.selisih !== 0 ||
              metrics.usia.diAtas5Tahun > 0
                ? theme.danger
                : theme.textMuted
            }
            stripeColor="2563EB"
          />
          <SlideKpiCard
            theme={theme}
            label={`Pengurangan Aset (${metrics.rekonsiliasi.tahun})`}
            value={
              metrics.rekonsiliasi.ringkasan.totalPengurangan > 0
                ? `-${metrics.rekonsiliasi.ringkasan.totalPengurangan.toLocaleString("id-ID")}`
                : "0"
            }
            subtext={`Rusak ${metrics.rekonsiliasi.ringkasan.rusak} · Hilang ${metrics.rekonsiliasi.ringkasan.hilang} · Lainnya ${metrics.rekonsiliasi.ringkasan.disposal}`}
            subColor={
              metrics.rekonsiliasi.ringkasan.totalPengurangan > 0
                ? "EA580C"
                : theme.success
            }
            stripeColor={
              metrics.rekonsiliasi.ringkasan.totalPengurangan > 0
                ? "EA580C"
                : theme.success
            }
          />
        </div>

        <div className="grid grid-cols-4 gap-4">
          <SlideKpiCard
            theme={theme}
            label="Total Tiket Support"
            value={t.totalTiket.toLocaleString("id-ID")}
            subtext={tktYoy.text || "Periode berjalan"}
            subColor={toneHex(tktYoy.tone, theme, true)}
            stripeColor="E11D48"
          />
          <SlideKpiCard
            theme={theme}
            label="Tingkat Penyelesaian"
            value={`${metrics.tiket.tingkatPenyelesaian}%`}
            subtext={
              t.rataRataDurasiHari !== null
                ? `${t.totalSelesai}/${t.totalTiket} selesai · rata-rata ${formatRataDurasi(t.rataRataDurasiHari)}`
                : `${t.totalSelesai} dari ${t.totalTiket} tiket selesai`
            }
            subColor={theme.success}
            stripeColor={theme.success}
          />
          <SlideKpiCard
            theme={theme}
            label="Tiket Masih Aktif"
            value={t.totalAktif.toLocaleString("id-ID")}
            subtext="Status Baru / Diproses"
            subColor={t.totalAktif > 0 ? "D97706" : theme.success}
            stripeColor="F59E0B"
          />
          <SlideKpiCard
            theme={theme}
            label="Tiket Kritis"
            value={t.totalKritis.toLocaleString("id-ID")}
            subtext={krtYoy.text || "Dampak: Pekerjaan berhenti"}
            subColor={toneHex(krtYoy.tone, theme, true)}
            stripeColor={theme.danger}
          />
        </div>

        <div
          className="relative flex-1 overflow-hidden rounded-xl border bg-white p-5 pl-7 shadow-2xs"
          style={{ borderColor: hex(theme.border) }}
        >
          <div
            className="absolute inset-y-0 left-0 w-2"
            style={{ backgroundColor: hex(theme.accent) }}
          />
          <p
            className="text-xs font-bold tracking-wider uppercase"
            style={{ color: hex(theme.primary) }}
          >
            Sorotan Utama Periode Ini
          </p>
          <ul className="mt-3 space-y-2.5 text-[14px] leading-snug text-slate-700">
            {metrics.autoInsights.slice(0, 4).map((line, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <span
                  className="mt-1.5 h-2 w-2 shrink-0 rounded-xs"
                  style={{ backgroundColor: hex(theme.accent) }}
                />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </SlideFrame>
  );
}

/* ==================== PURE SVG BAR CHART ==================== */
function SlideBarChart({
  data,
  bandingkan,
  primaryColor,
}: {
  data: TrenBulanan[];
  bandingkan: boolean;
  primaryColor: string;
}) {
  const hasAny = data.some(
    (d) => d.periodeIni > 0 || (d.periodeSebelumnya ?? 0) > 0,
  );
  if (data.length === 0 || !hasAny) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-slate-400">
        Belum ada data transaksi pada rentang periode ini.
      </div>
    );
  }

  const width = 1120;
  const height = 320;
  const padL = 46;
  const padR = 20;
  const padT = 36;
  const padB = 40;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxRaw = Math.max(
    1,
    ...data.map((d) =>
      Math.max(d.periodeIni, bandingkan ? (d.periodeSebelumnya ?? 0) : 0),
    ),
  );
  const yMax = Math.ceil(maxRaw / 4) * 4 || maxRaw;
  const ticks = 4;

  const groupW = plotW / data.length;
  const barGap = bandingkan ? 4 : 0;
  const maxBarW = bandingkan ? 28 : 42;
  const barW = Math.min(
    maxBarW,
    Math.max(8, (groupW * 0.68 - barGap) / (bandingkan ? 2 : 1)),
  );

  return (
    <div className="flex h-full flex-col">
      {bandingkan && (
        <div className="mb-1 flex items-center justify-end gap-5 text-xs font-medium text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-xs"
              style={{ backgroundColor: hex(primaryColor) }}
            />
            Periode Ini
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-slate-300" />
            Setahun Lalu
          </span>
        </div>
      )}
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-full w-full overflow-visible"
      >
        {Array.from({ length: ticks + 1 }).map((_, idx) => {
          const val = Math.round((yMax / ticks) * idx);
          const y = padT + plotH - (plotH * idx) / ticks;
          return (
            <g key={idx}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="#e2e8f0"
                strokeDasharray={idx === 0 ? undefined : "4 4"}
              />
              <text
                x={padL - 10}
                y={y + 4}
                textAnchor="end"
                fontSize="11"
                fill="#64748b"
              >
                {val}
              </text>
            </g>
          );
        })}

        {data.map((d, idx) => {
          const centerX = padL + groupW * idx + groupW / 2;
          const h1 = (d.periodeIni / yMax) * plotH;
          const y1 = padT + plotH - h1;

          const prevVal = d.periodeSebelumnya ?? 0;
          const h2 = (prevVal / yMax) * plotH;
          const y2 = padT + plotH - h2;

          const x1 = bandingkan ? centerX - barW - barGap / 2 : centerX - barW / 2;
          const x2 = centerX + barGap / 2;

          return (
            <g key={d.bulan}>
              <rect
                x={x1}
                y={y1}
                width={barW}
                height={Math.max(0, h1)}
                rx={4}
                fill={hex(primaryColor)}
              />
              {d.periodeIni > 0 && (
                <text
                  x={x1 + barW / 2}
                  y={y1 - 6}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="700"
                  fill="#0f172a"
                >
                  {d.periodeIni}
                </text>
              )}

              {bandingkan && (
                <>
                  <rect
                    x={x2}
                    y={y2}
                    width={barW}
                    height={Math.max(0, h2)}
                    rx={4}
                    fill="#cbd5e1"
                  />
                  {prevVal > 0 && (
                    <text
                      x={x2 + barW / 2}
                      y={y2 - 6}
                      textAnchor="middle"
                      fontSize="10"
                      fill="#64748b"
                    >
                      {prevVal}
                    </text>
                  )}
                </>
              )}

              <text
                x={centerX}
                y={height - 14}
                textAnchor="middle"
                fontSize="11"
                fill="#64748b"
              >
                {d.bulan}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/* ==================== SLIDE 3 & 7: TREN ==================== */
function TrenSlide({
  theme,
  config,
  metrics,
  mode,
  slideNum,
  totalSlides,
}: {
  theme: PresentationTheme;
  config: PresentationConfig;
  metrics: PresentationMetrics;
  mode: "devices" | "tiket";
  slideNum: number;
  totalSlides: number;
}) {
  const isDev = mode === "devices";

  const cards = isDev
    ? (() => {
        const r = metrics.devices.ringkasan;
        const prev = metrics.devices.ringkasanSebelumnya;
        const yoyT = formatYoYLabel(
          r.totalPerangkatBaru,
          prev?.totalPerangkatBaru,
          metrics.bandingkan,
        );
        const yoyV = formatYoYLabel(
          r.totalNilaiPembelian,
          prev?.totalNilaiPembelian,
          metrics.bandingkan,
        );
        return [
          {
            label: "Total Perangkat Baru",
            value: r.totalPerangkatBaru.toLocaleString("id-ID"),
            subtext: yoyT.text || "Periode aktif",
            subColor: toneHex(yoyT.tone, theme),
            stripeColor: theme.primary,
          },
          {
            label: "Total Nilai Pembelian",
            value: formatRupiahRingkas(r.totalNilaiPembelian),
            subtext: yoyV.text || formatRupiah(r.totalNilaiPembelian),
            subColor: toneHex(yoyV.tone, theme),
            stripeColor: theme.accent,
          },
          {
            label: "Status Aktif",
            value: r.totalAktif.toLocaleString("id-ID"),
            subtext: "Siap / sedang digunakan",
            subColor: theme.success,
            stripeColor: theme.success,
          },
          {
            label: "Bulan Tertinggi",
            value: metrics.devices.puncakBulan
              ? `${metrics.devices.puncakBulan.jumlah} unit`
              : "-",
            subtext: metrics.devices.puncakBulan
              ? `Puncak di ${metrics.devices.puncakBulan.bulan}`
              : "Belum ada pengadaan",
            subColor: theme.textMuted,
            stripeColor: "2563EB",
          },
        ];
      })()
    : (() => {
        const r = metrics.tiket.ringkasan;
        const prev = metrics.tiket.ringkasanSebelumnya;
        const yoyT = formatYoYLabel(
          r.totalTiket,
          prev?.totalTiket,
          metrics.bandingkan,
        );
        return [
          {
            label: "Total Tiket",
            value: r.totalTiket.toLocaleString("id-ID"),
            subtext: yoyT.text || "Periode aktif",
            subColor: toneHex(yoyT.tone, theme, true),
            stripeColor: "E11D48",
          },
          {
            label: "Tiket Selesai",
            value: `${r.totalSelesai} (${metrics.tiket.tingkatPenyelesaian}%)`,
            subtext:
              r.rataRataDurasiHari === 0
                ? `Selesai hari sama (${r.totalSelesaiHariSama} tiket)`
                : r.rataRataDurasiHari !== null
                  ? `Rata-rata ${formatRataDurasi(r.rataRataDurasiHari)} · ${r.totalSelesaiHariSama} hari sama`
                  : "Tingkat penyelesaian",
            subColor: theme.success,
            stripeColor: theme.success,
          },
          {
            label: "Tiket Aktif / Kritis",
            value: `${r.totalAktif} / ${r.totalKritis}`,
            subtext: "Aktif · Pekerjaan berhenti",
            subColor: r.totalKritis > 0 ? theme.danger : theme.textMuted,
            stripeColor: "F59E0B",
          },
          {
            label: "Bulan Tertinggi",
            value: metrics.tiket.puncakBulan
              ? `${metrics.tiket.puncakBulan.jumlah} tiket`
              : "-",
            subtext: metrics.tiket.puncakBulan
              ? `Puncak di ${metrics.tiket.puncakBulan.bulan}`
              : "Belum ada tiket",
            subColor: theme.textMuted,
            stripeColor: theme.primary,
          },
        ];
      })();

  return (
    <SlideFrame
      theme={theme}
      config={config}
      metrics={metrics}
      sectionLabel={isDev ? "Analisis Perangkat" : "Analisis Troubleshooting"}
      title={
        isDev
          ? "Tren Pengadaan Perangkat Baru per Bulan"
          : "Ringkasan & Tren Tiket Troubleshooting per Bulan"
      }
      slideNum={slideNum}
      totalSlides={totalSlides}
    >
      <div className="flex h-full flex-col gap-4">
        <div className="grid grid-cols-4 gap-4">
          {cards.map((c) => (
            <SlideKpiCard key={c.label} theme={theme} compact {...c} />
          ))}
        </div>

        <div
          className="flex-1 overflow-hidden rounded-xl border bg-white p-5 shadow-2xs"
          style={{ borderColor: hex(theme.border) }}
        >
          <SlideBarChart
            data={isDev ? metrics.devices.trenBulanan : metrics.tiket.trenBulanan}
            bandingkan={metrics.bandingkan}
            primaryColor={isDev ? theme.primary : "E11D48"}
          />
        </div>
      </div>
    </SlideFrame>
  );
}

/* ==================== PURE SVG DONUT CARD ==================== */
function SlideBreakdownCard({
  theme,
  title,
  items,
  withDonut,
  maxRows,
}: {
  theme: PresentationTheme;
  title: string;
  items: Breakdown[];
  withDonut: boolean;
  maxRows: number;
}) {
  const total = items.reduce((s, it) => s + it.jumlah, 0);
  const topChart = items.slice(0, 6);
  const radius = 58;
  const circumference = 2 * Math.PI * radius;

  const segments = topChart.reduce<
    { nama: string; color: string; dash: number; offset: number }[]
  >((acc, it, idx) => {
    const prevSum = acc.reduce((s, seg) => s + seg.dash, 0);
    const dash = total > 0 ? (it.jumlah / total) * circumference : 0;
    acc.push({
      nama: it.nama,
      color: theme.chartColors[idx % theme.chartColors.length],
      dash,
      offset: -prevSum,
    });
    return acc;
  }, []);

  return (
    <div
      className={`flex h-full flex-col overflow-hidden rounded-xl border bg-white shadow-2xs ${
        withDonut ? "p-5" : "p-4"
      }`}
      style={{ borderColor: hex(theme.border) }}
    >
      <h3 className="text-sm font-bold" style={{ color: hex(theme.primary) }}>
        {title}
      </h3>

      {items.length === 0 || total === 0 ? (
        <div className="flex flex-1 items-center justify-center text-xs text-slate-400">
          Belum ada data
        </div>
      ) : (
        <>
          {withDonut && (
            <div className="my-3 flex items-center justify-center">
              <svg width="164" height="164" viewBox="0 0 164 164">
                <g transform="rotate(-90 82 82)">
                  <circle
                    cx="82"
                    cy="82"
                    r={radius}
                    fill="none"
                    stroke="#f1f5f9"
                    strokeWidth="22"
                  />
                  {segments.map((seg) => (
                    <circle
                      key={seg.nama}
                      cx="82"
                      cy="82"
                      r={radius}
                      fill="none"
                      stroke={hex(seg.color)}
                      strokeWidth="22"
                      strokeDasharray={`${Math.max(0, seg.dash - 1.5)} ${circumference}`}
                      strokeDashoffset={seg.offset}
                    />
                  ))}
                </g>
                <text
                  x="82"
                  y="79"
                  textAnchor="middle"
                  fontSize="24"
                  fontWeight="800"
                  fill={hex(theme.textDark)}
                >
                  {total}
                </text>
                <text
                  x="82"
                  y="97"
                  textAnchor="middle"
                  fontSize="10"
                  fill={hex(theme.textMuted)}
                >
                  Total
                </text>
              </svg>
            </div>
          )}

          <div className={`divide-y divide-slate-100 ${withDonut ? "mt-1" : "mt-3"}`}>
            {items.slice(0, maxRows).map((item, idx) => {
              const pct = total > 0 ? Math.round((item.jumlah / total) * 100) : 0;
              const dot = theme.chartColors[idx % theme.chartColors.length];
              return (
                <div
                  key={item.nama}
                  className="flex items-center justify-between gap-2 py-1.5 text-xs"
                >
                  <span className="flex min-w-0 items-center gap-2 text-slate-700">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: hex(dot) }}
                    />
                    <span className="truncate">{item.nama}</span>
                  </span>
                  <span className="shrink-0 font-bold text-slate-800">
                    {item.jumlah}{" "}
                    <span className="font-normal text-slate-400">({pct}%)</span>
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

/* ==================== SLIDE 4: DISTRIBUSI DEVICE ==================== */
function DistribusiDeviceSlide({
  theme,
  config,
  metrics,
  slideNum,
  totalSlides,
}: {
  theme: PresentationTheme;
  config: PresentationConfig;
  metrics: PresentationMetrics;
  slideNum: number;
  totalSlides: number;
}) {
  return (
    <SlideFrame
      theme={theme}
      config={config}
      metrics={metrics}
      sectionLabel="Analisis Perangkat"
      title="Distribusi Perangkat Baru (Jenis, Perusahaan & Status)"
      slideNum={slideNum}
      totalSlides={totalSlides}
    >
      <div className="grid h-full grid-cols-3 gap-5">
        <SlideBreakdownCard
          theme={theme}
          title="Per Jenis Perangkat"
          items={metrics.devices.perJenis}
          withDonut
          maxRows={7}
        />
        <SlideBreakdownCard
          theme={theme}
          title="Per Perusahaan"
          items={metrics.devices.perPerusahaan}
          withDonut
          maxRows={7}
        />
        <SlideBreakdownCard
          theme={theme}
          title="Per Status"
          items={metrics.devices.perStatus}
          withDonut
          maxRows={7}
        />
      </div>
    </SlideFrame>
  );
}

/* ==================== SLIDE 5: DAFTAR DEVICE BARU ==================== */
function DaftarDeviceSlide({
  theme,
  config,
  metrics,
  slideNum,
  totalSlides,
}: {
  theme: PresentationTheme;
  config: PresentationConfig;
  metrics: PresentationMetrics;
  slideNum: number;
  totalSlides: number;
}) {
  const sisa =
    metrics.devices.totalDevicesDaftar - metrics.devices.topDevices.length;

  return (
    <SlideFrame
      theme={theme}
      config={config}
      metrics={metrics}
      sectionLabel="Daftar Pengadaan"
      title="Perangkat Baru yang Diakuisisi Periode Ini"
      slideNum={slideNum}
      totalSlides={totalSlides}
    >
      <div className="flex h-full flex-col gap-3">
        <div
          className="flex items-center justify-between rounded-xl border bg-white px-5 py-2.5 text-sm font-semibold shadow-2xs"
          style={{ borderColor: hex(theme.border), color: hex(theme.primary) }}
        >
          <span>
            Total Pengadaan: {metrics.devices.totalDevicesDaftar} perangkat
          </span>
          <span>
            Total Nilai Pembelian:{" "}
            {formatRupiah(metrics.devices.ringkasan.totalNilaiPembelian)}
          </span>
        </div>

        {metrics.devices.topDevices.length === 0 ? (
          <div className="flex flex-1 items-center justify-center rounded-xl border bg-white text-sm text-slate-400">
            Belum ada perangkat baru yang tercatat pada periode ini.
          </div>
        ) : (
          <div
            className="flex-1 overflow-hidden rounded-xl border bg-white shadow-2xs"
            style={{ borderColor: hex(theme.border) }}
          >
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr
                  className="text-left text-white"
                  style={{ backgroundColor: hex(theme.primary) }}
                >
                  <th className="w-10 px-3 py-2.5 text-center">No</th>
                  <th className="px-3 py-2.5">Nama Perangkat</th>
                  <th className="px-3 py-2.5">Jenis</th>
                  <th className="px-3 py-2.5">Pengguna / Penempatan</th>
                  <th className="px-3 py-2.5 text-center">Tgl Beli</th>
                  <th className="px-3 py-2.5 text-right">Harga Beli</th>
                  <th className="px-3 py-2.5 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {metrics.devices.topDevices.map((d, idx) => (
                  <tr
                    key={d.id}
                    className={idx % 2 === 1 ? "bg-slate-50/70" : "bg-white"}
                  >
                    <td className="px-3 py-2.5 text-center text-slate-400">
                      {idx + 1}
                    </td>
                    <td className="max-w-[210px] truncate px-3 py-2.5 font-semibold text-slate-800">
                      {d.nama}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">{d.jenis}</td>
                    <td className="max-w-[260px] px-3 py-2 text-slate-600">
                      <p className="truncate font-bold text-slate-800">
                        {d.pengguna}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        {d.cabang && d.cabang !== "-"
                          ? `${d.perusahaan} (${d.cabang})`
                          : d.perusahaan}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-center text-slate-500">
                      {d.tglBeliStr}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-medium text-slate-800">
                      {formatRupiah(d.hargaBeli)}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <span
                        className="inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                        style={{
                          backgroundColor:
                            d.status === "Aktif"
                              ? "#dcfce7"
                              : d.status === "Available"
                                ? "#e0f2fe"
                                : d.status === "Perbaikan"
                                  ? "#fef3c7"
                                  : d.status === "Dihibahkan"
                                    ? "#f3e8ff"
                                    : d.status === "Rusak" ||
                                        d.status === "Hilang"
                                      ? "#ffe4e6"
                                      : "#f1f5f9",
                          color:
                            d.status === "Aktif"
                              ? "#15803d"
                              : d.status === "Available"
                                ? "#0369a1"
                                : d.status === "Perbaikan"
                                  ? "#b45309"
                                  : d.status === "Dihibahkan"
                                    ? "#7e22ce"
                                    : d.status === "Rusak" ||
                                        d.status === "Hilang"
                                      ? "#be123c"
                                      : "#475569",
                        }}
                      >
                        {d.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {sisa > 0 && (
          <p className="text-xs italic text-slate-500">
            Menampilkan {metrics.devices.topDevices.length} perangkat terbaru.
            Terdapat +{sisa} perangkat lainnya pada periode ini.
          </p>
        )}
      </div>
    </SlideFrame>
  );
}

/* ==================== SLIDE 6: USIA PERANGKAT ==================== */
function UsiaDeviceSlide({
  theme,
  config,
  metrics,
  slideNum,
  totalSlides,
}: {
  theme: PresentationTheme;
  config: PresentationConfig;
  metrics: PresentationMetrics;
  slideNum: number;
  totalSlides: number;
}) {
  const u = metrics.usia;

  return (
    <SlideFrame
      theme={theme}
      config={config}
      metrics={metrics}
      sectionLabel="Kesehatan Aset IT"
      title="Analisis Usia Perangkat Aktif & Prioritas Peremajaan"
      slideNum={slideNum}
      totalSlides={totalSlides}
    >
      <div className="flex h-full flex-col gap-4">
        <div className="grid grid-cols-4 gap-4">
          <SlideKpiCard
            theme={theme}
            compact
            label="Total Perangkat Aktif"
            value={u.totalAktif.toLocaleString("id-ID")}
            subtext={`Nilai aset ${formatRupiahRingkas(u.totalNilaiAset)}`}
            stripeColor={theme.primary}
          />
          <SlideKpiCard
            theme={theme}
            compact
            label="Rata-Rata Usia"
            value={`${u.rataRataUsiaTahun.toFixed(1)} thn`}
            subtext="Perangkat bertanggal beli"
            stripeColor="2563EB"
          />
          <SlideKpiCard
            theme={theme}
            compact
            label="Evaluasi (> 3 Tahun)"
            value={u.diAtas3Tahun.toLocaleString("id-ID")}
            subtext="Masuk masa evaluasi ganti"
            subColor={u.diAtas3Tahun > 0 ? "D97706" : theme.success}
            stripeColor="F59E0B"
          />
          <SlideKpiCard
            theme={theme}
            compact
            label="Prioritas Ganti (> 5 Thn)"
            value={u.diAtas5Tahun.toLocaleString("id-ID")}
            subtext="Disarankan peremajaan"
            subColor={u.diAtas5Tahun > 0 ? theme.danger : theme.success}
            stripeColor={theme.danger}
          />
        </div>

        <div className="grid flex-1 grid-cols-12 gap-5 overflow-hidden">
          <div
            className="col-span-5 flex flex-col rounded-xl border bg-white p-5 shadow-2xs"
            style={{ borderColor: hex(theme.border) }}
          >
            <h3
              className="mb-4 text-sm font-bold"
              style={{ color: hex(theme.primary) }}
            >
              Sebaran Kategori Usia Perangkat
            </h3>
            {u.totalAktif === 0 ? (
              <div className="flex flex-1 items-center justify-center text-xs text-slate-400">
                Belum ada perangkat aktif tercatat.
              </div>
            ) : (
              <div className="flex flex-1 flex-col justify-between py-1">
                {u.brackets.map((b) => (
                  <div key={b.key}>
                    <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
                      <span className="text-slate-700">{b.label}</span>
                      <span className="text-slate-500">
                        {b.jumlah} unit ({b.persen}%)
                      </span>
                    </div>
                    <div className="h-3.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${b.persen}%`,
                          backgroundColor: hex(b.color),
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div
            className="col-span-7 flex flex-col overflow-hidden rounded-xl border bg-white p-5 shadow-2xs"
            style={{ borderColor: hex(theme.border) }}
          >
            <h3
              className="mb-3 text-sm font-bold"
              style={{ color: hex(theme.primary) }}
            >
              Perangkat Tertua (Prioritas Evaluasi)
            </h3>
            {u.topTertua.length === 0 ? (
              <div className="flex flex-1 items-center justify-center text-xs text-slate-400">
                Belum ada perangkat dengan data tanggal beli.
              </div>
            ) : (
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr
                    className="text-left text-white"
                    style={{ backgroundColor: hex(theme.primary) }}
                  >
                    <th className="rounded-tl-lg px-3 py-2">Perangkat</th>
                    <th className="px-3 py-2">Jenis</th>
                    <th className="px-3 py-2">Pengguna / Penempatan</th>
                    <th className="px-3 py-2 text-center">Tgl Beli</th>
                    <th className="rounded-tr-lg px-3 py-2 text-right">Usia</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {u.topTertua.map((d, idx) => (
                    <tr
                      key={d.id}
                      className={idx % 2 === 1 ? "bg-slate-50/70" : "bg-white"}
                    >
                      <td className="max-w-[165px] truncate px-3 py-2.5 font-semibold text-slate-800">
                        {d.nama}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">{d.jenis}</td>
                      <td className="max-w-[190px] px-3 py-2">
                        <p className="truncate font-bold text-slate-800">
                          {d.pengguna}
                        </p>
                        <p className="truncate text-[11px] text-slate-500">
                          {d.cabang !== "-"
                            ? `${d.perusahaan} · ${d.cabang}`
                            : d.perusahaan}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-center text-slate-500">
                        {d.tglBeliStr}
                      </td>
                      <td
                        className="whitespace-nowrap px-3 py-2.5 text-right font-bold"
                        style={{
                          color:
                            d.usiaTahun >= 5
                              ? hex(theme.danger)
                              : d.usiaTahun >= 3
                                ? "#d97706"
                                : hex(theme.success),
                        }}
                      >
                        {d.usiaLabel}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </SlideFrame>
  );
}

/* ==================== SLIDE: STATUS & MONITORING GARANSI ==================== */
function GaransiDeviceSlide({
  theme,
  config,
  metrics,
  slideNum,
  totalSlides,
}: {
  theme: PresentationTheme;
  config: PresentationConfig;
  metrics: PresentationMetrics;
  slideNum: number;
  totalSlides: number;
}) {
  const g = metrics.garansi;

  return (
    <SlideFrame
      theme={theme}
      config={config}
      metrics={metrics}
      sectionLabel="Monitoring Garansi Aset"
      title="Status Garansi Perangkat Aktif & Prioritas Tindak Lanjut"
      slideNum={slideNum}
      totalSlides={totalSlides}
    >
      <div className="flex h-full flex-col gap-4">
        <div className="grid grid-cols-4 gap-4">
          <SlideKpiCard
            theme={theme}
            compact
            label="Garansi Aktif"
            value={g.aktif.toLocaleString("id-ID")}
            subtext={`Sisa masa garansi > ${g.ambangHari} hari`}
            subColor={theme.success}
            stripeColor="10B981"
          />
          <SlideKpiCard
            theme={theme}
            compact
            label={`Segera Habis (≤ ${g.ambangHari} Hari)`}
            value={g.segeraHabis.toLocaleString("id-ID")}
            subtext={
              g.segeraHabis > 0
                ? "Perlu pengecekan / klaim segera"
                : "Tidak ada unit mendekati habis"
            }
            subColor={g.segeraHabis > 0 ? "D97706" : theme.success}
            stripeColor="F59E0B"
          />
          <SlideKpiCard
            theme={theme}
            compact
            label="Garansi Expired"
            value={g.expired.toLocaleString("id-ID")}
            subtext={`Tanpa garansi: ${g.tidakBergaransi} unit`}
            subColor={g.expired > 0 ? theme.danger : theme.textMuted}
            stripeColor={theme.danger}
          />
          <SlideKpiCard
            theme={theme}
            compact
            label="Cakupan Pendataan"
            value={`${g.persenTerdata}%`}
            subtext={`${g.sudahTerdata}/${g.totalAktif} terdata · ${g.belumTerdata} belum`}
            stripeColor={theme.primary}
          />
        </div>

        <div className="grid flex-1 grid-cols-12 gap-5 overflow-hidden">
          <div
            className="col-span-5 flex flex-col rounded-xl border bg-white p-5 shadow-2xs"
            style={{ borderColor: hex(theme.border) }}
          >
            <h3
              className="mb-4 text-sm font-bold"
              style={{ color: hex(theme.primary) }}
            >
              Sebaran Status Garansi Perangkat Aktif
            </h3>
            {g.totalAktif === 0 ? (
              <div className="flex flex-1 items-center justify-center text-xs text-slate-400">
                Belum ada perangkat aktif tercatat.
              </div>
            ) : (
              <div className="flex flex-1 flex-col justify-between py-1">
                {g.brackets.map((b) => (
                  <div key={b.key}>
                    <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
                      <span className="text-slate-700">{b.label}</span>
                      <span className="text-slate-500">
                        {b.jumlah} unit ({b.persen}%)
                      </span>
                    </div>
                    <div className="h-3.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${b.persen}%`,
                          backgroundColor: hex(b.color),
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div
            className="col-span-7 flex flex-col overflow-hidden rounded-xl border bg-white p-5 shadow-2xs"
            style={{ borderColor: hex(theme.border) }}
          >
            <h3
              className="mb-3 text-sm font-bold"
              style={{ color: hex(theme.primary) }}
            >
              Perangkat Prioritas Garansi (Segera Habis / Expired / Terdekat)
            </h3>
            {g.topPrioritas.length === 0 ? (
              <div className="flex flex-1 items-center justify-center text-xs text-slate-400">
                Belum ada perangkat yang memiliki tanggal akhir garansi terdata.
              </div>
            ) : (
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr
                    className="text-left text-white"
                    style={{ backgroundColor: hex(theme.primary) }}
                  >
                    <th className="rounded-tl-lg px-3 py-2">Perangkat</th>
                    <th className="px-3 py-2">Jenis</th>
                    <th className="px-3 py-2">Pengguna / Penempatan</th>
                    <th className="px-3 py-2 text-center">Berakhir</th>
                    <th className="rounded-tr-lg px-3 py-2 text-right">
                      Status Garansi
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {g.topPrioritas.map((d, idx) => (
                    <tr
                      key={d.id}
                      className={idx % 2 === 1 ? "bg-slate-50/70" : "bg-white"}
                    >
                      <td className="max-w-[155px] truncate px-3 py-2.5 font-semibold text-slate-800">
                        {d.nama}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">{d.jenis}</td>
                      <td className="max-w-[175px] px-3 py-2">
                        <p className="truncate font-bold text-slate-800">
                          {d.pengguna}
                        </p>
                        <p className="truncate text-[11px] text-slate-500">
                          {d.cabang !== "-"
                            ? `${d.perusahaan} · ${d.cabang}`
                            : d.perusahaan}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-center text-slate-500">
                        {d.tglBerakhirStr}
                      </td>
                      <td
                        className="whitespace-nowrap px-3 py-2.5 text-right font-bold"
                        style={{
                          color:
                            d.kode === "expired"
                              ? hex(theme.danger)
                              : d.kode === "segera_habis"
                                ? "#d97706"
                                : hex(theme.success),
                        }}
                      >
                        {d.statusLabel}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </SlideFrame>
  );
}

/* ==================== SLIDE 7: REKONSILIASI TAHUNAN ==================== */
function RekonsiliasiSlide({
  theme,
  config,
  metrics,
  slideNum,
  totalSlides,
}: {
  theme: PresentationTheme;
  config: PresentationConfig;
  metrics: PresentationMetrics;
  slideNum: number;
  totalSlides: number;
}) {
  const rek = metrics.rekonsiliasi;
  const r = rek.ringkasan;
  const fmtSign = (n: number) =>
    n > 0 ? `+${n.toLocaleString("id-ID")}` : n.toLocaleString("id-ID");
  const visibleRows = rek.perKategori.slice(0, 7);
  const sisaKategori = rek.perKategori.length - visibleRows.length;

  return (
    <SlideFrame
      theme={theme}
      config={config}
      metrics={metrics}
      sectionLabel="Rekonsiliasi Aset Tahunan"
      title={`Rekonsiliasi & Mutasi Perangkat (${rek.tahunSebelumnya} vs ${rek.tahun})`}
      slideNum={slideNum}
      totalSlides={totalSlides}
    >
      <div className="flex h-full flex-col gap-3.5">
        <div className="grid grid-cols-4 gap-4">
          <SlideKpiCard
            theme={theme}
            compact
            label={`Saldo Awal (31 Des ${rek.tahunSebelumnya})`}
            value={r.saldoAwal.toLocaleString("id-ID")}
            subtext={`Unit aktif akhir tahun ${rek.tahunSebelumnya}`}
            stripeColor={theme.primary}
          />
          <SlideKpiCard
            theme={theme}
            compact
            label="Pembelian Baru (+)"
            value={`+${r.pembelian.toLocaleString("id-ID")}`}
            subtext={`Pengadaan masuk tahun ${rek.tahun}`}
            subColor="2563EB"
            stripeColor="2563EB"
          />
          <SlideKpiCard
            theme={theme}
            compact
            label="Total Pengurangan (-)"
            value={
              r.totalPengurangan > 0
                ? `-${r.totalPengurangan.toLocaleString("id-ID")}`
                : "0"
            }
            subtext={`Rusak ${r.rusak} · Hilang ${r.hilang} · Lainnya ${r.disposal}`}
            subColor={r.totalPengurangan > 0 ? "EA580C" : theme.success}
            stripeColor="EA580C"
          />
          <SlideKpiCard
            theme={theme}
            compact
            label={`Saldo Akhir (31 Des ${rek.tahun})`}
            value={`${r.saldoAkhirAktual.toLocaleString("id-ID")} (${fmtSign(r.nettPerubahan)})`}
            subtext={
              r.selisih === 0
                ? "Selisih: 0 (Balance)"
                : `Selisih: ${fmtSign(r.selisih)} (Perlu Audit)`
            }
            subColor={r.selisih === 0 ? theme.success : theme.danger}
            stripeColor={r.selisih === 0 ? theme.success : theme.danger}
          />
        </div>

        <div
          className="flex flex-1 flex-col justify-between overflow-hidden rounded-xl border bg-white p-4 shadow-2xs"
          style={{ borderColor: hex(theme.border) }}
        >
          <div>
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <h3
                className="text-sm font-bold"
                style={{ color: hex(theme.primary) }}
              >
                Rincian Rekonsiliasi per Kategori Perangkat
              </h3>
              <span className="text-[11px] text-slate-400">
                Aktif: Aktif, Available, Perbaikan · Disposal: Dihibahkan, Tidak
                dipakai, Non-Aktif
              </span>
            </div>

            {visibleRows.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                Belum ada data perangkat yang tercatat sampai 31 Desember{" "}
                {rek.tahun}.
              </div>
            ) : (
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr
                    className="text-white"
                    style={{ backgroundColor: hex(theme.primary) }}
                  >
                    <th className="px-3 py-2 text-left">Kategori</th>
                    <th className="px-3 py-2 text-right">
                      Saldo Awal ({rek.tahunSebelumnya})
                    </th>
                    <th className="px-3 py-2 text-right">Pembelian (+)</th>
                    <th className="px-3 py-2 text-right">Rusak (-)</th>
                    <th className="px-3 py-2 text-right">Hilang (-)</th>
                    <th className="px-3 py-2 text-right">Disposal (-)</th>
                    <th className="px-3 py-2 text-right">
                      Saldo Akhir ({rek.tahun})
                    </th>
                    <th className="px-3 py-2 text-center">Selisih</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {visibleRows.map((row, idx) => (
                    <tr
                      key={row.kategori}
                      className={idx % 2 === 1 ? "bg-slate-50/70" : "bg-white"}
                    >
                      <td className="px-3 py-2 font-semibold text-slate-800">
                        {row.kategori}
                      </td>
                      <td className="px-3 py-2 text-right text-slate-700">
                        {row.saldoAwal}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold text-blue-600">
                        {row.pembelian > 0 ? `+${row.pembelian}` : "0"}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold text-orange-600">
                        {row.rusak > 0 ? `-${row.rusak}` : "0"}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold text-rose-600">
                        {row.hilang > 0 ? `-${row.hilang}` : "0"}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold text-purple-600">
                        {row.disposal > 0 ? `-${row.disposal}` : "0"}
                      </td>
                      <td className="px-3 py-2 text-right font-bold text-emerald-700">
                        {row.saldoAkhirAktual}
                        {row.nettPerubahan !== 0 && (
                          <span
                            className="ml-1 text-[10px] font-medium"
                            style={{
                              color:
                                row.nettPerubahan > 0
                                  ? hex(theme.success)
                                  : hex(theme.danger),
                            }}
                          >
                            ({fmtSign(row.nettPerubahan)})
                          </span>
                        )}
                      </td>
                      <td
                        className="px-3 py-2 text-center font-bold"
                        style={{
                          color:
                            row.selisih === 0
                              ? hex(theme.success)
                              : hex(theme.danger),
                        }}
                      >
                        {fmtSign(row.selisih)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t-2 border-slate-200 bg-slate-100/80 font-bold tabular-nums">
                  <tr>
                    <td className="px-3 py-2 text-left text-slate-800">
                      TOTAL
                    </td>
                    <td className="px-3 py-2 text-right text-slate-800">
                      {r.saldoAwal}
                    </td>
                    <td className="px-3 py-2 text-right text-blue-700">
                      {r.pembelian > 0 ? `+${r.pembelian}` : "0"}
                    </td>
                    <td className="px-3 py-2 text-right text-orange-700">
                      {r.rusak > 0 ? `-${r.rusak}` : "0"}
                    </td>
                    <td className="px-3 py-2 text-right text-rose-700">
                      {r.hilang > 0 ? `-${r.hilang}` : "0"}
                    </td>
                    <td className="px-3 py-2 text-right text-purple-700">
                      {r.disposal > 0 ? `-${r.disposal}` : "0"}
                    </td>
                    <td className="px-3 py-2 text-right text-emerald-700">
                      {r.saldoAkhirAktual} ({fmtSign(r.nettPerubahan)})
                    </td>
                    <td
                      className="px-3 py-2 text-center"
                      style={{
                        color:
                          r.selisih === 0
                            ? hex(theme.success)
                            : hex(theme.danger),
                      }}
                    >
                      {fmtSign(r.selisih)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-[11px] text-slate-500">
            <span>
              {sisaKategori > 0
                ? `Menampilkan ${visibleRows.length} kategori utama (+${sisaKategori} kategori lainnya termasuk pada baris TOTAL).`
                : `Cut-off perbandingan: 31 Des ${rek.tahunSebelumnya} vs 31 Des ${rek.tahun}.`}
            </span>
            {r.tanpaTglBeliCount > 0 && (
              <span className="font-medium text-amber-700">
                Catatan: {r.tanpaTglBeliCount} perangkat tanpa tanggal beli
                menggunakan fallback tanggal input sistem.
              </span>
            )}
          </div>
        </div>
      </div>
    </SlideFrame>
  );
}

/* ==================== SLIDE 8: DISTRIBUSI TIKET ==================== */
function DistribusiTiketSlide({
  theme,
  config,
  metrics,
  slideNum,
  totalSlides,
}: {
  theme: PresentationTheme;
  config: PresentationConfig;
  metrics: PresentationMetrics;
  slideNum: number;
  totalSlides: number;
}) {
  return (
    <SlideFrame
      theme={theme}
      config={config}
      metrics={metrics}
      sectionLabel="Analisis Troubleshooting"
      title="Distribusi Kategori, Divisi, Urgency & Tiket Prioritas"
      slideNum={slideNum}
      totalSlides={totalSlides}
    >
      <div className="flex h-full flex-col gap-4">
        <div className="grid h-[215px] shrink-0 grid-cols-4 gap-3.5">
          <SlideBreakdownCard
            theme={theme}
            title="Per Kategori Kendala"
            items={metrics.tiket.perKategori}
            withDonut={false}
            maxRows={5}
          />
          <SlideBreakdownCard
            theme={theme}
            title="Per Divisi"
            items={metrics.tiket.perDivisi}
            withDonut={false}
            maxRows={5}
          />
          <SlideBreakdownCard
            theme={theme}
            title="Per Tingkat Urgency"
            items={metrics.tiket.perUrgency}
            withDonut={false}
            maxRows={5}
          />
          <SlideBreakdownCard
            theme={theme}
            title="Per Status Tiket"
            items={metrics.tiket.perStatus}
            withDonut={false}
            maxRows={5}
          />
        </div>

        <div
          className="flex flex-1 flex-col overflow-hidden rounded-xl border bg-white p-4 shadow-2xs"
          style={{ borderColor: hex(theme.border) }}
        >
          <h3
            className="mb-2.5 text-sm font-bold"
            style={{ color: hex(theme.primary) }}
          >
            Sorotan Tiket Prioritas / Terbaru
          </h3>

          {metrics.tiket.topPrioritas.length === 0 ? (
            <div className="flex flex-1 items-center justify-center text-xs text-slate-400">
              Tidak ada tiket troubleshooting pada periode ini.
            </div>
          ) : (
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr
                  className="text-left text-white"
                  style={{ backgroundColor: hex(theme.primary) }}
                >
                  <th className="px-2.5 py-2">No. Tiket</th>
                  <th className="px-2.5 py-2">Judul Kendala</th>
                  <th className="px-2.5 py-2">Kategori</th>
                  <th className="px-2.5 py-2">Divisi</th>
                  <th className="px-2.5 py-2">Urgency</th>
                  <th className="px-2.5 py-2 text-center">Status</th>
                  <th className="px-2.5 py-2 text-center">Tgl Masuk</th>
                  <th className="px-2.5 py-2 text-center">Tgl Selesai</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {metrics.tiket.topPrioritas.slice(0, 5).map((t, idx) => (
                  <tr
                    key={t.id}
                    className={idx % 2 === 1 ? "bg-slate-50/70" : "bg-white"}
                  >
                    <td className="whitespace-nowrap px-2.5 py-2 font-mono text-[11px] text-slate-500">
                      {t.noTiket || `#${t.id}`}
                    </td>
                    <td className="max-w-[240px] truncate px-2.5 py-2 font-semibold text-slate-800">
                      {t.judul}
                    </td>
                    <td className="whitespace-nowrap px-2.5 py-2 text-slate-600">
                      {t.kategori}
                    </td>
                    <td className="max-w-[120px] truncate px-2.5 py-2 text-slate-600">
                      {t.divisi}
                    </td>
                    <td
                      className="whitespace-nowrap px-2.5 py-2"
                      style={{
                        color:
                          t.prioritas === "Pekerjaan berhenti"
                            ? hex(theme.danger)
                            : hex(theme.textDark),
                        fontWeight:
                          t.prioritas === "Pekerjaan berhenti" ? 700 : 400,
                      }}
                    >
                      {t.prioritas}
                    </td>
                    <td
                      className="whitespace-nowrap px-2.5 py-2 text-center font-bold"
                      style={{
                        color:
                          t.status === "Selesai"
                            ? hex(theme.success)
                            : "#d97706",
                      }}
                    >
                      {t.status}
                    </td>
                    <td className="whitespace-nowrap px-2.5 py-2 text-center tabular-nums text-slate-600">
                      {t.tglLaporStr}
                    </td>
                    <td
                      className="whitespace-nowrap px-2.5 py-2 text-center tabular-nums font-medium"
                      style={{
                        color:
                          t.tglSelesaiStr !== "-"
                            ? hex(theme.success)
                            : hex(theme.textMuted),
                      }}
                    >
                      {t.tglSelesaiStr}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </SlideFrame>
  );
}

/* ==================== SLIDE 9: KESIMPULAN ==================== */
function KesimpulanSlide({
  theme,
  config,
  metrics,
  slideNum,
  totalSlides,
}: {
  theme: PresentationTheme;
  config: PresentationConfig;
  metrics: PresentationMetrics;
  slideNum: number;
  totalSlides: number;
}) {
  const customCleaned = config.catatanKustom
    .map((c) => c.trim())
    .filter(Boolean);
  const allPoints =
    customCleaned.length > 0
      ? [...metrics.autoInsights.slice(0, 3), ...customCleaned].slice(0, 6)
      : metrics.autoInsights.slice(0, 5);

  return (
    <SlideFrame
      theme={theme}
      config={config}
      metrics={metrics}
      sectionLabel="Penutup"
      title="Kesimpulan & Rekomendasi Tindak Lanjut"
      slideNum={slideNum}
      totalSlides={totalSlides}
    >
      <div className="grid h-full grid-cols-12 gap-6">
        <div
          className="col-span-8 flex flex-col rounded-xl border bg-white p-6 shadow-2xs"
          style={{ borderColor: hex(theme.border) }}
        >
          <p
            className="mb-4 text-xs font-bold tracking-wider uppercase"
            style={{ color: hex(theme.primary) }}
          >
            Poin Kesimpulan &amp; Tindak Lanjut
          </p>
          <ol className="flex flex-1 flex-col justify-start gap-4">
            {allPoints.map((pt, idx) => (
              <li key={idx} className="flex items-start gap-3.5 text-[14px]">
                <span
                  className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                  style={{
                    backgroundColor:
                      idx < metrics.autoInsights.length
                        ? hex(theme.primary)
                        : hex(theme.accent),
                  }}
                >
                  {idx + 1}
                </span>
                <span className="leading-snug text-slate-700">{pt}</span>
              </li>
            ))}
          </ol>
        </div>

        <div
          className="relative col-span-4 flex flex-col items-center justify-center overflow-hidden rounded-2xl p-8 text-center text-white shadow-md"
          style={{ backgroundColor: hex(theme.primary) }}
        >
          <div
            className="absolute inset-x-0 top-0 h-2"
            style={{ backgroundColor: hex(theme.accent) }}
          />
          <div className="flex h-24 w-24 items-center justify-center rounded-2xl bg-white p-3 shadow-lg">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-pradawa.png"
              alt="Logo Pradawa"
              className="h-full w-full object-contain"
            />
          </div>
          <h3 className="mt-7 text-3xl font-extrabold tracking-tight">
            Terima Kasih
          </h3>
          <div
            className="my-4 h-1 w-20 rounded-full"
            style={{ backgroundColor: hex(theme.accent) }}
          />
          <p className="text-sm font-bold text-slate-100">
            {config.penyaji || "Tim IT — Pradawa Grup"}
          </p>
          <p className="mt-1 text-xs text-slate-300">{metrics.labelLokasi}</p>
          <p
            className="mt-2 text-xs font-semibold"
            style={{ color: hex(theme.accent) }}
          >
            {metrics.periodeLabel}
          </p>
        </div>
      </div>
    </SlideFrame>
  );
}
