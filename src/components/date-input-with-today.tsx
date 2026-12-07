// src/components/date-input-with-today.tsx
"use client";

import { CalendarCheck, X } from "lucide-react";

const DATE_INPUT_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function getTodayDateInput(): string {
  return DATE_INPUT_FORMATTER.format(new Date());
}

export function formatDateToInput(
  value: Date | string | null | undefined,
): string {
  if (!value) return "";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return DATE_INPUT_FORMATTER.format(d);
}

export function DateInputWithToday({
  name,
  value,
  onChange,
  variant = "box",
  allowClear = false,
  disabled = false,
}: {
  name: string;
  value: string;
  onChange: (value: string) => void;
  variant?: "box" | "underline";
  allowClear?: boolean;
  disabled?: boolean;
}) {
  const inputClass =
    variant === "underline"
      ? "min-w-0 flex-1 border-0 border-b border-dashed border-slate-200 bg-transparent p-0 pb-0.5 text-sm font-medium text-slate-800 focus:border-solid focus:border-indigo-400 focus:outline-none focus:ring-0 disabled:text-slate-400"
      : "min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 transition-shadow focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-100 disabled:text-slate-400";

  const todayBtnClass =
    variant === "underline"
      ? "inline-flex shrink-0 items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-1 text-[11px] font-semibold text-indigo-700 transition hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
      : "inline-flex shrink-0 items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer";

  return (
    <div className="flex items-center gap-1.5">
      <input
        name={name}
        type="date"
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className={inputClass}
      />

      <button
        type="button"
        disabled={disabled}
        onClick={() => onChange(getTodayDateInput())}
        title="Isi dengan tanggal hari ini"
        className={todayBtnClass}
      >
        <CalendarCheck className="h-3.5 w-3.5" />
        Today
      </button>

      {allowClear && value !== "" && !disabled && (
        <button
          type="button"
          onClick={() => onChange("")}
          title="Kosongkan tanggal"
          aria-label="Kosongkan tanggal"
          className="inline-flex shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
