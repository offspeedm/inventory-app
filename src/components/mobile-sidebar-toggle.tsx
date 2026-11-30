// src/components/mobile-sidebar-toggle.tsx
"use client";

import { Menu } from "lucide-react";
import { useSidebar } from "@/components/sidebar-context";

export function MobileSidebarToggle() {
  const { setMobileOpen } = useSidebar();

  return (
    <button
      type="button"
      onClick={() => setMobileOpen(true)}
      aria-label="Buka menu navigasi"
      className="inline-flex items-center justify-center rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 md:hidden cursor-pointer touch-manipulation"
    >
      <Menu className="h-6 w-6" />
    </button>
  );
}
