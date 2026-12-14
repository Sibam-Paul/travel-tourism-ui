// src/components/MobileBottomNav.tsx
import { NavLink } from "react-router-dom";
import {
  Briefcase,
  ClipboardList,
  Compass,
  FolderKanban,
  LayoutDashboard,
  Smartphone,
  UserCircle2,
  Users,
  Wallet,
} from "lucide-react";

export type MobileNavRole = "TOURIST" | "AGENCY" | "ADMIN";

interface MobileBottomNavProps {
  role: MobileNavRole;
  onOpenAccount: () => void;
}

const ITEM_BASE =
  "flex flex-1 flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium transition-transform duration-100 active:scale-95";

export function MobileBottomNav({ role, onOpenAccount }: MobileBottomNavProps) {
  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      <div className="mx-auto flex h-16 max-w-lg items-center justify-around px-2">
        {role === "TOURIST" && (
          <>
            <NavLink
              to="/explore"
              className={({ isActive }) =>
                `${ITEM_BASE} ${isActive ? "text-accent-link" : "text-ink-muted"}`
              }
            >
              <Compass className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
              <span>Explore</span>
            </NavLink>
            <NavLink
              to="/my-plans"
              className={({ isActive }) =>
                `${ITEM_BASE} ${isActive ? "text-accent-link" : "text-ink-muted"}`
              }
            >
              <Briefcase className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
              <span>My Plans</span>
            </NavLink>
          </>
        )}

        {role === "AGENCY" && (
          <>
            <button
              type="button"
              onClick={() => scrollToSection("agency-manifest")}
              className={`${ITEM_BASE} text-ink-secondary hover:text-accent-link`}
            >
              <ClipboardList className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
              <span>Manifest</span>
            </button>
            <button
              type="button"
              onClick={() => scrollToSection("agency-payments")}
              className={`${ITEM_BASE} text-ink-secondary hover:text-accent-link`}
            >
              <Wallet className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
              <span>Payments</span>
            </button>
            <button
              type="button"
              onClick={() => scrollToSection("agency-payment-profile")}
              className={`${ITEM_BASE} text-ink-secondary hover:text-accent-link`}
            >
              <Smartphone className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
              <span>Payout</span>
            </button>
          </>
        )}

        {role === "ADMIN" && (
          <>
            <NavLink
              to="/admin/dashboard"
              end
              className={({ isActive }) =>
                `${ITEM_BASE} ${isActive ? "text-accent-link" : "text-ink-muted"}`
              }
            >
              <LayoutDashboard className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
              <span>Overview</span>
            </NavLink>
            <NavLink
              to="/admin/catalog"
              className={({ isActive }) =>
                `${ITEM_BASE} ${isActive ? "text-accent-link" : "text-ink-muted"}`
              }
            >
              <FolderKanban className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
              <span>Catalog</span>
            </NavLink>
            <NavLink
              to="/admin/users"
              className={({ isActive }) =>
                `${ITEM_BASE} ${isActive ? "text-accent-link" : "text-ink-muted"}`
              }
            >
              <Users className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
              <span>Directory</span>
            </NavLink>
          </>
        )}

        <button
          type="button"
          onClick={onOpenAccount}
          className={`${ITEM_BASE} text-ink-muted hover:text-ink`}
        >
          <UserCircle2 className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
          <span>Account</span>
        </button>
      </div>
    </nav>
  );
}
