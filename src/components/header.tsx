// src/components/header.tsx
import { UserCircle2 } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { LogoutButton } from "@/components/logout-button";
import { HeaderTitle } from "@/components/header-title";
import { MobileSidebarToggle } from "@/components/mobile-sidebar-toggle";

export async function Header() {
  const user = await getCurrentUser();

  return (
    <header className="flex items-center justify-between h-16 px-4 md:px-6 bg-white border-b border-slate-200 sticky top-0 z-30">
      <div className="flex items-center gap-2 min-w-0">
        <MobileSidebarToggle />
        <HeaderTitle />
      </div>

      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <UserCircle2 className="w-8 h-8 text-slate-400" />
          <div className="text-right hidden sm:block leading-tight">
            <p className="text-sm font-medium text-slate-800">
              {user?.email ?? "Pengguna"}
            </p>
            <p className="text-xs text-slate-500">{user?.role ?? "User"}</p>
          </div>
        </div>

        <LogoutButton />
      </div>
    </header>
  );
}
