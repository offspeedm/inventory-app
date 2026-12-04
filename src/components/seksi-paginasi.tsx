"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

const DEFAULT_ITEMS_PER_PAGE = 5;

export function fmtTanggalSingkat(iso: string): string {
  return new Date(iso).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function buildCompactPages(
  page: number,
  totalPages: number,
): (number | "...")[] {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages: (number | "...")[] = [1];
  const start = Math.max(2, page - 1);
  const end = Math.min(totalPages - 1, page + 1);
  if (start > 2) pages.push("...");
  for (let i = start; i <= end; i++) pages.push(i);
  if (end < totalPages - 1) pages.push("...");
  pages.push(totalPages);
  return pages;
}

export function SeksiPaginasi<T>({
  id,
  className = "",
  title,
  icon: Icon,
  accent,
  items,
  emptyText,
  itemsPerPage = DEFAULT_ITEMS_PER_PAGE,
  renderItem,
  renderList,
}: {
  id?: string;
  className?: string;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
  items: T[];
  emptyText: string;
  itemsPerPage?: number;
  renderItem?: (item: T) => React.ReactNode;
  renderList?: (pagedItems: T[]) => React.ReactNode;
}) {
  const [page, setPage] = useState(1);

  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * itemsPerPage;
  const pagedItems = items.slice(startIdx, startIdx + itemsPerPage);
  const endIdx = Math.min(startIdx + itemsPerPage, totalItems);
  const pageNumbers = buildCompactPages(safePage, totalPages);

  return (
    <section
      id={id}
      className={`scroll-mt-6 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col ${className}`}
    >
      <div className="flex items-center gap-2 mb-3">
        <span
          className={
            "inline-flex items-center justify-center w-8 h-8 rounded-lg " +
            accent
          }
        >
          <Icon className="w-4 h-4" />
        </span>
        <h2 className="font-semibold text-slate-800">
          {title}{" "}
          <span className="text-slate-400 font-normal text-sm">
            ({totalItems})
          </span>
        </h2>
      </div>

      {totalItems === 0 ? (
        <p className="text-sm text-slate-400 text-center py-6">{emptyText}</p>
      ) : (
        <>
          {renderList ? (
            renderList(pagedItems)
          ) : (
            <ul className="divide-y divide-slate-100 flex-1">
              {renderItem ? pagedItems.map(renderItem) : null}
            </ul>
          )}

          <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-500">
              Menampilkan {startIdx + 1}-{endIdx} dari {totalItems}
            </span>

            {totalPages > 1 && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPage(Math.max(1, safePage - 1))}
                  disabled={safePage <= 1}
                  aria-label="Halaman sebelumnya"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>

                {pageNumbers.map((p, idx) =>
                  p === "..." ? (
                    <span
                      key={`ellipsis-${idx}`}
                      className="px-1 text-slate-400"
                    >
                      ...
                    </span>
                  ) : (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPage(p)}
                      className={
                        "h-7 min-w-7 rounded-lg px-2 font-medium transition-colors cursor-pointer " +
                        (p === safePage
                          ? "bg-indigo-600 text-white"
                          : "text-slate-600 hover:bg-slate-100")
                      }
                    >
                      {p}
                    </button>
                  ),
                )}

                <button
                  type="button"
                  onClick={() => setPage(Math.min(totalPages, safePage + 1))}
                  disabled={safePage >= totalPages}
                  aria-label="Halaman berikutnya"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
