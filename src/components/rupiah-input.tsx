// src/components/rupiah-input.tsx
"use client";

import { useEffect, useRef, useState } from "react";

function normalizeInitialDigits(
  raw: number | string | null | undefined,
): string {
  if (raw === null || raw === undefined || raw === "") return "";
  if (typeof raw === "number") {
    if (!Number.isFinite(raw) || raw < 0) return "";
    return String(Math.round(raw));
  }
  const trimmed = raw.trim();
  if (!trimmed) return "";
  // Tangani string desimal dari Prisma Decimal (mis. "10000000.00"), bukan pemisah ribuan ("10.000")
  if (/^\d+\.\d{1,2}$/.test(trimmed)) {
    const num = Number(trimmed);
    return Number.isFinite(num) && num >= 0 ? String(Math.round(num)) : "";
  }
  const digits = trimmed.replace(/\D/g, "");
  if (!digits) return "";
  return digits.replace(/^0+(?=\d)/, "");
}

export function formatRibuanId(digits: string): string {
  if (!digits) return "";
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function RupiahInput({
  name,
  defaultValue,
  value,
  onChange,
  placeholder = "0",
  variant = "box",
  className = "",
  showPrefix = true,
}: {
  name: string;
  defaultValue?: number | string | null;
  value?: string;
  onChange?: (digits: string) => void;
  placeholder?: string;
  variant?: "box" | "underline";
  className?: string;
  showPrefix?: boolean;
}) {
  const isControlled = value !== undefined;
  const [internalDigits, setInternalDigits] = useState<string>(() =>
    normalizeInitialDigits(defaultValue),
  );
  const inputRef = useRef<HTMLInputElement>(null);

  const digits = isControlled
    ? normalizeInitialDigits(value)
    : internalDigits;
  const formatted = formatRibuanId(digits);

  // Ikut reset bila form induk memanggil form.reset()
  useEffect(() => {
    if (isControlled) return;
    const inputEl = inputRef.current;
    const formEl = inputEl?.form;
    if (!formEl) return;

    const handleReset = () => {
      setInternalDigits(normalizeInitialDigits(defaultValue));
    };
    formEl.addEventListener("reset", handleReset);
    return () => formEl.removeEventListener("reset", handleReset);
  }, [isControlled, defaultValue]);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const el = e.target;
    const rawVal = el.value;
    const caretPos = el.selectionStart ?? rawVal.length;

    // Hitung berapa digit di sebelah kiri kursor sebelum format ulang
    const digitsBeforeCaret = rawVal.slice(0, caretPos).replace(/\D/g, "").length;

    const cleanedRaw = rawVal.trim().replace(/,\d{1,2}$/, "");
    const nextDigits = cleanedRaw.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
    const nextFormatted = formatRibuanId(nextDigits);

    if (!isControlled) {
      setInternalDigits(nextDigits);
    }
    onChange?.(nextDigits);

    // Pulihkan posisi kursor agar nyaman saat mengedit di tengah angka
    requestAnimationFrame(() => {
      if (!inputRef.current) return;
      if (digitsBeforeCaret === 0) {
        inputRef.current.setSelectionRange(0, 0);
        return;
      }
      let seenDigits = 0;
      let nextPos = nextFormatted.length;
      for (let i = 0; i < nextFormatted.length; i++) {
        if (/\d/.test(nextFormatted[i])) {
          seenDigits++;
          if (seenDigits === digitsBeforeCaret) {
            nextPos = i + 1;
            break;
          }
        }
      }
      inputRef.current.setSelectionRange(nextPos, nextPos);
    });
  }

  if (variant === "underline") {
    return (
      <div className="flex items-center gap-1 border-0 border-b border-dashed border-slate-200 pb-0.5 focus-within:border-solid focus-within:border-indigo-400">
        {showPrefix && (
          <span className="select-none text-xs font-medium text-slate-400">
            Rp
          </span>
        )}
        <input
          ref={inputRef}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={formatted}
          onChange={handleChange}
          placeholder={placeholder}
          className={`w-full border-0 bg-transparent p-0 text-sm font-medium text-slate-800 focus:outline-none focus:ring-0 ${className}`}
        />
        <input type="hidden" name={name} value={digits} />
      </div>
    );
  }

  return (
    <div className="relative flex items-center">
      {showPrefix && (
        <span className="pointer-events-none absolute left-3 select-none text-xs font-medium text-slate-400">
          Rp
        </span>
      )}
      <input
        ref={inputRef}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={formatted}
        onChange={handleChange}
        placeholder={placeholder}
        className={`w-full rounded-lg border border-slate-300 py-2 pr-3 text-sm transition-shadow focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
          showPrefix ? "pl-9" : "px-3"
        } ${className}`}
      />
      <input type="hidden" name={name} value={digits} />
    </div>
  );
}
