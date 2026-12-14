import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, Compass, KeyRound, LogOut } from "lucide-react";
import { getHomeRouteForRole, useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { AccountBottomSheet } from "@/components/AccountBottomSheet";
import { ChangePasswordModal } from "@/components/ChangePasswordModal";
import { MobileBottomNav, type MobileNavRole } from "@/components/MobileBottomNav";
import { ThemeToggle } from "@/components/ThemeToggle";

export function Navbar() {
  const { user, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [accountSheetOpen, setAccountSheetOpen] = useState(false);
  const [accountOpenPath, setAccountOpenPath] = useState<string | null>(null);

  const accountContainerRef = useRef<HTMLDivElement>(null);
  const accountButtonRef = useRef<HTMLButtonElement>(null);

  const accountMenuOpen = accountOpenPath === location.pathname;

  useEffect(() => {
    if (!accountMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAccountOpenPath(null);
        accountButtonRef.current?.focus();
      }
    };
    const onMouseDown = (e: MouseEvent) => {
      if (
        accountContainerRef.current &&
        !accountContainerRef.current.contains(e.target as Node)
      ) {
        setAccountOpenPath(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onMouseDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onMouseDown);
    };
  }, [accountMenuOpen]);

  if (!user) return null;

  const handleLogout = async () => {
    setAccountSheetOpen(false);
    setAccountOpenPath(null);
    await logout();
    navigate("/login", { replace: true });
  };

  const navItems =
    user.role === "TOURIST"
      ? [
          { to: "/explore", label: "Explore" },
          { to: "/my-plans", label: "My Plans" },
        ]
      : user.role === "AGENCY"
      ? [{ to: "/agency/dashboard", label: "Manifest" }]
      : [
          { to: "/admin/dashboard", label: "Overview" },
          { to: "/admin/catalog", label: "Catalog" },
          { to: "/admin/users", label: "Directory" },
        ];

  const desktopLinkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex min-h-9 items-center whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition-colors duration-150 ${
      isActive
        ? "bg-subtle text-ink ring-1 ring-line"
        : "text-ink-secondary hover:bg-subtle/60 hover:text-ink"
    }`;

  const displayName = user.role === "AGENCY" && user.agency ? user.agency.name : user.full_name;
  const initials = (displayName || user.email || "B").trim().charAt(0).toUpperCase();
  const roleLabel =
    user.role === "ADMIN"
      ? "Platform Admin"
      : user.role === "AGENCY"
        ? "Agency Desk"
        : "Traveler";

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-card">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-6">
            <Link
              to={getHomeRouteForRole(user.role)}
              className="flex shrink-0 items-center gap-2.5 rounded-lg"
            >
              <Compass className="h-5 w-5 text-accent-link" strokeWidth={1.5} aria-hidden="true" />
              <span className="font-display text-xl font-medium tracking-tight text-ink">
                BharatYatra
              </span>
              <span className="hidden border-l border-line pl-2.5 text-xs text-ink-muted sm:inline">
                {roleLabel}
              </span>
            </Link>

            <nav className="hidden items-center gap-1 md:flex" aria-label="Primary navigation">
              {navItems.map((item) => (
                <NavLink key={item.to} to={item.to} className={desktopLinkClass}>
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>

          {/* Desktop Account Popover */}
          <div ref={accountContainerRef} className="relative hidden md:block">
            <button
              ref={accountButtonRef}
              type="button"
              onClick={() =>
                setAccountOpenPath((prev) =>
                  prev === location.pathname ? null : location.pathname
                )
              }
              aria-expanded={accountMenuOpen}
              aria-haspopup="menu"
              aria-controls="desktop-account-menu"
              className="inline-flex min-h-10 items-center gap-2.5 rounded-lg border border-line bg-card px-3 py-1.5 text-sm transition-colors duration-150 hover:border-control hover:bg-subtle"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-subtle font-mono text-xs font-medium text-ink-secondary">
                {initials}
              </span>
              <span className="max-w-[160px] truncate font-medium text-ink">{displayName}</span>
              <ChevronDown
                className={`h-4 w-4 text-ink-muted transition-transform duration-150 ${
                  accountMenuOpen ? "rotate-180" : ""
                }`}
                strokeWidth={1.5}
                aria-hidden="true"
              />
            </button>

            {accountMenuOpen && (
              <div
                id="desktop-account-menu"
                role="menu"
                aria-label="Account and appearance"
                className="absolute right-0 top-full z-40 mt-2 w-72 rounded-xl border border-line bg-card p-3 shadow-[0_12px_32px_rgba(0,0,0,0.08)] dark:shadow-[0_16px_36px_rgba(0,0,0,0.45)]"
              >
                <div className="px-1.5 pb-2.5">
                  <p className="truncate text-sm font-medium text-ink">{displayName}</p>
                  <p className="mt-0.5 truncate font-mono text-xs text-ink-muted">{user.email}</p>
                  <p className="mt-1 text-xs text-ink-secondary">{roleLabel}</p>
                </div>

                <div className="flex items-center justify-between gap-3 border-y border-line px-1.5 py-2.5">
                  <span className="text-xs font-medium text-ink-secondary">Theme</span>
                  <ThemeToggle variant="segmented" />
                </div>

                <div className="mt-2 space-y-1">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setAccountOpenPath(null);
                      setPasswordModalOpen(true);
                    }}
                    className="flex min-h-10 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-sm font-medium text-ink-secondary transition-colors duration-150 hover:bg-subtle hover:text-ink"
                  >
                    <KeyRound className="h-4 w-4 shrink-0 text-ink-muted" strokeWidth={1.5} />
                    <span>Change password</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    className="flex min-h-10 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-sm font-medium text-red-700 transition-colors duration-150 hover:bg-red-50/70 dark:text-red-300 dark:hover:bg-[#291B1A]"
                  >
                    <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                    <span>Sign out</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Mobile Quick Theme Toggle (<md; MobileBottomNav + AccountBottomSheet handle nav/account) */}
          <div className="flex items-center md:hidden">
            <ThemeToggle variant="compact" />
          </div>
        </div>
      </header>

      <MobileBottomNav
        role={user.role as MobileNavRole}
        onOpenAccount={() => setAccountSheetOpen(true)}
      />

      <AccountBottomSheet
        open={accountSheetOpen}
        fullName={displayName}
        email={user.email}
        roleLabel={roleLabel}
        theme={theme}
        onChangeTheme={setTheme}
        onChangePassword={() => setPasswordModalOpen(true)}
        onSignOut={handleLogout}
        onClose={() => setAccountSheetOpen(false)}
      />

      <ChangePasswordModal open={passwordModalOpen} onClose={() => setPasswordModalOpen(false)} />
    </>
  );
}
