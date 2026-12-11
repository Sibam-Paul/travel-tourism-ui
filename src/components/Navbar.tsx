import { Link, NavLink, useNavigate } from "react-router-dom";
import { Briefcase, Building2, Compass, LogOut, ShieldCheck } from "lucide-react";
import { getHomeRouteForRole, useAuth } from "@/context/AuthContext";

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  if (!user) return null;

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
      isActive
        ? "bg-slate-900 text-white"
        : "text-slate-600 hover:bg-stone-200/70 hover:text-slate-900"
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <div className="flex items-center gap-6">
          <Link to={getHomeRouteForRole(user.role)} className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#D95D39] text-white shadow-sm">
              <Compass className="h-5 w-5" />
            </span>
            <div>
              <span className="text-lg font-bold tracking-tight text-slate-900">BharatYatra</span>
              <span className="ml-2 hidden rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600 sm:inline-block">
                {user.role === "AGENCY"
                  ? "Agency Desk"
                  : user.role === "ADMIN"
                  ? "Admin CMS"
                  : "India Holidays"}
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-1.5 md:flex">
            {user.role === "TOURIST" && (
              <>
                <NavLink to="/explore" className={navLinkClass}>
                  Explore Places
                </NavLink>
                <NavLink to="/my-plans" className={navLinkClass}>
                  My Travel Plans
                </NavLink>
              </>
            )}

            {user.role === "AGENCY" && (
              <NavLink to="/agency/dashboard" className={navLinkClass}>
                Passenger Manifest
              </NavLink>
            )}

            {user.role === "ADMIN" && (
              <>
                <NavLink to="/admin/dashboard" className={navLinkClass}>
                  Overview
                </NavLink>
                <NavLink to="/admin/destinations" className={navLinkClass}>
                  Destinations
                </NavLink>
                <NavLink to="/admin/packages" className={navLinkClass}>
                  Agencies & Packages
                </NavLink>
              </>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden text-right sm:block">
            <p className="text-sm font-semibold text-slate-900">
              {user.role === "AGENCY" && user.agency ? user.agency.name : user.full_name}
            </p>
            <p className="flex items-center justify-end gap-1 text-xs text-slate-500">
              {user.role === "ADMIN" && <ShieldCheck className="h-3.5 w-3.5 text-amber-600" />}
              {user.role === "AGENCY" && <Building2 className="h-3.5 w-3.5 text-emerald-600" />}
              {user.role === "TOURIST" && <Briefcase className="h-3.5 w-3.5 text-[#D95D39]" />}
              {user.email}
            </p>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-stone-100"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </div>

      {user.role !== "AGENCY" && (
        <div className="flex gap-2 overflow-x-auto border-t border-stone-100 px-4 py-2 md:hidden">
          {user.role === "TOURIST" ? (
            <>
              <NavLink to="/explore" className={navLinkClass}>
                Explore
              </NavLink>
              <NavLink to="/my-plans" className={navLinkClass}>
                My Travel Plans
              </NavLink>
            </>
          ) : (
            <>
              <NavLink to="/admin/dashboard" className={navLinkClass}>
                Overview
              </NavLink>
              <NavLink to="/admin/destinations" className={navLinkClass}>
                Destinations
              </NavLink>
              <NavLink to="/admin/packages" className={navLinkClass}>
                Agencies & Packages
              </NavLink>
            </>
          )}
        </div>
      )}
    </header>
  );
}