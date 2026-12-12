import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Briefcase,
  Building2,
  Compass,
  KeyRound,
  LogOut,
  Menu,
  ShieldCheck,
  X,
} from "lucide-react";
import { getHomeRouteForRole, useAuth } from "@/context/AuthContext";
import { ChangePasswordModal } from "@/components/ChangePasswordModal";
import { ThemeToggle } from "@/components/ThemeToggle";

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [menuOpenPath, setMenuOpenPath] = useState<string | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const mobileMenuOpen = menuOpenPath === location.pathname;

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpenPath(null);
        menuButtonRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  if (!user) return null;

  const handleLogout = async () => {
    setMenuOpenPath(null);
    await logout();
    navigate("/login", { replace: true });
  };

  const navItems =
    user.role === "TOURIST"
      ? [
          { to: "/explore", label: "Explore Places" },
          { to: "/my-plans", label: "My Travel Plans" },
        ]
      : user.role === "AGENCY"
      ? [{ to: "/agency/dashboard", label: "Passenger Manifest" }]
      : [
          { to: "/admin/dashboard", label: "Overview" },
          { to: "/admin/users", label: "Users & Access" },
          { to: "/admin/destinations", label: "Destinations" },
          { to: "/admin/packages", label: "Agencies & Packages" },
        ];

  const desktopLinkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex min-h-10 items-center whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150 ${
      isActive ? "bg-ink text-canvas" : "text-ink-secondary hover:bg-subtle hover:text-ink"
    }`;

  const mobileLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex min-h-11 items-center rounded-lg px-3.5 text-sm font-semibold transition-colors duration-150 ${
      isActive ? "bg-ink text-canvas" : "text-ink-secondary hover:bg-subtle hover:text-ink"
    }`;

  const displayName = user.role === "AGENCY" && user.agency ? user.agency.name : user.full_name;
  const roleLabel =
    user.role === "AGENCY"
      ? "Agency Desk"
      : user.role === "ADMIN"
      ? "Admin CMS"
      : "India Holidays";

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-card">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6 sm:py-3">
          <div className="flex min-w-0 items-center gap-5">
            <Link
              to={getHomeRouteForRole(user.role)}
              className="flex shrink-0 items-center gap-2.5 rounded-lg"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-accent-ink">
                <Compass className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="flex items-center gap-2">
                <span className="text-base font-semibold tracking-tight text-ink sm:text-lg">
                  BharatYatra
                </span>
                <span className="hidden rounded-md border border-line bg-subtle px-2 py-0.5 text-xs font-medium text-ink-secondary sm:inline-block">
                  {roleLabel}
                </span>
              </div>
            </Link>

            <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary navigation">
              {navItems.map((item) => (
                <NavLink key={item.to} to={item.to} className={desktopLinkClass}>
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="hidden items-center gap-2.5 lg:flex">
            <ThemeToggle variant="segmented" />

            <div className="mx-1 h-5 w-px bg-line" aria-hidden="true" />

            <div className="text-right">
              <p className="max-w-[180px] truncate text-sm font-semibold text-ink">{displayName}</p>
              <p className="flex items-center justify-end gap-1 text-xs text-ink-muted">
                {user.role === "ADMIN" && (
                  <ShieldCheck
                    className="h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-300"
                    aria-hidden="true"
                  />
                )}
                {user.role === "AGENCY" && (
                  <Building2
                    className="h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-300"
                    aria-hidden="true"
                  />
                )}
                {user.role === "TOURIST" && (
                  <Briefcase className="h-3.5 w-3.5 shrink-0 text-accent-link" aria-hidden="true" />
                )}
                <span className="max-w-[170px] truncate font-mono">{user.email}</span>
              </p>
            </div>

            <button
              type="button"
              onClick={() => setPasswordModalOpen(true)}
              title="Change Password"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-control bg-card px-3 text-xs font-semibold text-ink transition-colors duration-150 hover:bg-subtle"
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Password</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-control bg-card px-3 text-xs font-semibold text-ink transition-colors duration-150 hover:bg-subtle"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>

          <div className="flex items-center gap-2 lg:hidden">
            <ThemeToggle variant="compact" />
            <button
              ref={menuButtonRef}
              type="button"
              onClick={() =>
                setMenuOpenPath((prev) =>
                  prev === location.pathname ? null : location.pathname
                )
              }
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-control bg-card text-ink transition-colors duration-150 hover:bg-subtle"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div
            id="mobile-nav-drawer"
            className="border-t border-line bg-card px-4 pb-5 pt-4 shadow-lg lg:hidden"
          >
            <div className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-line bg-subtle px-3.5 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">{displayName}</p>
                <p className="truncate font-mono text-xs text-ink-muted">{user.email}</p>
              </div>
              <span className="shrink-0 rounded-md border border-line bg-card px-2 py-0.5 text-xs font-medium text-ink-secondary">
                {roleLabel}
              </span>
            </div>

            <nav className="space-y-1" aria-label="Mobile navigation">
              {navItems.map((item) => (
                <NavLink key={item.to} to={item.to} className={mobileLinkClass}>
                  {item.label}
                </NavLink>
              ))}
            </nav>

            <div className="mt-4 border-t border-line pt-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-ink-secondary">Appearance</span>
                <ThemeToggle variant="segmented" showLabels />
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpenPath(null);
                    setPasswordModalOpen(true);
                  }}
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-control bg-card px-3 text-xs font-semibold text-ink transition-colors duration-150 hover:bg-subtle"
                >
                  <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                  Password
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-800 transition-colors duration-150 hover:bg-red-100 dark:border-red-700/60 dark:bg-[#2B1A19] dark:text-red-300 dark:hover:bg-[#3A2220]"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign Out
                </button>
              </div>
            </div>
          </div>
        )}
      </header>

      <ChangePasswordModal open={passwordModalOpen} onClose={() => setPasswordModalOpen(false)} />
    </>
  );
}
