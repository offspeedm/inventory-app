"use client";

import { useEffect, useState } from "react";

/**
 * Bar paginasi yang bisa dipakai berulang di halaman mana pun.
 * Menampilkan info "X-Y dari Z data", pemilih jumlah baris per halaman,
 * navigasi halaman (nomor + ellipsis), serta input ketik nomor halaman.
 */
export function PaginationBar({
  page,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 25, 50, 100],
}: {
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  pageSizeOptions?: number[];
}) {
  const [pageInput, setPageInput] = useState(String(page));

  useEffect(() => {
    setPageInput(String(page));
  }, [page]);

  const startItem = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const endItem = Math.min(page * pageSize, totalItems);
  const safeTotalPages = Math.max(1, totalPages);

  function commitPageInput() {
    const parsed = Number(pageInput);
    if (Number.isNaN(parsed) || parsed < 1) {
      setPageInput(String(page));
      return;
    }
    const target = Math.min(Math.floor(parsed), safeTotalPages);
    setPageInput(String(target));
    if (target !== page) {
      onPageChange(target);
    }
  }

  function buildPages(): (number | "...")[] {
    if (safeTotalPages <= 1) return [1];
    const delta = 1;
    const range: number[] = [];
    for (
      let i = Math.max(2, page - delta);
      i <= Math.min(safeTotalPages - 1, page + delta);
      i++
    ) {
      range.push(i);
    }

    const pages: (number | "...")[] = [1];
    if (range[0] > 2) pages.push("...");
    pages.push(...range);
    if (range[range.length - 1] < safeTotalPages - 1) pages.push("...");
    pages.push(safeTotalPages);
    return pages;
  }

  const pageNumbers = buildPages();

  return (
    <div className="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-2 text-xs text-slate-500">
        <span>
          Menampilkan {startItem}-{endItem} dari {totalItems} data
        </span>
        <select
          value={pageSize}
          onChange={(e) => onPageSizeChange(Number(e.target.value))}
          className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs outline-none focus:ring-2 focus:ring-indigo-500"
        >
          {pageSizeOptions.map((size) => (
            <option key={size} value={size}>
              {size} / halaman
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page <= 1}
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Sebelumnya
        </button>

        <div className="hidden items-center gap-1 sm:flex">
          {pageNumbers.map((p, idx) =>
            p === "..." ? (
              <span
                key={`ellipsis-${idx}`}
                className="px-1.5 text-xs text-slate-400"
              >
                ...
              </span>
            ) : (
              <button
                key={p}
                type="button"
                onClick={() => onPageChange(p)}
                className={`h-7 min-w-7 rounded-lg px-2 text-xs font-medium ${
                  p === page
                    ? "bg-indigo-600 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {p}
              </button>
            ),
          )}
        </div>

        <span className="text-xs text-slate-400 sm:hidden">
          Hal. {page} / {safeTotalPages}
        </span>

        <button
          type="button"
          onClick={() => onPageChange(Math.min(safeTotalPages, page + 1))}
          disabled={page >= safeTotalPages}
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Berikutnya
        </button>

        {safeTotalPages > 1 && (
          <div className="ml-1 flex items-center gap-1.5 border-l border-slate-200 pl-2 text-xs text-slate-500">
            <span>Ke hal.</span>
            <input
              type="number"
              min={1}
              max={safeTotalPages}
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value)}
              onBlur={commitPageInput}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  commitPageInput();
                }
              }}
              aria-label="Ketik nomor halaman"
              className="w-14 rounded-lg border border-slate-300 bg-white px-2 py-1 text-center text-xs text-slate-700 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        )}
      </div>
    </div>
  );
}
