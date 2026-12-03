// src/components/sidebar.tsx
"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronLeft, X } from "lucide-react";
import { navItems } from "@/config/nav";
import { canAccessPath, type AppRole } from "@/lib/role";
import { useSidebar } from "@/components/sidebar-context";

export function Sidebar({ role = "User" }: { role?: AppRole }) {
  const [collapsed, setCollapsed] = useState(false);
  const { mobileOpen, setMobileOpen } = useSidebar();
  const pathname = usePathname();

  const visibleNavItems = useMemo(
    () => navItems.filter((item) => canAccessPath(role, item.href)),
    [role],
  );

  return (
    <>
      {/* Backdrop gelap khusus HP saat drawer terbuka */}
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-[1px] md:hidden"
        />
      )}

      <aside
        className={[
          "fixed inset-y-0 left-0 z-50 h-full shrink-0 bg-slate-900 text-slate-100 flex flex-col transition-all duration-300 ease-in-out",
          "md:static md:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
          collapsed ? "w-64 md:w-20" : "w-64",
        ].join(" ")}
      >
        {/* Header / Logo */}
        <div
          className={
            "flex items-center justify-between h-16 px-4 border-b border-slate-700 shrink-0 " +
            (collapsed ? "md:justify-center md:px-2" : "")
          }
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white p-1">
              <Image
                src="/logo-pradawa.png"
                alt="Logo Pradawa"
                width={28}
                height={28}
                className="h-full w-full object-contain"
                priority
              />
            </div>
            <span
              className={
                "text-lg font-bold whitespace-nowrap truncate " +
                (collapsed ? "md:hidden" : "")
              }
            >
              Inventory App
            </span>
          </div>

          {/* Tombol tutup khusus layar HP */}
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Tutup menu navigasi"
            className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white md:hidden cursor-pointer touch-manipulation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Menu */}
        <nav className="flex-1 overflow-y-auto px-2 py-4 space-y-1">
          {visibleNavItems.map((item) => {
            const isActive =
              pathname === item.href || pathname.startsWith(item.href + "/");
            const Icon = item.icon;

            const baseClass =
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors";
            const stateClass = isActive
              ? "bg-blue-600 text-white"
              : "text-slate-300 hover:bg-slate-800 hover:text-white";
            const alignClass = collapsed ? "md:justify-center" : "";
            const linkClass = `${baseClass} ${stateClass} ${alignClass}`;

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                title={collapsed ? item.title : undefined}
                className={linkClass}
              >
                <Icon className="h-5 w-5 shrink-0" />
                <span
                  className={
                    "whitespace-nowrap " + (collapsed ? "md:hidden" : "")
                  }
                >
                  {item.title}
                </span>
              </Link>
            );
          })}
        </nav>

        {/* Tombol Collapse khusus Desktop */}
        <div className="hidden md:block p-2 border-t border-slate-700 shrink-0">
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="flex items-center justify-center w-full gap-2 rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
          >
            <ChevronLeft
              className={
                "h-5 w-5 transition-transform " +
                (collapsed ? "rotate-180" : "")
              }
            />
            {!collapsed && <span>Collapse</span>}
          </button>
        </div>
      </aside>
    </>
  );
}
