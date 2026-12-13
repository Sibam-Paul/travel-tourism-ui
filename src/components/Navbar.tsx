import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, Compass, KeyRound, LogOut, Menu, X } from "lucide-react";
import { getHomeRouteForRole, useAuth } from "@/context/AuthContext";
import { ChangePasswordModal } from "@/components/ChangePasswordModal";
import { Portal } from "@/components/Portal";
import { ThemeToggle } from "@/components/ThemeToggle";

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [menuOpenPath, setMenuOpenPath] = useState<string | null>(null);
  const [accountOpenPath, setAccountOpenPath] = useState<string | null>(null);

  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const accountContainerRef = useRef<HTMLDivElement>(null);
  const accountButtonRef = useRef<HTMLButtonElement>(null);

  const mobileMenuOpen = menuOpenPath === location.pathname;
  const accountMenuOpen = accountOpenPath === location.pathname;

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
    setMenuOpenPath(null);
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

  const mobileLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex min-h-11 items-center rounded-lg px-3.5 text-sm font-medium transition-colors duration-150 ${
      isActive
        ? "bg-subtle text-ink ring-1 ring-line"
        : "text-ink-secondary hover:bg-subtle/60 hover:text-ink"
    }`;

  const displayName = user.role === "AGENCY" && user.agency ? user.agency.name : user.full_name;
  const initials = (displayName || user.email || "B").trim().charAt(0).toUpperCase();
  const roleLabel =
    user.role === "AGENCY" ? "Agency desk" : user.role === "ADMIN" ? "Admin CMS" : "Traveler";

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

            <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary navigation">
              {navItems.map((item) => (
                <NavLink key={item.to} to={item.to} className={desktopLinkClass}>
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>

          {/* Desktop Account Popover */}
          <div ref={accountContainerRef} className="relative hidden lg:block">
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

          {/* Mobile & Tablet Actions */}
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
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-card text-ink-secondary transition-colors duration-150 hover:border-control hover:bg-subtle hover:text-ink"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <Portal>
          <div
            className="fixed inset-0 z-50 flex justify-end bg-black/50 lg:hidden"
            onClick={() => setMenuOpenPath(null)}
          >
            <div
              id="mobile-nav-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Navigation menu"
              onClick={(e) => e.stopPropagation()}
              className="flex h-dvh w-full max-w-xs flex-col justify-between overflow-y-auto border-l border-line bg-card p-5 shadow-2xl"
            >
              <div>
                <div className="flex items-center justify-between gap-2 border-b border-line pb-4">
                  <div className="flex items-center gap-2">
                    <Compass
                      className="h-4 w-4 text-accent-link"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                    <span className="font-display text-lg font-medium text-ink">BharatYatra</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpenPath(null);
                      menuButtonRef.current?.focus();
                    }}
                    aria-label="Close navigation menu"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-ink-muted transition-colors duration-150 hover:bg-subtle hover:text-ink"
                  >
                    <X className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
                  </button>
                </div>

                <div className="mt-4 rounded-xl bg-subtle px-3.5 py-3">
                  <p className="truncate text-sm font-medium text-ink">{displayName}</p>
                  <p className="mt-0.5 truncate font-mono text-xs text-ink-muted">{user.email}</p>
                  <p className="mt-1 text-xs text-ink-secondary">{roleLabel}</p>
                </div>

                <nav className="mt-5 space-y-1" aria-label="Mobile navigation">
                  {navItems.map((item) => (
                    <NavLink key={item.to} to={item.to} className={mobileLinkClass}>
                      {item.label}
                    </NavLink>
                  ))}
                </nav>
              </div>

              <div className="mt-6 space-y-3 border-t border-line pt-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-ink-secondary">Theme</span>
                  <ThemeToggle variant="segmented" showLabels />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpenPath(null);
                    setPasswordModalOpen(true);
                  }}
                  className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-control bg-card px-3 text-xs font-medium text-ink transition-colors duration-150 hover:bg-subtle"
                >
                  <KeyRound className="h-4 w-4 text-ink-muted" strokeWidth={1.5} aria-hidden="true" />
                  <span>Change password</span>
                </button>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-red-700/25 bg-red-50/75 px-3 text-xs font-medium text-red-800 transition-colors duration-150 hover:bg-red-100/80 dark:border-red-400/25 dark:bg-[#291B1A] dark:text-red-300 dark:hover:bg-[#382221]"
                >
                  <LogOut className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  <span>Sign out</span>
                </button>
              </div>
            </div>
          </div>
        </Portal>
      )}

      <ChangePasswordModal open={passwordModalOpen} onClose={() => setPasswordModalOpen(false)} />
    </>
  );
}
